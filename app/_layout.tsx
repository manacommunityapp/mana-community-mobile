import { useEffect } from 'react';
import { reportUnhandledMutation } from '@/utils/reportUnhandledMutation';
import { AppState, LogBox } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';

// Suppress dev warning and error overlays in the mobile app UI
LogBox.ignoreLogs([
  'Unknown child element passed to Stack',
  'Unknown child element passed to Tabs',
  'VirtualizedLists should never be nested',
  'Non-serializable values were found in the navigation state',
]);
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as Font from 'expo-font';
import * as ScreenCapture from 'expo-screen-capture';
import * as Sentry from '@sentry/react-native';
import { QueryClient, QueryClientProvider, MutationCache } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useAuth } from '@/hooks/useAuth';
import { authService } from '@/services/authService';
import { usePushNotifications } from '@/hooks/usePushNotifications';
import { useIdleTimeout } from '@/hooks/useIdleTimeout';
import { useDeviceSecurity } from '@/hooks/useDeviceSecurity';
import { setupGlobalFonts } from '@/utils/globalFonts';
import { initSentry, setUser, clearUser } from '@/utils/sentry';
import { validateEnvConfig } from '@/utils/security';
import { CONFIG } from '@/constants/config';
import { offlineSyncService } from '@/services/offlineSyncService';
import { backgroundSync } from '@/services/backgroundSync';
import { registerBackgroundSyncTask } from '@/services/backgroundSyncTask';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';
import { getPortalForRole } from '@/hooks/useRoleSwitcher';
import { useAppBiometrics } from '@/hooks/useAppBiometrics';
import { BiometricLockModal } from '@/components/security/BiometricLockModal';
import { TenantProvider } from '@/context/TenantContext';
import { ThemeProvider, useAppTheme } from '@/context/ThemeContext';

SplashScreen.preventAutoHideAsync();
initSentry();
validateEnvConfig(CONFIG.API_BASE_URL, CONFIG.WS_URL);
offlineSyncService.init();
void registerBackgroundSyncTask();

const queryClient = new QueryClient({
  mutationCache: new MutationCache({ onError: reportUnhandledMutation }),
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
  },
});

function AuthGuard() {
  const { isAuthenticated, isLoading, user, loadUser, logout, updateUser } = useAuth();
  const router   = useRouter();
  const segments = useSegments();

  const isPending  = user?.status === 'PENDING' || user?.status === 'SUSPENDED';

  usePushNotifications(isAuthenticated && !isPending);
  useIdleTimeout(isAuthenticated && !isPending, logout);
  useDeviceSecurity();
  useRealtimeSync(isAuthenticated && !isPending);

  useEffect(() => {
    if (isAuthenticated && user?.id) void backgroundSync.run();
  }, [isAuthenticated, user?.id, user?.communityId]);

  useEffect(() => {
    if (isAuthenticated && user?.id) {
      setUser(String(user.id), user.email);
    } else {
      clearUser();
    }
  }, [isAuthenticated, user?.id]);

  useEffect(() => { loadUser(); }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void authService.getProfile().then(updateUser).catch(() => undefined);
    });
    return () => subscription.remove();
  }, [isAuthenticated, updateUser]);

  useEffect(() => {
    if (isLoading) return;
    SplashScreen.hideAsync();

    const group = segments[0] as string | undefined;
    const inAuth        = group === 'auth';
    const inOnboarding  = group === 'onboarding';
    const inTabs        = group === 'tabs';
    const inGuard       = group === 'guard';
    const inVendor      = group === 'vendor';
    const inAdminRole   = group === 'admin-role';
    const inSportsAdmin = group === 'sports-admin';
    const inEventAdmin  = group === 'event-admin';

    if (!isAuthenticated) {
      // Not logged in → welcome / onboarding entry
      if (!inOnboarding && !inAuth) router.replace('/onboarding');
      return;
    }

    if (isPending) {
      // Logged in but awaiting admin approval
      if (!inOnboarding) router.replace('/onboarding/pending');
      return;
    }

    // Fully verified — send to role-appropriate home
    if (inOnboarding || inAuth) {
      const rawRoles = (user?.roles && user.roles.length > 0)
        ? user.roles
        : (user?.role ? [user.role] : []);
      const upperRoles = rawRoles.map((r) => String(r).trim().toUpperCase());

      const RESIDENT_ROLES = new Set(['USER', 'RESIDENT', 'MEMBER', 'OWNER', 'TENANT']);
      const privilegedRole = upperRoles.find((r) => !RESIDENT_ROLES.has(r));
      if (privilegedRole) {
        const portal = getPortalForRole(privilegedRole);
        router.replace((portal?.route ?? '/tabs/feed') as any);
      } else {
        router.replace('/tabs/feed');
      }
    }
  }, [isAuthenticated, isLoading, isPending, segments]);

  const { isLocked, unlock } = useAppBiometrics();

  return (
    <BiometricLockModal
      visible={isAuthenticated && !isPending && isLocked}
      onUnlock={unlock}
    />
  );
}

function ThemedStatusBar() {
  const { palette } = useAppTheme();
  return <StatusBar style={palette.statusBar} />;
}

