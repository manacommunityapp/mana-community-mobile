import { apiClient, setTenantCommunityId, tokenStore } from './apiClient';

export interface CommunityRoleContext {
  communityId: number;
  communityName?: string;
  roles: string[];
  flatNumbers?: string[];
  isDefault?: boolean;
}

export interface MultiCommunityListResponse {
  userId: number;
  activeCommunityId: number;
  communities: CommunityRoleContext[];
}

export interface SwitchCommunityResponse {
  userId: string;
  token: string;
  refreshToken?: string;
  communityId: number;
  role?: string;
  roles?: string[];
  enabledModules?: string[];
}

export async function fetchMyCommunities(): Promise<MultiCommunityListResponse> {
  const { data } = await apiClient.get<MultiCommunityListResponse>('/auth/communities');
  return data;
}

export async function switchActiveCommunityContext(communityId: number): Promise<SwitchCommunityResponse> {
  const { data } = await apiClient.post<SwitchCommunityResponse>('/auth/switch-community', { communityId });
  if (data.token) {
    await tokenStore.setAccess(data.token);
  }
  if (data.refreshToken) {
    await tokenStore.setRefresh(data.refreshToken);
  }
  setTenantCommunityId(data.communityId ?? communityId);
  return data;
}
