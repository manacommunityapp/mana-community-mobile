import { useHrmOrg } from '@/hooks/useHrmOrg';
import { hrmService } from '@/services/hrmService';

jest.mock('@/services/hrmService', () => ({ hrmService: { getMyOrganizations: jest.fn() } }));
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true, default: { getItem: jest.fn().mockResolvedValue(null), setItem: jest.fn() },
}));

const organisations = hrmService.getMyOrganizations as jest.Mock;

describe('useHrmOrg', () => {
  it('says so when the organisations could not be loaded, and asks again the next time', async () => {
    organisations.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce([{ id: 5 }]);

    await useHrmOrg.getState().initialize();
    expect(useHrmOrg.getState()).toMatchObject({ failed: true, initialized: false, loading: false, activeOrgId: null });

    await Promise.all([useHrmOrg.getState().initialize(), useHrmOrg.getState().initialize()]);
    expect(useHrmOrg.getState()).toMatchObject({ failed: false, initialized: true, activeOrgId: 5 });
    expect(organisations).toHaveBeenCalledTimes(2);
  });
});
