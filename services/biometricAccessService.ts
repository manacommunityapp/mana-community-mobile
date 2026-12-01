import api from './apiClient';
import { secureLog } from '@/security';
import AsyncStorage from '@react-native-async-storage/async-storage';

export type KioskPunchType = 'CLOCK_IN' | 'CLOCK_OUT' | 'GATE_ACCESS' | 'VISITOR_CHECKIN';

export interface MobileOfflinePunch {
  id: string;
  turnstileCode: string;
  punchType: KioskPunchType;
  userFullName?: string;
  userType?: 'RESIDENT' | 'STAFF' | 'GUARD' | 'VISITOR';
  roleName?: string;
  timestamp: string;
  confidenceScore: number;
  latitude?: number;
  longitude?: number;
  isLivenessVerified: boolean;
  synced: boolean;
  syncedAt?: string;
}

export interface KioskAttendanceRequest {
  societyId: number;
  turnstileCode: string;
  punchType: KioskPunchType;
  faceEmbeddingVector?: number[];
  faceSnapshotBase64?: string;
  confidenceScore: number;
  timestamp: string;
  latitude?: number;
  longitude?: number;
  isLivenessVerified: boolean;
}

export interface KioskAttendanceResult extends FaceVerificationResult {
  shiftName?: string;
  workHoursToday?: string;
  punchType: KioskPunchType;
  contractorAgencyName?: string;
  autoAssignedShift?: boolean;
}

export interface ContractorCrewWorker {
  id: number;
  agencyId: number;
  agencyName: string;
  fullName: string;
  workerCode: string;
  category: string;
  shiftName: string;
  status: 'PRESENT' | 'ABSENT' | 'SUBSTITUTED';
  photoUrl?: string;
  lastPunchTime?: string;
}

export interface TurnstileDto {
  id: number;
  societyId: number;
  turnstileCode: string;
  turnstileName: string;
  gateLocation: string;
  turnstileType: 'PEDESTRIAN_IN' | 'PEDESTRIAN_OUT' | 'BIDIRECTIONAL';
  ipAddress?: string;
  relayPin?: number;
  status: 'ONLINE' | 'OFFLINE' | 'LOCKED' | 'MAINTENANCE';
  confidenceThreshold: number;
  unlockDurationSeconds: number;
  lastHeartbeat?: string;
}

export interface FaceVerificationRequest {
  societyId: number;
  turnstileCode: string;
  faceEmbeddingVector?: number[];
  faceSnapshotBase64?: string;
  confidenceScore: number;
  timestamp: string;
}

export interface FaceVerificationResult {
  decision: 'ACCESS_GRANTED' | 'ACCESS_DENIED' | 'TIME_RESTRICTED' | 'LOCKDOWN_BLOCKED';
  userId?: number;
  userFullName?: string;
  userType?: 'RESIDENT' | 'STAFF' | 'GUARD' | 'VISITOR';
  roleName?: string;
  confidenceScore: number;
  reason: string;
  relayPulseDurationMs: number;
  turnstileCode: string;
}

export interface StaffScheduleRuleDto {
  staffId: number;
  staffName: string;
  role: string;
  allowedStartTime: string;
  allowedEndTime: string;
  allowedDaysOfWeek: string[];
  isActive: boolean;
}

const OFFLINE_PUNCHES_STORAGE_KEY = '@mana_mobile_offline_punches';

