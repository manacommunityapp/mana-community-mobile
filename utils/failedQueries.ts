import type { Query, QueryClient } from '@tanstack/react-query';

/** The queries on screen, by the first part of their key, that failed and have nothing to show. */
export function failedQueries(client: QueryClient, keys: string[]): Query[] {
  return client.getQueryCache().getAll().filter((query) =>
    keys.includes(String(query.queryKey[0])) &&
    query.state.status === 'error' &&
    query.state.data === undefined &&
    query.getObserversCount() > 0);
}

/** What the server said when it refused a request. Nothing when it could not be reached or broke down. */
export function refusalOf(error: unknown): string | undefined {
  const response = (error as { response?: { status?: number; data?: { message?: string } } } | null)?.response;
  return response?.status && response.status < 500 ? response.data?.message || undefined : undefined;
}
