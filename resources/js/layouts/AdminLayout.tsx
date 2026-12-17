import { Link, router, usePage } from '@inertiajs/react';
import { type ReactNode, useEffect, useState } from 'react';

import { type AuthUser } from '@/types/clinic';

interface AdminLayoutProps {
    title: string;
    clinicTz?: string;
    description?: string;
    actions?: ReactNode;
    children: ReactNode;
}

interface AdminNavItem {
    label: string;
    href: string;
}

const navItems: AdminNavItem[] = [
    { label: 'Overview', href: '/admin' },
    { label: 'Appointments', href: '/admin/appointments' },
    { label: 'Doctors', href: '/admin/doctors' },
    { label: 'Users', href: '/admin/users' },
];

function isActivePath(currentPath: string, href: string): boolean {
    if (href === '/admin') {
        return currentPath === '/admin';
    }
    return currentPath === href || currentPath.startsWith(`${href}/`);
}

export default function AdminLayout({ title, clinicTz, description, actions, children }: AdminLayoutProps) {
    const page = usePage();
    const props = page.props as { auth?: { user?: AuthUser | null } };
    const authUser = props.auth?.user ?? null;
    const currentPath = (page.url ?? '/admin').split('?')[0];
    const flash = page.flash as Record<string, unknown> | undefined;
    const successMsg = typeof flash?.success === 'string' ? flash.success : null;
    const errorMsg = typeof flash?.error === 'string' ? flash.error : null;
    const [menuOpen, setMenuOpen] = useState(false);

    const handleLogout = () => {
        router.post('/logout');
    };

    useEffect(() => {
        if (!menuOpen) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setMenuOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [menuOpen]);

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
                <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setMenuOpen((open) => !open)}
                            aria-expanded={menuOpen}
                            aria-controls="admin-sidebar"
                            className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none lg:hidden"
                        >
                            {menuOpen ? 'Close' : 'Menu'}
                        </button>
                        <Link
                            href="/admin"
                            className="flex items-baseline gap-2 rounded-sm text-slate-900 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                        >
                            <span className="text-base font-semibold tracking-tight">Clinic Booking</span>
                            <span className="text-xs font-medium tracking-wide text-slate-400 uppercase">Admin</span>
                        </Link>
                    </div>

                    <div className="flex items-center gap-3">
                        {clinicTz && (
                            <span className="hidden rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 sm:inline-block">
                                {clinicTz}
                            </span>
                        )}
                        <Link
                            href="/"
                            className="hidden rounded-sm text-sm font-medium text-slate-600 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none sm:inline"
                        >
                            View site
                        </Link>
                        {authUser && (
                            <div className="hidden items-center gap-2 text-sm text-slate-700 md:flex">
                                <span>{authUser.name}</span>
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 capitalize">
                                    {authUser.role}
                                </span>
                            </div>
                        )}
                        <button
                            type="button"
                            onClick={handleLogout}
                            className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none md:min-h-9"
                        >
                            Log out
                        </button>
                    </div>
                </div>
            </header>

            <div className="mx-auto flex max-w-7xl flex-col lg:flex-row">
                <aside
                    id="admin-sidebar"
                    className={`${menuOpen ? 'block' : 'hidden'} w-full shrink-0 border-b border-slate-200 bg-white lg:sticky lg:top-14 lg:block lg:h-[calc(100vh-3.5rem)] lg:w-60 lg:border-r lg:border-b-0`}
                >
                    <nav aria-label="Admin" className="space-y-1 p-3">
                        {navItems.map((item) => {
                            const active = isActivePath(currentPath, item.href);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    aria-current={active ? 'page' : undefined}
                                    onClick={() => setMenuOpen(false)}
                                    className={`flex min-h-11 items-center rounded-lg px-3 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none lg:min-h-10 ${
                                        active
                                            ? 'bg-sky-50 font-medium text-sky-800'
                                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                                    }`}
                                >
                                    {item.label}
                                </Link>
                            );
                        })}
                    </nav>
                </aside>

                <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
                    {successMsg && (
                        <div
                            role="status"
                            className="mb-6 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-900"
                        >
                            {successMsg}
                        </div>
                    )}
                    {errorMsg && (
                        <div
                            role="alert"
                            className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                        >
                            {errorMsg}
                        </div>
                    )}

                    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">{title}</h1>
                            {description && <p className="mt-1 text-sm text-slate-600">{description}</p>}
                        </div>
                        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
                    </div>

                    {children}
                </main>
            </div>
        </div>
    );
}
