import {
  CreditCard,
  LayoutDashboard,
  LifeBuoy,
  Megaphone,
  MessageCircleQuestion,
  Package,
  ShieldAlert,
  SlidersHorizontal,
  TicketPercent,
  UserCog,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';

import { hasRole, type AdminProfile, type AdminRole } from '@/lib/admin';

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** PLAN.md section describing the screen. */
  planRef: string;
  /** Roles that see the item; OWNER always does. Omitted = every role. */
  roles?: readonly AdminRole[];
};

const ALL: readonly AdminRole[] = ['ADMIN', 'CONTENT', 'SUPPORT'];
const ADMIN_ONLY: readonly AdminRole[] = ['ADMIN'];

/**
 * Sidebar + page access. Keep in sync with the backend `@Admin(...)` guards — the backend is the
 * real enforcement, this only hides what a role can't use.
 * SUPPORT: overview, users, groups, support, moderation (no finances).
 * CONTENT: overview, packs, questions.
 * ADMIN: everything except admins. OWNER: everything.
 */
export const navItems: NavItem[] = [
  { href: '/overview', label: 'Overview', icon: LayoutDashboard, planRef: '§10.1', roles: ALL },
  { href: '/users', label: 'Users', icon: Users, planRef: '§10.2', roles: ['ADMIN', 'SUPPORT'] },
  { href: '/groups', label: 'Groups', icon: UsersRound, planRef: '§10.3', roles: ['ADMIN', 'SUPPORT'] },
  { href: '/packs', label: 'Packs', icon: Package, planRef: '§10.4', roles: ['ADMIN', 'CONTENT'] },
  { href: '/questions', label: 'Questions', icon: MessageCircleQuestion, planRef: '§10.4', roles: ['ADMIN', 'CONTENT'] },
  { href: '/purchases', label: 'Purchases', icon: CreditCard, planRef: '§10.5', roles: ADMIN_ONLY },
  { href: '/support', label: 'Support', icon: LifeBuoy, planRef: '§10.6', roles: ['ADMIN', 'SUPPORT'] },
  { href: '/moderation', label: 'Moderation', icon: ShieldAlert, planRef: '§10.7', roles: ['ADMIN', 'SUPPORT'] },
  { href: '/promo-codes', label: 'Promo codes', icon: TicketPercent, planRef: '§10.8', roles: ADMIN_ONLY },
  { href: '/broadcasts', label: 'Broadcasts', icon: Megaphone, planRef: '§10.8', roles: ADMIN_ONLY },
  { href: '/config', label: 'App config', icon: SlidersHorizontal, planRef: '§10.8', roles: ADMIN_ONLY },
  { href: '/admins', label: 'Admins', icon: UserCog, planRef: '§10.8', roles: ['OWNER'] },
];

function itemAllows(item: NavItem, admin: Pick<AdminProfile, 'role'>): boolean {
  return hasRole(admin, item.roles);
}

export function visibleNavItems(admin: Pick<AdminProfile, 'role'>): NavItem[] {
  return navItems.filter((item) => itemAllows(item, admin));
}

export function navItemForPath(pathname: string): NavItem | undefined {
  return navItems.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
}

/** Pages outside the nav (e.g. /account) are open to every admin. */
export function canAccessPath(admin: Pick<AdminProfile, 'role'>, pathname: string): boolean {
  const item = navItemForPath(pathname);
  return item ? itemAllows(item, admin) : true;
}
