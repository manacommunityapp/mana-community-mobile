import api from './apiClient';

export type RoleChangeKind =
  | 'ROLE_CREATED' | 'ROLE_DELETED' | 'PERMISSIONS_CHANGED' | 'PERMISSIONS_RESET'
  | 'PERSON_ROLES_CHANGED' | 'PERSON_PERMISSIONS_CHANGED';

export interface RoleChange {
  id: number;
  kind: RoleChangeKind;
  role: string | null;
  personName: string | null;
  added: string[];
  removed: string[];
  /** Null when nobody was signed in, or the account is gone. */
  changedBy: string | null;
  changedAt: string;
}

export interface RoleChangePage {
  content: RoleChange[];
  page: number;
  totalPages: number;
}

/** SPORTS_ADMIN reads as "Sports admin". */
export function roleLabel(name: string): string {
  const words = name.replace(/[_\s]+/g, ' ').trim().toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function changeTitle(change: RoleChange): string {
  const role = change.role ? roleLabel(change.role) : 'Role';
  const person = change.personName ?? 'Someone who has left';
  switch (change.kind) {
    case 'ROLE_CREATED': return `${role}: created`;
    case 'ROLE_DELETED': return `${role}: deleted`;
    case 'PERMISSIONS_CHANGED': return `${role}: permissions changed`;
    case 'PERMISSIONS_RESET': return `${role}: went back to the standard settings`;
    case 'PERSON_ROLES_CHANGED': return `${person}: roles changed`;
    case 'PERSON_PERMISSIONS_CHANGED': return `${person}: own permissions changed`;
  }
}

/** Role names in words; permission names are words already. */
export function changedNames(change: RoleChange, which: 'added' | 'removed'): string {
  const names = change[which];
  return (change.kind === 'PERSON_ROLES_CHANGED' ? names.map(roleLabel) : names).join(', ');
}

/** Newest first; the first page is 0. The server returns the caller's own society's history. */
export async function getRoleHistory(page: number): Promise<RoleChangePage> {
  const res = await api.get<RoleChangePage>('/roles/history', { params: { page, size: 25 } });
  return res.data;
}
