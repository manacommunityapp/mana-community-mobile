import { useState, useEffect, useCallback, useRef } from 'react';
import { sportsService } from '@/services/sportsService';

export type ScorerLeaseStatus = 'idle' | 'claiming' | 'active' | 'conflict' | 'unavailable';

interface UseScorerLeaseOptions {
  matchId: number;
  enabled: boolean;
}

export function useScorerLease({ matchId, enabled }: UseScorerLeaseOptions) {
  const [leaseStatus, setLeaseStatus] = useState<ScorerLeaseStatus>('idle');
  const [fencingToken, setFencingToken] = useState<number | undefined>(undefined);
  const [expectedVersion, setExpectedVersion] = useState<number | undefined>(undefined);
  const [leaseHolder, setLeaseHolder] = useState<string | undefined>(undefined);
  const [leaseMessage, setLeaseMessage] = useState<string | undefined>(undefined);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const syncFromState = useCallback((payload: any) => {
    if (!payload || typeof payload !== 'object' || !mountedRef.current) return;
    if (typeof payload.fencingToken === 'number') {
      setFencingToken(payload.fencingToken);
    }
    const nextVersion =
      typeof payload.version === 'number'
        ? payload.version
        : typeof payload.expectedVersion === 'number'
          ? payload.expectedVersion
          : undefined;
    if (nextVersion !== undefined) {
      setExpectedVersion(nextVersion);
    }
  }, []);

  const claimLease = useCallback(async (takeover = false): Promise<boolean> => {
    if (!matchId || !enabled) return false;
    setLeaseStatus('claiming');
    setLeaseMessage(undefined);

    try {
      const [leaseRes, liveState] = await Promise.all([
        sportsService.claimScorerLease(matchId, takeover),
        sportsService.getLiveMatchState(matchId).catch(() => null),
      ]);
      if (!mountedRef.current) return false;
      syncFromState(liveState);
      syncFromState(leaseRes);
      setLeaseHolder(leaseRes?.holderName || leaseRes?.scorerName || undefined);
      setLeaseStatus('active');
      return true;
    } catch (err: any) {
      if (!mountedRef.current) return false;
      const status = err?.response?.status;
      const msg = err?.response?.data?.message || err?.message || 'Unable to claim scorer lease';
      if (status === 409 || status === 423) {
        setLeaseStatus('conflict');
        setLeaseHolder(err?.response?.data?.holderName || err?.response?.data?.currentHolder || undefined);
        setLeaseMessage(msg);
        return false;
      }
      // 404/405/501 on older backends: do not block scoring
      setLeaseStatus('unavailable');
      setLeaseMessage(undefined);
      return false;
    }
  }, [matchId, enabled, syncFromState]);

  useEffect(() => {
    if (!enabled || !matchId) return;
    void claimLease(false);
  }, [enabled, matchId, claimLease]);

  return {
    leaseStatus,
    fencingToken,
    expectedVersion,
    leaseHolder,
    leaseMessage,
    claimLease,
    syncFromState,
  };
}
