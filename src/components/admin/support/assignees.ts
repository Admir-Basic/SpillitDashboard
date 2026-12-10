'use client';

import { useMemo } from 'react';

import { useAdminListAdmins } from '@/api/generated/endpoints/admin-admins/admin-admins';
import type { AdminProfile } from '@/api/generated/model';

/**
 * Admins a ticket can be assigned to. `GET /admin/admins` is OWNER-only: for other roles the call
 * returns 403 and `admins` is null → the UI offers only "Assign to me" / "Unassign".
 */
export function useAssignableAdmins() {
  const query = useAdminListAdmins({ query: { retry: false, staleTime: 5 * 60_000 } });
  const admins = useMemo<AdminProfile[] | null>(() => {
    if (!query.data) return null;
    return query.data.items
      .filter((a) => !a.disabled && (a.role === 'OWNER' || a.role === 'ADMIN' || a.role === 'SUPPORT'))
      .sort((a, b) => a.email.localeCompare(b.email));
  }, [query.data]);
  return { admins, isPending: query.isPending };
}
