import { Head } from '@inertiajs/react';

import AdminLayout from '@/layouts/AdminLayout';

interface AdminPageProps {
    todayDate: string;
    maxBookingDate: string;
    maxBookingDays: number;
    clinicTz: string;
}

export default function AdminDoctors({ clinicTz }: AdminPageProps) {
    return (
        <>
            <Head title="Doctors — Admin — Clinic Booking" />
            <AdminLayout title="Doctors" description="Manage the clinic roster and working hours." clinicTz={clinicTz}>
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-600">
                    Doctor management is coming next.
                </div>
            </AdminLayout>
        </>
    );
}
