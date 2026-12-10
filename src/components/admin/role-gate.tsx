'use client';

import type { ReactNode } from 'react';

import { useAdmin } from '@/hooks/use-admin';
import type { AdminRole } from '@/lib/admin';

type RoleGateProps = {
  /** Allowed roles; OWNER always passes. */
  roles: readonly AdminRole[];
  children: ReactNode;
  /** Rendered when the admin lacks the role (default: nothing). */
  fallback?: ReactNode;
};

/**
 * Hide UI the current admin's role can't use (buttons, columns, finance numbers…).
 * UX only — the backend enforces roles on every endpoint.
 *
 * @example <RoleGate roles={['ADMIN']}><Button>Refund</Button></RoleGate>
 */
export function RoleGate({ roles, children, fallback = null }: RoleGateProps) {
  const { can, isPending } = useAdmin();
  if (isPending) return null;
  return can(roles) ? children : fallback;
}
