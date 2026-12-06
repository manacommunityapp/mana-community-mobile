import api from './apiClient';

export interface MaterialPass {
  id: number;
  direction: 'IN' | 'OUT';
  description: string;
  items?: string | null;
  vehicleNumber?: string | null;
  carrierName?: string | null;
  expectedDate: string;
  status: 'REQUESTED' | 'APPROVED' | 'REJECTED' | 'CLEARED' | 'CANCELLED';
  requestedByName?: string | null;
  flatNumber?: string | null;
}

export interface UtilityVehicle {
  id: number;
  vehicleType: string;
  vehicleNumber: string;
  driverName?: string | null;
  quantity?: number | null;
  unit?: string | null;
  enteredAt: string;
  exitedAt?: string | null;
}

export interface UtilityVehicleInput {
  vehicleType: string;
  vehicleNumber: string;
  driverName?: string;
  driverPhone?: string;
  supplier?: string;
  quantity?: number;
  unit?: string;
}

export interface ResidentIdentity {
  userId: number;
  fullName: string;
  flatNumber?: string | null;
  tower?: string | null;
  role?: string | null;
}

export interface AdmittedGuest {
  guestName: string;
  residentName?: string | null;
  flatNumber?: string | null;
  recurring?: boolean;
}

export const UTILITY_VEHICLE_TYPES = ['WATER_TANKER', 'DIESEL_SUPPLY', 'GARBAGE', 'SEPTIC', 'GAS', 'OTHER'] as const;

/** The gate desk's tools: guest codes, material passes, utility vehicles, resident identity, patrol tags. */
export const gateOpsService = {
  async admitGuest(passCode: string, gate?: string): Promise<AdmittedGuest> {
    const res = await api.post<AdmittedGuest>('/visitors/guest-pass/scan', { passCode: passCode.trim(), gate });
    return res.data;
  },

  async lookupMaterialPass(code: string): Promise<MaterialPass> {
    const res = await api.get<MaterialPass>(`/gate/material-passes/lookup?code=${encodeURIComponent(code.trim())}`);
    return res.data;
  },

  async clearMaterialPass(passCode: string, note?: string, gate?: string): Promise<MaterialPass> {
    const res = await api.post<MaterialPass>('/gate/material-passes/clear', { passCode: passCode.trim(), note, gate });
    return res.data;
  },

  async verifyResident(code: string): Promise<ResidentIdentity> {
    const res = await api.post<ResidentIdentity>('/gate/resident-id/verify', { code: code.trim() });
    return res.data;
  },

  /** The signed, short-lived code a resident shows at the gate. */
  async myResidentCode(): Promise<{ code: string; expiresAt: string }> {
    const res = await api.get<{ code: string; expiresAt: string }>('/gate/resident-id');
    return res.data;
  },

  async vehiclesInside(): Promise<UtilityVehicle[]> {
    const res = await api.get<UtilityVehicle[]>('/gate/utility-vehicles/inside');
    return Array.isArray(res.data) ? res.data : [];
  },

  async logVehicleEntry(input: UtilityVehicleInput): Promise<UtilityVehicle> {
    const res = await api.post<UtilityVehicle>('/gate/utility-vehicles', input);
    return res.data;
  },

  async logVehicleExit(id: number): Promise<UtilityVehicle> {
    const res = await api.put<UtilityVehicle>(`/gate/utility-vehicles/${id}/exit`, {});
    return res.data;
  },

  /** A patrol checkpoint is checked in by the code read from its QR or NFC tag. */
  async scanPatrolTag(tagCode: string): Promise<void> {
    await api.post('/guard/patrol/scan', { tagCode: tagCode.trim() });
  },
};
