jest.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WHEN_UNLOCKED_THIS_DEVICE_ONLY',
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('@/security', () => ({
  secureLog: { warn: jest.fn(), info: jest.fn(), security: jest.fn(), debug: jest.fn(), error: jest.fn() },
}));

import api from '@/services/apiClient';
import { gateOpsService } from '@/services/gateOpsService';

describe('gateOpsService', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  it('admits a guest by the code typed or scanned, trimmed', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { guestName: 'Cook' } } as never);
    const guest = await gateOpsService.admitGuest(' 123456 ', 'Main');
    expect(post).toHaveBeenCalledWith('/visitors/guest-pass/scan', { passCode: '123456', gate: 'Main' });
    expect(guest.guestName).toBe('Cook');
  });

  it('looks up and clears a material pass', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: { id: 1, status: 'APPROVED' } } as never);
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { id: 1, status: 'CLEARED' } } as never);
    await gateOpsService.lookupMaterialPass('AB CD');
    expect(get).toHaveBeenCalledWith('/gate/material-passes/lookup?code=AB%20CD');
    const cleared = await gateOpsService.clearMaterialPass('ABCD2345', 'all items');
    expect(post).toHaveBeenCalledWith('/gate/material-passes/clear', { passCode: 'ABCD2345', note: 'all items', gate: undefined });
    expect(cleared.status).toBe('CLEARED');
  });

  it('verifies a resident code and fetches the resident\'s own', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { userId: 4, fullName: 'Asha' } } as never);
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: { code: 'MID1.4.1.abc', expiresAt: '2026-12-07T10:05:00Z' } } as never);
    expect((await gateOpsService.verifyResident('MID1.4.1.abc')).fullName).toBe('Asha');
    expect(post).toHaveBeenCalledWith('/gate/resident-id/verify', { code: 'MID1.4.1.abc' });
    expect((await gateOpsService.myResidentCode()).code).toBe('MID1.4.1.abc');
    expect(get).toHaveBeenCalledWith('/gate/resident-id');
  });

  it('logs utility vehicles in and out and lists those inside', async () => {
    const get = jest.spyOn(api, 'get').mockResolvedValue({ data: [{ id: 7 }] } as never);
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: { id: 7 } } as never);
    const put = jest.spyOn(api, 'put').mockResolvedValue({ data: { id: 7, exitedAt: 'x' } } as never);
    expect(await gateOpsService.vehiclesInside()).toHaveLength(1);
    expect(get).toHaveBeenCalledWith('/gate/utility-vehicles/inside');
    await gateOpsService.logVehicleEntry({ vehicleType: 'WATER_TANKER', vehicleNumber: 'KA01AB1234' });
    expect(post).toHaveBeenCalledWith('/gate/utility-vehicles', { vehicleType: 'WATER_TANKER', vehicleNumber: 'KA01AB1234' });
    await gateOpsService.logVehicleExit(7);
    expect(put).toHaveBeenCalledWith('/gate/utility-vehicles/7/exit', {});
  });

  it('returns an empty list when the server sends something else', async () => {
    jest.spyOn(api, 'get').mockResolvedValue({ data: null } as never);
    expect(await gateOpsService.vehiclesInside()).toEqual([]);
  });

  it('checks a patrol checkpoint in by its tag code', async () => {
    const post = jest.spyOn(api, 'post').mockResolvedValue({ data: {} } as never);
    await gateOpsService.scanPatrolTag(' PTL-ABC ');
    expect(post).toHaveBeenCalledWith('/guard/patrol/scan', { tagCode: 'PTL-ABC' });
  });
});