function RootLayout() {
  useEffect(() => {
    ScreenCapture.preventScreenCaptureAsync().catch(() => {});
    return () => { ScreenCapture.allowScreenCaptureAsync().catch(() => {}); };
  }, []);

  const [fontsLoaded] = Font.useFonts({
    'Outfit-Regular':    require('../assets/fonts/Outfit-Regular.ttf'),
    'Outfit-SemiBold':   require('../assets/fonts/Outfit-SemiBold.ttf'),
    'Outfit-Bold':       require('../assets/fonts/Outfit-Bold.ttf'),
    'Outfit-ExtraBold':  require('../assets/fonts/Outfit-ExtraBold.ttf'),
    'DMSans-Regular':    require('../assets/fonts/DMSans-Regular.ttf'),
    'DMSans-Medium':     require('../assets/fonts/DMSans-Medium.ttf'),
    'DMSans-SemiBold':   require('../assets/fonts/DMSans-SemiBold.ttf'),
    'DMSans-Bold':       require('../assets/fonts/DMSans-Bold.ttf'),
  });

  useEffect(() => {
    if (fontsLoaded) {
      setupGlobalFonts();
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
        <TenantProvider>
        <QueryClientProvider client={queryClient}>
          <AuthGuard />
          <ThemedStatusBar />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#FAF8FF' } }}>
            <Stack.Screen name="onboarding" />
            <Stack.Screen name="auth" />
            <Stack.Screen name="tabs" />
            <Stack.Screen name="chat" />
            <Stack.Screen name="profile" />
            <Stack.Screen name="notifications" />
            <Stack.Screen name="admin" />
            <Stack.Screen name="marketplace" />
            <Stack.Screen name="auction" />
            <Stack.Screen name="sports" />
            <Stack.Screen name="events" />
            <Stack.Screen name="polls" />
            <Stack.Screen name="food" />
            <Stack.Screen name="visitors" />
            <Stack.Screen name="parking" />
            <Stack.Screen name="vehicles" />
            <Stack.Screen name="packages" />
            <Stack.Screen name="intercom" />
            <Stack.Screen name="facilities" />
            <Stack.Screen name="inventory" />
            <Stack.Screen name="safety" />
            <Stack.Screen name="services" />
            <Stack.Screen name="pets" />
            <Stack.Screen name="jobs" />
            <Stack.Screen name="commute" />
            <Stack.Screen name="discover" />
            <Stack.Screen name="emergency" />
            <Stack.Screen name="finance" />
            <Stack.Screen name="group-buying" />
            <Stack.Screen name="helpdesk" />
            <Stack.Screen name="trips" />
            <Stack.Screen name="notices" />
            <Stack.Screen name="governance" />
            <Stack.Screen name="offers" />
            <Stack.Screen name="academy" />
            <Stack.Screen name="education" />
            <Stack.Screen name="cpos" />
            <Stack.Screen name="cpn" />
            <Stack.Screen name="guard" />
            <Stack.Screen name="vendor" />
            <Stack.Screen name="admin-role" />
            <Stack.Screen name="sports-admin" />
            <Stack.Screen name="event-admin" />
            <Stack.Screen name="wellness" />
            <Stack.Screen name="settings" />
            <Stack.Screen name="health" />
            <Stack.Screen name="home-services" />
            <Stack.Screen name="automation" />
            <Stack.Screen name="access" />
            <Stack.Screen name="community" />
            <Stack.Screen name="activity" />
            <Stack.Screen name="bbps" />
            <Stack.Screen name="recharge" />
            <Stack.Screen name="insurance" />
            <Stack.Screen name="ai-chat" />
            <Stack.Screen name="commerce" />
            <Stack.Screen name="intelligence" />
            <Stack.Screen name="iot" />
            <Stack.Screen name="personal-finance" />
            <Stack.Screen name="projects" />
            <Stack.Screen name="mobility" />
            <Stack.Screen name="experiences" />
            <Stack.Screen name="fd" />
            <Stack.Screen name="gold" />
            <Stack.Screen name="loans" />
            <Stack.Screen name="mutual-funds" />
            <Stack.Screen name="movies" />
            <Stack.Screen name="split-bill" />
            <Stack.Screen name="scan-and-pay" />
            <Stack.Screen name="send-money" />
            <Stack.Screen name="upi-history" />
            <Stack.Screen name="vehicle-care" />
            <Stack.Screen name="jewellery" />
            <Stack.Screen name="calendar" />
            <Stack.Screen name="healthguard" />
            <Stack.Screen name="procurement" />
            <Stack.Screen name="amenity" />
            <Stack.Screen name="payment-result" />
            <Stack.Screen name="privacy" />
            <Stack.Screen name="sync" />
            <Stack.Screen name="index" />
            <Stack.Screen name="payments" />
            <Stack.Screen name="staff" />
            <Stack.Screen name="school-bus" />
            <Stack.Screen name="amc" />
            <Stack.Screen name="wallet" />
            <Stack.Screen name="social" />
            <Stack.Screen name="forum" />
            <Stack.Screen name="daily-basket" />
            <Stack.Screen name="fresh-kitchen" />
            <Stack.Screen name="fresh" />
            <Stack.Screen name="wellness-basket" />
            <Stack.Screen name="documents" />
            <Stack.Screen name="devices" />
            <Stack.Screen name="household" />
            <Stack.Screen name="maintenance" />
            <Stack.Screen name="search" />
            <Stack.Screen name="orders" />
            <Stack.Screen name="bazaar" />
            <Stack.Screen name="deals" />
            <Stack.Screen name="interiors" />
            <Stack.Screen name="kitty-party" />
            <Stack.Screen name="healthcare" />
            <Stack.Screen name="hrm" />
            <Stack.Screen name="ops" />
            <Stack.Screen name="sports-ops" />
            <Stack.Screen name="vendor-finance" />
            <Stack.Screen name="my-money" />
            <Stack.Screen name="bookings" />
            <Stack.Screen name="mkit" />
          </Stack>
        </QueryClientProvider>
        </TenantProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

// Only wrap with Sentry in production when Sentry.init has run
export default !__DEV__ ? Sentry.wrap(RootLayout) : RootLayout;
