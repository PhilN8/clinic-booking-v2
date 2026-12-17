import { Link, router, usePage } from '@inertiajs/react';
import { type ReactNode, useEffect, useState } from 'react';

import { Badge } from '@/components/ui/Badge';
import { Button, buttonClassName } from '@/components/ui/Button';
import { type AuthUser, type Patient } from '@/types/clinic';

interface ClinicLayoutProps {
    patients?: Patient[];
    activePatientId?: number;
    onPatientChange?: (patientId: number) => void;
    clinicTz?: string;
    children: ReactNode;
}

interface NavItem {
    href: string;
    label: string;
    external?: boolean;
}

function isActivePath(pathname: string, href: string): boolean {
    if (href === '/') return pathname === '/';
    return pathname === href || pathname.startsWith(`${href}/`);
}

function buildNavItems(authUser: AuthUser | null): NavItem[] {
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

const navLinkBaseClassName =
    'rounded-md px-2.5 py-2 text-sm font-medium transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none';

interface ClinicNavLinksProps {
    items: NavItem[];
    pathname: string;
    onNavigate?: () => void;
}

function ClinicNavLinks({ items, pathname, onNavigate }: ClinicNavLinksProps) {
    return (
        <>
            {items.map((item) => {
                const active = isActivePath(pathname, item.href);
                const className = `${navLinkBaseClassName} ${
                    active ? 'bg-sky-50 text-sky-800' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`;
                if (item.external) {
                    return (
                        <a
                            key={item.href}
                            href={item.href}
                            aria-current={active ? 'page' : undefined}
                            onClick={onNavigate}
                            className={className}
                        >
                            {item.label}
                        </a>
                    );
                }
                return (
                    <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? 'page' : undefined}
                        onClick={onNavigate}
                        className={className}
                    >
                        {item.label}
                    </Link>
                );
            })}
        </>
    );
}

interface AccountControlsProps {
    clinicTz?: string;
    patients?: Patient[];
    activePatientId?: number;
    onPatientChange?: (patientId: number) => void;
    authUser: AuthUser | null;
}

function AccountControls({ clinicTz, patients, activePatientId, onPatientChange, authUser }: AccountControlsProps) {
    const handleLogout = () => {
        router.post('/logout');
    };

    return (
        <>
            {clinicTz && (
                <span className="hidden rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 sm:inline-block">
                    {clinicTz}
                </span>
            )}
            {patients && patients.length > 0 && activePatientId !== undefined && onPatientChange && (
                <label className="flex items-center gap-2 text-sm text-slate-600">
                    <span>Patient:</span>
                    <select
                        value={activePatientId}
                        onChange={(event) => onPatientChange(Number(event.target.value))}
                        className="min-h-11 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-900 focus:border-sky-600 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none sm:min-h-9"
                    >
                        {patients.map((patient) => (
                            <option key={patient.id} value={patient.id}>
                                {patient.name}
                            </option>
                        ))}
                    </select>
                </label>
            )}
            {authUser ? (
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <span className="flex items-center gap-2 text-sm text-slate-700">
                        {authUser.name}
                        <Badge className="capitalize">{authUser.role}</Badge>
                    </span>
                    <Button variant="secondary" size="sm" onClick={handleLogout}>
                        Log out
                    </Button>
                </div>
            ) : (
                <div className="flex flex-wrap items-center gap-2">
                    <Badge>Guest</Badge>
                    <Link href="/login" className={buttonClassName('secondary', 'sm')}>
                        Log in
                    </Link>
                    <Link href="/register" className={buttonClassName('primary', 'sm')}>
                        Register
                    </Link>
                </div>
            )}
        </>
    );
}

interface MobileMenuButtonProps {
    open: boolean;
    onToggle: () => void;
}

function MobileMenuButton({ open, onToggle }: MobileMenuButtonProps) {
    return (
        <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label={open ? 'Close navigation' : 'Open navigation'}
            className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 transition-colors duration-150 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none md:hidden"
        >
            {open ? (
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
                    <path d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L8.94 10l-4.72 4.72a.75.75 0 1 0 1.06 1.06L10 11.06l4.72 4.72a.75.75 0 1 0 1.06-1.06L11.06 10l4.72-4.72a.75.75 0 1 0 1.06-1.06L10 8.94 5.28 4.22Z" />
                </svg>
            ) : (
                <svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5">
                    <path
                        fillRule="evenodd"
                        d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 4.75Zm0 5A.75.75 0 0 1 2.75 9h14.5a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1-.75-.75Zm0 5a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1-.75-.75Z"
                        clipRule="evenodd"
                    />
                </svg>
            )}
        </button>
    );
}

interface FlashBannersProps {
    successMsg: string | null;
    errorMsg: string | null;
}

function FlashBanners({ successMsg, errorMsg }: FlashBannersProps) {
    return (
        <>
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
        </>
    );
}

export default function ClinicLayout({
    patients,
    activePatientId,
    onPatientChange,
    clinicTz,
    children,
}: ClinicLayoutProps) {
    const page = usePage();
    const props = page.props as { auth?: { user?: AuthUser | null } };
    const authUser = props.auth?.user ?? null;
    const [mobileOpen, setMobileOpen] = useState(false);

    const pathname = page.url.split('?')[0].split('#')[0];

    useEffect(() => {
        if (!mobileOpen) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setMobileOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [mobileOpen]);

    const flash = page.flash as Record<string, unknown> | undefined;
    const successMsg = typeof flash?.success === 'string' ? flash.success : null;
    const errorMsg = typeof flash?.error === 'string' ? flash.error : null;
    const navItems = buildNavItems(authUser);

    const accountControls = (
        <AccountControls
            clinicTz={clinicTz}
            patients={patients}
            activePatientId={activePatientId}
            onPatientChange={onPatientChange}
            authUser={authUser}
        />
    );

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <header className="border-b border-slate-200 bg-white">
                <div className="mx-auto max-w-5xl px-4 sm:px-6">
                    <div className="flex min-h-16 items-center justify-between gap-4 py-3">
                        <div className="flex items-center gap-6">
                            <Link
                                href="/"
                                className="rounded-md text-lg font-semibold tracking-tight text-slate-900 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                            >
                                Clinic Booking
                            </Link>
                            <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
                                <ClinicNavLinks items={navItems} pathname={pathname} />
                            </nav>
                        </div>

                        <div className="hidden items-center gap-3 md:flex">{accountControls}</div>

                        <MobileMenuButton open={mobileOpen} onToggle={() => setMobileOpen((open) => !open)} />
                    </div>

                    {mobileOpen && (
                        <div id="mobile-navigation" className="border-t border-slate-200 py-3 md:hidden">
                            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
                                <ClinicNavLinks
                                    items={navItems}
                                    pathname={pathname}
                                    onNavigate={() => setMobileOpen(false)}
                                />
                            </nav>
                            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-3">
                                {accountControls}
                            </div>
                        </div>
                    )}
                </div>
            </header>

            <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
                <FlashBanners successMsg={successMsg} errorMsg={errorMsg} />
                {children}
            </main>
        </div>
    );
}
