import { Link, router, usePage } from '@inertiajs/react';
import { type ReactNode } from 'react';

import { type AuthUser, type Patient } from '../types/clinic';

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

    const flash = page.flash as Record<string, unknown> | undefined;
    const successMsg = typeof flash?.success === 'string' ? flash.success : null;
    const errorMsg = typeof flash?.error === 'string' ? flash.error : null;

    const handleLogout = () => {
        router.post('/logout');
    };

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900">
            <header className="border-b border-slate-200 bg-white">
                <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
                    <div className="flex items-center gap-6">
                        <Link href="/" className="text-lg font-semibold tracking-tight text-slate-900">
                            Clinic Booking
                        </Link>
                        <nav className="flex items-center gap-4 text-sm font-medium text-slate-600">
                            <Link href="/" className="hover:text-slate-900">
                                Home
                            </Link>
                            <Link href="/doctors" className="hover:text-slate-900">
                                Doctors
                            </Link>
                            {authUser?.role === 'patient' && (
                                <Link href="/my/appointments" className="hover:text-slate-900">
                                    My Appointments
                                </Link>
                            )}
                            {authUser?.role === 'doctor' && (
                                <Link href="/doctor/schedule" className="hover:text-slate-900">
                                    My Schedule
                                </Link>
                            )}
                            {authUser?.role === 'admin' && (
                                <Link href="/admin" className="hover:text-slate-900">
                                    Admin
                                </Link>
                            )}
                            <a href="/docs" className="hover:text-slate-900">
                                API Docs
                            </a>
                        </nav>
                    </div>

                    <div className="flex items-center gap-3">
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
                                    onChange={(e) => onPatientChange(Number(e.target.value))}
                                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-900 focus:border-sky-600 focus:outline-none"
                                >
                                    {patients.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}
                        {authUser ? (
                            <div className="flex items-center gap-3">
                                <span className="text-sm text-slate-700">
                                    {authUser.name}{' '}
                                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-600">
                                        {authUser.role}
                                    </span>
                                </span>
                                <button
                                    type="button"
                                    onClick={handleLogout}
                                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                    Log out
                                </button>
                            </div>
                        ) : (
                            <div className="flex items-center gap-2">
                                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                                    Guest
                                </span>
                                <Link
                                    href="/login"
                                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                                >
                                    Log in
                                </Link>
                                <Link
                                    href="/register"
                                    className="rounded-md bg-sky-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-sky-800"
                                >
                                    Register
                                </Link>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
                {successMsg && (
                    <div className="mb-6 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-medium text-sky-900">
                        {successMsg}
                    </div>
                )}
                {errorMsg && (
                    <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
                        {errorMsg}
                    </div>
                )}
                {children}
            </main>
        </div>
    );
}