export const biometricAccessService = {
  async getTurnstiles(societyId: number = 1): Promise<TurnstileDto[]> {
    try {
      const res = await api.get<TurnstileDto[]>(`/api/v1/access/turnstiles?societyId=${societyId}`);
      return res.data ?? [];
    } catch (err) {
      secureLog.warn('BiometricAccess: failed to load turnstiles', err);
      throw err;
    }
  },

  async verifyFace(req: FaceVerificationRequest): Promise<FaceVerificationResult> {
    try {
      const res = await api.post<FaceVerificationResult>('/api/v1/access/turnstiles/verify-face', req);
      return res.data;
    } catch (err) {
      secureLog.warn('BiometricAccess: verifyFace request failed', err);
      throw err;
    }
  },

  async recordKioskAttendance(req: KioskAttendanceRequest): Promise<KioskAttendanceResult> {
    try {
      const res = await api.post<KioskAttendanceResult>('/api/v1/access/turnstiles/kiosk-attendance', req);
      return res.data;
    } catch (err) {
      secureLog.warn('BiometricAccess: kiosk-attendance request failed', err);
      throw err;
    }
  },

  // ── Offline Queue Methods ──────────────────────────────────────────────────
  async getOfflinePunches(): Promise<MobileOfflinePunch[]> {
    try {
      const raw = await AsyncStorage.getItem(OFFLINE_PUNCHES_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  },

  async saveOfflinePunch(punch: MobileOfflinePunch): Promise<void> {
    try {
      const list = await this.getOfflinePunches();
      list.push(punch);
      await AsyncStorage.setItem(OFFLINE_PUNCHES_STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      secureLog.warn('Failed to save mobile offline punch', e);
    }
  },

  async syncOfflinePunches(): Promise<{ synced: number; failed: number }> {
    const list = await this.getOfflinePunches();
    const pending = list.filter((p) => !p.synced);
    if (pending.length === 0) return { synced: 0, failed: 0 };

    let synced = 0;
    let failed = 0;

    try {
      const response = await api.post<{ syncedCount?: number; failedCount?: number }>(
        '/api/v1/access/turnstiles/sync-offline-punches',
        { punches: pending },
      );
      synced = response.data?.syncedCount ?? 0;
      failed = response.data?.failedCount ?? pending.length - synced;
    } catch (err) {
      secureLog.warn('BiometricAccess: offline punch sync failed', err);
      return { synced: 0, failed: pending.length };
    }

    // Remove queued entries only after the server confirms every record was accepted.
    const remaining = synced === pending.length && failed === 0
      ? list.filter((p) => !pending.some((s) => s.id === p.id))
      : list;
    await AsyncStorage.setItem(OFFLINE_PUNCHES_STORAGE_KEY, JSON.stringify(remaining));

    return { synced, failed };
  },

  // ── Field & Crew Attendance ────────────────────────────────────────────────
  async recordFieldSelfiePunch(data: {
    societyId: number;
    latitude: number;
    longitude: number;
    selfieBase64?: string;
    punchType: 'CLOCK_IN' | 'CLOCK_OUT';
  }): Promise<{ success: boolean; withinGeofence: boolean; message: string }> {
    const res = await api.post('/api/v1/hr/attendance/field-punch', data);
    return res.data;
  },

  async triggerManualRelay(turnstileId: number, durationSec: number = 3): Promise<{ success: boolean; message: string }> {
    const res = await api.post(`/v1/access/turnstiles/${turnstileId}/relay-unlock`, { durationSeconds: durationSec });
    return res.data;
  },

  async getBiometricDeltasSince(communityId: number, sinceVersion = 0): Promise<any[]> {
    const res = await api.get<any[]>(`/api/v1/access/turnstiles/deltas/${communityId}`, {
      params: { sinceVersion },
    });
    return res.data ?? [];
  },

  async revokeBiometricKillSwitch(userId: number, reason?: string): Promise<any> {
    const res = await api.post<any>(`/api/v1/access/turnstiles/revoke/${userId}`, { reason });
    return res.data;
  },

  async evaluateApbSwipe(payload: {
    communityId?: number;
    zoneId?: string;
    credentialId: string;
    direction?: 'ENTRY' | 'EXIT';
    turnstileId?: string;
    irPersonsDetected?: number;
  }): Promise<any> {
    const res = await api.post<any>('/api/v1/access/turnstiles/apb-swipe', payload);
    return res.data;
  },
};

