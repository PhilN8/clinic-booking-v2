import { Head } from '@inertiajs/react';

import AdminLayout from '@/layouts/AdminLayout';

interface AdminPageProps {
    todayDate: string;
    maxBookingDate: string;
    maxBookingDays: number;
    clinicTz: string;
}

export default function AdminUsers({ clinicTz }: AdminPageProps) {
    return (
        <>
            <Head title="Users — Admin — Clinic Booking" />
            <AdminLayout title="Users" description="Find accounts and maintain access roles." clinicTz={clinicTz}>
                <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-600">
                    User management is coming next.
                </div>
            </AdminLayout>
        </>
    );
}
