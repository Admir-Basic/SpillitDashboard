/**
 * Admin auth types + role rules.
 *
 * TODO: once the backend admin contract is final, run `pnpm api:generate` and
 * replace these hand-written types with the generated `AdminProfile` / `AdminRole`
 * models (shapes match `/v1/admin/*` in the backend OpenAPI).
 */

export const ADMIN_ROLES = ['OWNER', 'ADMIN', 'CONTENT', 'SUPPORT'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];

export type AdminProfile = {
  id: string;
  email: string;
  role: AdminRole;
  totpEnabled: boolean;
  lastLoginAt: string | null;
  disabled: boolean;
  createdAt: string;
};

export type AdminSessionResponse = { admin: AdminProfile };

export type TotpSetup = { secret: string; otpauthUrl: string };

export const ROLE_LABELS: Record<AdminRole, string> = {
  OWNER: 'Owner',
  ADMIN: 'Admin',
  CONTENT: 'Content',
  SUPPORT: 'Support',
};

export const ROLE_DESCRIPTIONS: Record<AdminRole, string> = {
  OWNER: 'Full access, including admin accounts.',
  ADMIN: 'Full access except managing admin accounts.',
  CONTENT: 'Packs and questions.',
  SUPPORT: 'Users, groups, support inbox and moderation. No finances.',
};

/** OWNER passes every role check (mirrors the backend `@Admin(...)` guard). */
export function hasRole(admin: Pick<AdminProfile, 'role'> | null | undefined, roles?: readonly AdminRole[]): boolean {
  if (!admin) return false;
  if (!roles || roles.length === 0) return true;
  return admin.role === 'OWNER' || roles.includes(admin.role);
}
