import { useState, useEffect, useCallback, useRef } from 'react';
import { sportsService } from '@/services/sportsService';

export type ScorerLeaseStatus = 'idle' | 'claiming' | 'active' | 'conflict' | 'unavailable';

const LEASE_HEARTBEAT_MS = 120_000;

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
  const activeLeaseRef = useRef(false);
  const fencingTokenRef = useRef<number | undefined>(undefined);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const syncFromState = useCallback((payload: any) => {
    if (!payload || typeof payload !== 'object' || !mountedRef.current) return;
    const nextToken =
      typeof payload.fencingToken === 'number'
        ? payload.fencingToken
        : typeof payload.scorerFencingToken === 'number'
          ? payload.scorerFencingToken
          : undefined;
    if (nextToken !== undefined) {
      fencingTokenRef.current = nextToken;
      setFencingToken(nextToken);
    }
    const nextVersion =
      typeof payload.version === 'number'
        ? payload.version
        : typeof payload.expectedVersion === 'number'
          ? payload.expectedVersion
          : typeof payload.matchVersion === 'number'
            ? payload.matchVersion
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
      activeLeaseRef.current = true;
      setLeaseHolder(leaseRes?.holderName || leaseRes?.scorerName || undefined);
      setLeaseStatus('active');
      return true;
    } catch (err: any) {
      if (!mountedRef.current) return false;
      const status = err?.response?.status;
      const msg = err?.response?.data?.message || err?.message || 'Unable to claim scorer lease';
      activeLeaseRef.current = false;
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

  const releaseLease = useCallback(async () => {
    if (!matchId || !activeLeaseRef.current) return;
    activeLeaseRef.current = false;
    const token = fencingTokenRef.current;
    try {
      await sportsService.releaseScorerLease(matchId, token);
    } catch {
      // Best-effort cleanup on screen exit; TTL on backend handles crashed sessions.
    }
  }, [matchId]);

  useEffect(() => {
    if (!enabled || !matchId) return;
    void claimLease(false);
    return () => {
      void releaseLease();
    };
  }, [enabled, matchId, claimLease, releaseLease]);

  useEffect(() => {
    if (!enabled || !matchId || leaseStatus !== 'active') return;
    const timer = setInterval(() => {
      void sportsService
        .heartbeatScorerLease(matchId, fencingTokenRef.current)
        .then((res) => {
          syncFromState(res);
        })
        .catch((err: any) => {
          if (!mountedRef.current) return;
          const status = err?.response?.status;
          if (status === 409 || status === 423) {
            activeLeaseRef.current = false;
            setLeaseStatus('conflict');
            setLeaseMessage(err?.response?.data?.message || 'Scorer lease taken over by another user.');
          }
        });
    }, LEASE_HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, [enabled, matchId, leaseStatus, syncFromState]);

  return {
    leaseStatus,
    fencingToken,
    expectedVersion,
    leaseHolder,
    leaseMessage,
    claimLease,
    releaseLease,
    syncFromState,
  };
}
