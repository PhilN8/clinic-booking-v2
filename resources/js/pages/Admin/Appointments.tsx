import { Head } from '@inertiajs/react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { BookAppointmentDialog } from '@/features/admin/appointments/components/BookAppointmentDialog';
import { CancelAppointmentDialog } from '@/features/admin/appointments/components/CancelAppointmentDialog';
import { AppointmentsDataView } from '@/features/admin/appointments/components/AppointmentsDataView';
import { RescheduleAppointmentDialog } from '@/features/admin/appointments/components/RescheduleAppointmentDialog';
import { AppointmentsFilters } from '@/features/admin/appointments/components/AppointmentsFilters';
import { type AdminAppointmentRow } from '@/features/admin/appointments/types';
import AdminLayout from '@/layouts/AdminLayout';
import { api } from '@/lib/api';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { type Doctor, type PaginatedResponse, type Patient } from '@/types/clinic';

const EMPTY_DOCTORS: Doctor[] = [];
const EMPTY_PATIENTS: Patient[] = [];

interface AdminAppointmentsProps {
    todayDate: string;
    maxBookingDate: string;
    maxBookingDays: number;
    clinicTz: string;
    doctors?: Doctor[];
    patients?: Patient[];
}

export default function AdminAppointments({
    todayDate,
    maxBookingDate,
    clinicTz,
    doctors = EMPTY_DOCTORS,
    patients = EMPTY_PATIENTS,
}: AdminAppointmentsProps) {
    const [searchInput, setSearchInput] = useState('');
    const debouncedQuery = useDebouncedValue(searchInput.trim(), 150);
    const [status, setStatus] = useState('');
    const [selectedDoctorId, setSelectedDoctorId] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);

    const [bookOpen, setBookOpen] = useState(false);
    const [rescheduling, setRescheduling] = useState<AdminAppointmentRow | null>(null);
    const [cancelling, setCancelling] = useState<AdminAppointmentRow | null>(null);

    useEffect(() => {
        setPage(1);
    }, [debouncedQuery]);

    const appointmentsQuery = useQuery({
        queryKey: [
            'admin',
            'appointments',
            { q: debouncedQuery, status, selectedDoctorId, dateFrom, dateTo, page, perPage },
        ],
        queryFn: ({ signal }) => {
            const params = new URLSearchParams();
            if (debouncedQuery) params.set('q', debouncedQuery);
            if (status) params.set('status', status);
            if (selectedDoctorId) params.set('doctor_id', selectedDoctorId);
            if (dateFrom) params.set('date_from', dateFrom);
            if (dateTo) params.set('date_to', dateTo);
            params.set('page', String(page));
            params.set('per_page', String(perPage));
            return api<PaginatedResponse<AdminAppointmentRow>>(`/admin/data/appointments?${params.toString()}`, {
                signal,
            });
        },
        placeholderData: keepPreviousData,
    });

    const rows = appointmentsQuery.data?.data ?? [];
    const meta = appointmentsQuery.data?.meta;
    const hasActiveFilters = Boolean(searchInput.trim() || status || selectedDoctorId || dateFrom || dateTo);

    const clearFilters = () => {
        setSearchInput('');
        setStatus('');
        setSelectedDoctorId('');
        setDateFrom('');
        setDateTo('');
        setPage(1);
    };

    return (
        <>
            <Head title="Appointments — Admin — Clinic Booking" />
            <AdminLayout
                title="Appointments"
                description="Search, filter, and manage clinic appointments."
                clinicTz={clinicTz}
                actions={
                    <Button variant="primary" onClick={() => setBookOpen(true)}>
                        Book appointment
                    </Button>
                }
            >
                <div className="space-y-4">
                    <AppointmentsFilters
                        searchInput={searchInput}
                        setSearchInput={setSearchInput}
                        status={status}
                        setStatus={setStatus}
                        selectedDoctorId={selectedDoctorId}
                        setSelectedDoctorId={setSelectedDoctorId}
                        dateFrom={dateFrom}
                        setDateFrom={setDateFrom}
                        dateTo={dateTo}
                        setDateTo={setDateTo}
                        doctors={doctors}
                        onClearFilters={clearFilters}
                        onFilterChanged={() => setPage(1)}
                        hasActiveFilters={hasActiveFilters}
                    />

                    <AppointmentsDataView
                        isPending={appointmentsQuery.isPending}
                        isError={appointmentsQuery.isError}
                        error={appointmentsQuery.error}
                        refetch={() => void appointmentsQuery.refetch()}
                        rows={rows}
                        meta={meta}
                        hasActiveFilters={hasActiveFilters}
                        onClearFilters={clearFilters}
                        onReschedule={(row) => setRescheduling(row)}
                        onCancel={(row) => setCancelling(row)}
                        onPageChange={setPage}
                        onPerPageChange={(nextPerPage) => {
                            setPerPage(nextPerPage);
                            setPage(1);
                        }}
                    />
                </div>

                {bookOpen && (
                    <BookAppointmentDialog
                        open={bookOpen}
                        onClose={() => setBookOpen(false)}
                        doctors={doctors}
                        patients={patients}
                        todayDate={todayDate}
                        maxBookingDate={maxBookingDate}
                    />
                )}

                <RescheduleAppointmentDialog
                    key={rescheduling?.id ?? 'none'}
                    appointment={rescheduling}
                    onClose={() => setRescheduling(null)}
                    todayDate={todayDate}
                    maxBookingDate={maxBookingDate}
                />

                <CancelAppointmentDialog
                    key={cancelling?.id ?? 'none'}
                    appointment={cancelling}
                    onClose={() => setCancelling(null)}
                />
            </AdminLayout>
        </>
    );
}
