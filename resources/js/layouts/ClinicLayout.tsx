import { Link, usePage } from '@inertiajs/react';
import { type ReactNode, useEffect, useState } from 'react';

import { type AuthUser, type Patient } from '@/types/clinic';
import { AccountControls } from './clinic/components/AccountControls';
import { ClinicNavLinks } from './clinic/components/ClinicNavLinks';
import { FlashBanners } from './clinic/components/FlashBanners';
import { MobileMenuButton } from './clinic/components/MobileMenuButton';
import { buildNavItems } from './clinic/nav';

interface ClinicLayoutProps {
    patients?: Patient[];
    activePatientId?: number;
    onPatientChange?: (patientId: number) => void;
    clinicTz?: string;
    children: ReactNode;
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
