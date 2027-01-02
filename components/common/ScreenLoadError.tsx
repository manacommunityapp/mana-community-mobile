import React, { useCallback, useSyncExternalStore } from 'react';
import { notifyManager, useQueryClient } from '@tanstack/react-query';
import { failedQueries } from '@/utils/failedQueries';
import { LoadFailed } from './LoadFailed';

/**
 * For a screen whose lists would otherwise look empty when loading failed. Give it the first part of each
 * query key the screen uses; it appears only while one of those queries has failed with nothing to show.
 */
export function ScreenLoadError({ keys }: { keys: string[] }) {
  const client = useQueryClient();
  const subscribe = useCallback(
    (onChange: () => void) => client.getQueryCache().subscribe(notifyManager.batchCalls(onChange)),
    [client],
  );
  const visible = useSyncExternalStore(subscribe, () => failedQueries(client, keys).length > 0);

  if (!visible) return null;
  return <LoadFailed onRetry={() => { failedQueries(client, keys).forEach((query) => { void query.fetch(); }); }} />;
}
