import { Link, router } from '@inertiajs/react';

import { Badge } from '@/components/ui/Badge';
import { Button, buttonClassName } from '@/components/ui/Button';
import { type AuthUser, type Patient } from '@/types/clinic';

interface AccountControlsProps {
    clinicTz?: string;
    patients?: Patient[];
    activePatientId?: number;
    onPatientChange?: (patientId: number) => void;
    authUser: AuthUser | null;
}

export function AccountControls({
    clinicTz,
    patients,
    activePatientId,
    onPatientChange,
    authUser,
}: AccountControlsProps) {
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
