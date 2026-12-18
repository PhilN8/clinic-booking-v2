import { Head } from '@inertiajs/react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { CreateDoctorDialog } from '@/features/admin/doctors/components/CreateDoctorDialog';
import { DoctorsDataView } from '@/features/admin/doctors/components/DoctorsDataView';
import { DoctorsFilters } from '@/features/admin/doctors/components/DoctorsFilters';
import { EditDoctorDialog } from '@/features/admin/doctors/components/EditDoctorDialog';
import AdminLayout from '@/layouts/AdminLayout';
import { api } from '@/lib/api';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { type Doctor, type PaginatedResponse } from '@/types/clinic';

interface AdminDoctorsProps {
    todayDate: string;
    maxBookingDate: string;
    maxBookingDays: number;
    clinicTz: string;
}

export default function AdminDoctors({ clinicTz }: AdminDoctorsProps) {
    const [searchInput, setSearchInput] = useState('');
    const debouncedQuery = useDebouncedValue(searchInput.trim(), 150);
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [createOpen, setCreateOpen] = useState(false);
    const [editing, setEditing] = useState<Doctor | null>(null);

    useEffect(() => {
        setPage(1);
    }, [debouncedQuery]);

    const doctorsQuery = useQuery({
        queryKey: ['admin', 'doctors', { q: debouncedQuery, page, per_page: perPage }],
        queryFn: ({ signal }) => {
            const params = new URLSearchParams();
            if (debouncedQuery) params.set('q', debouncedQuery);
            params.set('page', String(page));
            params.set('per_page', String(perPage));
            return api<PaginatedResponse<Doctor>>(`/admin/data/doctors?${params.toString()}`, { signal });
        },
        placeholderData: keepPreviousData,
    });

    const rows = doctorsQuery.data?.data ?? [];
    const meta = doctorsQuery.data?.meta;
    const hasSearch = Boolean(searchInput.trim());

    return (
        <>
            <Head title="Doctors — Admin — Clinic Booking" />
            <AdminLayout
                title="Doctors"
                description="Manage clinic doctors and their daily working hours."
                clinicTz={clinicTz}
                actions={
                    <Button variant="primary" onClick={() => setCreateOpen(true)}>
                        Add doctor
                    </Button>
                }
            >
                <div className="space-y-4">
                    <DoctorsFilters
                        searchInput={searchInput}
                        setSearchInput={setSearchInput}
                        onClearSearch={() => setSearchInput('')}
                        hasSearch={hasSearch}
                    />

                    <DoctorsDataView
                        isPending={doctorsQuery.isPending}
                        isError={doctorsQuery.isError}
                        error={doctorsQuery.error}
                        refetch={() => void doctorsQuery.refetch()}
                        rows={rows}
                        meta={meta}
                        hasSearch={hasSearch}
                        onAddDoctor={() => setCreateOpen(true)}
                        onEdit={(doctor) => setEditing(doctor)}
                        onPageChange={setPage}
                        onPerPageChange={(nextPerPage) => {
                            setPerPage(nextPerPage);
                            setPage(1);
                        }}
                    />
                </div>

                <CreateDoctorDialog open={createOpen} onClose={() => setCreateOpen(false)} />
                <EditDoctorDialog key={editing?.id ?? 'none'} doctor={editing} onClose={() => setEditing(null)} />
            </AdminLayout>
        </>
    );
}
