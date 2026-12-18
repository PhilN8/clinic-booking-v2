import { type AuthUser } from '@/types/clinic';

export interface NavItem {
    href: string;
    label: string;
    external?: boolean;
}

export const navLinkBaseClassName =
    'rounded-md px-2.5 py-2 text-sm font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none';

export function isActivePath(pathname: string, href: string): boolean {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
}

export function buildNavItems(authUser: AuthUser | null): NavItem[] {
    const navItems: NavItem[] = [
        { href: '/', label: 'Home' },
        { href: '/doctors', label: 'Doctors' },
    ];
    if (authUser?.role === 'patient') {
        navItems.push({ href: '/my/appointments', label: 'My appointments' });
    }
    if (authUser?.role === 'doctor') {
        navItems.push({ href: '/doctor/schedule', label: 'My schedule' });
    }
    if (authUser?.role === 'admin') {
        navItems.push({ href: '/admin', label: 'Admin' });
    }
    navItems.push({ href: '/docs', label: 'API docs', external: true });
    return navItems;
}
