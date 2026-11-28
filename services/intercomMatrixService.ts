import api from './apiClient';
import type {
  AppLifecycleState,
  FamilyResolutionRaceResult,
  OemVendor,
  OemWakeupEvaluationResult,
} from '@/types/intercomMatrix';

export const intercomMatrixService = {
  async evaluateOemWakeup(
    oemVendor: OemVendor,
    appState: AppLifecycleState,
    autostartWhitelisted: boolean,
  ): Promise<OemWakeupEvaluationResult> {
    const res = await api.post<OemWakeupEvaluationResult>('/notifications/matrix/oem-wakeup', {
      oemVendor,
      appState,
      fcmHighPriority: true,
      fcmTtlSeconds: 15,
      apnsVoipPushType: oemVendor === 'APPLE_IOS',
      oemAutostartWhitelisted: autostartWhitelisted,
      dozeExempted: autostartWhitelisted,
    });
    return res.data;
  },

  async runFamilyRace(): Promise<FamilyResolutionRaceResult> {
    const res = await api.post<FamilyResolutionRaceResult>('/notifications/matrix/family-race', {
      communityId: 1,
      flatNumber: 'B-902',
      visitorName: 'Urban Company',
      firstDeviceId: 'DEV-WIFE-IOS',
      firstDecision: 'APPROVE',
      secondDeviceId: 'DEV-HUSBAND-XIAOMI',
      secondDecision: 'DENY',
    });
    return res.data;
  },
};
