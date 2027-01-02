import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { failedQueries, refusalOf } from '@/utils/failedQueries';

describe('failedQueries', () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  afterEach(() => client.clear());

  const show = async (key: string, queryFn: () => Promise<unknown>) => {
    const observer = new QueryObserver(client, { queryKey: [key, 1], queryFn });
    const leave = observer.subscribe(() => undefined);
    await observer.refetch();
    return { observer, leave };
  };

  it('finds only what is on screen, failed and has nothing to show', async () => {
    const failing = await show('goals', () => Promise.reject(new Error('x')));
    await show('alerts', () => Promise.resolve([]));
    await show('elsewhere', () => Promise.reject(new Error('x')));

    expect(failedQueries(client, ['goals', 'alerts']).map((query) => query.queryKey[0])).toEqual(['goals']);

    failing.leave();
    expect(failedQueries(client, ['goals'])).toEqual([]);
  });

  it('leaves a list that was loaded before alone', async () => {
    let online = true;
    const { observer } = await show('goals', () => (online ? Promise.resolve([1]) : Promise.reject(new Error('x'))));
    online = false;
    await observer.refetch();

    expect(observer.getCurrentResult().status).toBe('error');
    expect(failedQueries(client, ['goals'])).toEqual([]);
  });
});

describe('refusalOf', () => {
  it("gives the server's words only when it refused", () => {
    expect(refusalOf({ response: { status: 403, data: { message: 'For HR managers only' } } })).toBe('For HR managers only');
    expect(refusalOf({ response: { status: 500, data: { message: 'NullPointerException' } } })).toBeUndefined();
    expect(refusalOf({ response: { status: 404, data: {} } })).toBeUndefined();
    expect(refusalOf(new Error('Network Error'))).toBeUndefined();
  });
});
