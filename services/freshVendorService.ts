import { apiClient } from './apiClient';
import type {
  VendorCapabilityDto,
  VendorDocumentDto,
  UploadVendorDocumentRequest,
  FulfilmentGroupDto,
  RecordWeightRequest,
  WeightAdjustmentDto,
} from '@/types/freshVendor';

export interface ProductionBatchRequest {
  recipeName: string;
  batchCode: string;
  inputQty: string;
  outputQty: string;
  yieldPct?: string;
  temp?: string;
}

export interface BatchReleasePayload {
  inspectorName?: string;
  coreTemperature: number;
  sensoryCheckPassed: boolean;
  sealCheckPassed: boolean;
  phValue?: number;
  decision: 'RELEASE' | 'QUARANTINE';
  notes?: string;
}

export const freshVendorService = {
  getVendorCapabilities: async (vendorId: number): Promise<VendorCapabilityDto[]> => {
    const res = await apiClient.get<VendorCapabilityDto[]>(`/v1/fresh/vendor/capabilities?vendorId=${vendorId}`);
    return res.data;
  },

  getVendorDocuments: async (vendorId: number): Promise<VendorDocumentDto[]> => {
    const res = await apiClient.get<VendorDocumentDto[]>(`/v1/fresh/vendor/documents?vendorId=${vendorId}`);
    return res.data;
  },

  uploadVendorDocument: async (data: UploadVendorDocumentRequest): Promise<VendorDocumentDto> => {
    const res = await apiClient.post<VendorDocumentDto>('/v1/fresh/vendor/documents', data);
    return res.data;
  },

  getVendorFulfilmentGroups: async (vendorId: number): Promise<FulfilmentGroupDto[]> => {
    const res = await apiClient.get<FulfilmentGroupDto[]>(`/v1/fresh/fulfilment/vendors/${vendorId}/groups`);
    return res.data;
  },

  verifyHandover: async (groupId: number, otp: string, qrCodeToken?: string): Promise<FulfilmentGroupDto> => {
    const res = await apiClient.post<FulfilmentGroupDto>(`/v1/fresh/fulfilment/groups/${groupId}/verify-handover`, {
      otp,
      qrCodeToken,
    });
    return res.data;
  },

  recordActualWeight: async (data: RecordWeightRequest): Promise<WeightAdjustmentDto> => {
    const res = await apiClient.post<WeightAdjustmentDto>('/v1/fresh/weight/adjust', data);
    return res.data;
  },

  getDailyManifest: async (vendorId: string | number, date?: string): Promise<any> => {
    const dateParam = date ? `&date=${date}` : '';
    const res = await apiClient.get(`/v1/vendor/production-manifest?vendorId=${vendorId}${dateParam}`);
    return res.data;
  },

  getProductionCapacity: async (vendorId?: string | number, date?: string): Promise<any> => {
    const query = vendorId ? `?vendorId=${vendorId}` : '';
    const res = await apiClient.get(`/v1/vendor/production-capacity${query}`);
    return res.data;
  },

  createProductionBatch: async (data: ProductionBatchRequest): Promise<any> => {
    const res = await apiClient.post('/v1/vendor/batches', data);
    return res.data;
  },

  releaseBatchQc: async (batchNumber: string, payload: BatchReleasePayload): Promise<any> => {
    const res = await apiClient.post(`/v1/vendor/batches/${batchNumber}/release`, payload);
    return res.data;
  },

  getDeliveryRoutes: async (date?: string): Promise<any[]> => {
    const qs = date ? `?date=${date}` : '';
    const res = await apiClient.get<any[]>(`/v1/fresh/manifests/routes${qs}`);
    return res.data;
  },
};
