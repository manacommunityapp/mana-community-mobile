import React, { useCallback, useSyncExternalStore } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { notifyManager, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { Header } from '@/components/common/Header';
import { LoadFailed } from '@/components/common/LoadFailed';
import { COLORS } from '@/constants/config';
import { useHrmOrg } from '@/hooks/useHrmOrg';
import { failedQueries, refusalOf } from '@/utils/failedQueries';

export interface HrLoadError {
  /** The server's own words when it refused; otherwise nothing, for a lost connection. */
  message?: string;
  retry: () => void;
}

/**
 * Set while an HR screen has nothing to show because loading failed, so that it does not claim there is nothing.
 * Give it the first part of each query key the screen cannot do without.
 */
export function useHrLoadError(keys: string[]): HrLoadError | null {
  const client: QueryClient = useQueryClient();
  const organisationsFailed = useHrmOrg((state) => state.failed);
  const loadOrganisations = useHrmOrg((state) => state.initialize);
  const subscribe = useCallback(
    (onChange: () => void) => client.getQueryCache().subscribe(notifyManager.batchCalls(onChange)),
    [client],
  );
  const failed = useSyncExternalStore(subscribe, () => failedQueries(client, keys)[0]);

  if (organisationsFailed) return { retry: () => { void loadOrganisations(); } };
  if (!failed) return null;
  return {
    message: refusalOf(failed.state.error),
    retry: () => { failedQueries(client, keys).forEach((query) => { void query.fetch(); }); },
  };
}

export function HrLoadFailed({ title, error }: { title: string; error: HrLoadError }) {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Header title={title} leftIcon="arrow-back" onLeftPress={() => router.back()} />
      <LoadFailed message={error.message} onRetry={error.retry} />
    </SafeAreaView>
  );
}

/** For a screen that needs an organisation, opened by someone who belongs to none. */
export function HrNoOrganisation({ title }: { title: string }) {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <Header title={title} leftIcon="arrow-back" onLeftPress={() => router.back()} />
      <Text style={styles.note}>You do not belong to an HR organisation yet.</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  note: { padding: 24, textAlign: 'center', fontSize: 14, color: COLORS.textSecondary },
});
