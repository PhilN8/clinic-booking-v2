import { Head } from '@inertiajs/react';

import AdminLayout from '@/layouts/AdminLayout';

interface AdminPageProps {
    todayDate: string;
    maxBookingDate: string;
    maxBookingDays: number;
    clinicTz: string;
}

export default function AdminAppointments({ clinicTz }: AdminPageProps) {
    return (
        <>
            <Head title="Appointments — Admin — Clinic Booking" />
            <AdminLayout
                title="Appointments"
                description="Search, filter, and manage clinic appointments."
                clinicTz={clinicTz}
            >
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-600">
                    Appointment management is coming next.
                </div>
            </AdminLayout>
        </>
    );
}
