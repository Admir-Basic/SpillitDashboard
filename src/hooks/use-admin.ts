'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';

import { api } from '@/api/client';
import { hasRole, type AdminProfile, type AdminRole } from '@/lib/admin';

export const adminMeQueryKey = ['admin', 'me'] as const;

export function fetchAdminMe(signal?: AbortSignal) {
  return api.get<AdminProfile>('/admin/me', { signal });
}

/** The signed-in admin (`GET /v1/admin/me` through the session proxy). */
export function useAdmin() {
  const query = useQuery({
    queryKey: adminMeQueryKey,
    queryFn: ({ signal }) => fetchAdminMe(signal),
    staleTime: 5 * 60_000,
    retry: false,
  });
  // The server (and the hydration pass) never has the profile: hide it until hydrated so role-dependent
  // markup (finance columns, nav items) is identical on both sides — avoids hydration mismatches.
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);
  const admin = hydrated ? query.data : undefined;
  const can = useCallback((roles?: readonly AdminRole[]) => hasRole(admin, roles), [admin]);
  return { ...query, admin, can };
}

const noopSubscribe = () => () => {};

/** Put a fresh profile into the cache (after login, password change, 2FA toggle, …). */
export function useSetAdmin() {
  const queryClient = useQueryClient();
  return useCallback((admin: AdminProfile) => queryClient.setQueryData(adminMeQueryKey, admin), [queryClient]);
}
