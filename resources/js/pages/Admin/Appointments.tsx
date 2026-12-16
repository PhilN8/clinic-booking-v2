import { Head } from '@inertiajs/react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useId, useState } from 'react';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { Table, TableBody, TableHead, TableRow, Td, Th } from '@/components/ui/Table';
import AdminLayout from '@/layouts/AdminLayout';
import { ApiError, api } from '@/lib/api';
import { type AdminAppointmentRow, type Doctor, type PaginatedResponse } from '@/types/clinic';

interface AdminAppointmentsProps {
    todayDate: string;
    maxBookingDate: string;
    maxBookingDays: number;
    clinicTz: string;
    doctors?: Doctor[];
}

export default function AdminAppointments({ clinicTz, doctors = [] }: AdminAppointmentsProps) {
    const statusId = useId();
    const doctorId = useId();
    const dateFromId = useId();
    const dateToId = useId();

    const [searchInput, setSearchInput] = useState('');
    const [debouncedQuery, setDebouncedQuery] = useState('');
    const [status, setStatus] = useState('');
    const [selectedDoctorId, setSelectedDoctorId] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setDebouncedQuery(searchInput.trim());
            setPage(1);
        }, 150);
        return () => window.clearTimeout(timer);
    }, [searchInput]);

    const queryParams = {
        q: debouncedQuery,
        status,
        doctor_id: selectedDoctorId,
        date_from: dateFrom,
        date_to: dateTo,
        page,
        per_page: perPage,
    };

    const appointmentsQuery = useQuery({
        queryKey: ['admin', 'appointments', queryParams],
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

    const hasActiveFilters = Boolean(searchInput.trim() || status || selectedDoctorId || dateFrom || dateTo);

    const clearFilters = () => {
        setSearchInput('');
        setDebouncedQuery('');
        setStatus('');
        setSelectedDoctorId('');
        setDateFrom('');
        setDateTo('');
        setPage(1);
    };

    const rows = appointmentsQuery.data?.data ?? [];
    const meta = appointmentsQuery.data?.meta;

    return (
        <>
            <Head title="Appointments — Admin — Clinic Booking" />
            <AdminLayout
                title="Appointments"
                description="Search, filter, and manage clinic appointments."
                clinicTz={clinicTz}
            >
                <div className="space-y-4">
                    <Card className="p-4 sm:p-5">
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                            <SearchInput
                                label="Search"
                                value={searchInput}
                                onChange={setSearchInput}
                                placeholder="Doctor or patient name"
                                className="sm:col-span-2"
                            />

                            <div>
                                <label htmlFor={statusId} className="block text-xs font-medium text-slate-700">
                                    Status
                                </label>
                                <select
                                    id={statusId}
                                    value={status}
                                    onChange={(event) => {
                                        setStatus(event.target.value);
                                        setPage(1);
                                    }}
                                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:ring-2 focus:ring-sky-200 focus:outline-none sm:min-h-10"
                                >
                                    <option value="">All statuses</option>
                                    <option value="booked">Booked</option>
                                    <option value="cancelled">Cancelled</option>
                                </select>
                            </div>

                            <div>
                                <label htmlFor={doctorId} className="block text-xs font-medium text-slate-700">
                                    Doctor
                                </label>
                                <select
                                    id={doctorId}
                                    value={selectedDoctorId}
                                    onChange={(event) => {
                                        setSelectedDoctorId(event.target.value);
                                        setPage(1);
                                    }}
                                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:ring-2 focus:ring-sky-200 focus:outline-none sm:min-h-10"
                                >
                                    <option value="">All doctors</option>
                                    {doctors.map((doctor) => (
                                        <option key={doctor.id} value={String(doctor.id)}>
                                            {doctor.name}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label htmlFor={dateFromId} className="block text-xs font-medium text-slate-700">
                                    From date
                                </label>
                                <input
                                    id={dateFromId}
                                    type="date"
                                    value={dateFrom}
                                    onChange={(event) => {
                                        setDateFrom(event.target.value);
                                        setPage(1);
                                    }}
                                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:ring-2 focus:ring-sky-200 focus:outline-none sm:min-h-10"
                                />
                            </div>

                            <div>
                                <label htmlFor={dateToId} className="block text-xs font-medium text-slate-700">
                                    To date
                                </label>
                                <input
                                    id={dateToId}
                                    type="date"
                                    value={dateTo}
                                    onChange={(event) => {
                                        setDateTo(event.target.value);
                                        setPage(1);
                                    }}
                                    className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:ring-2 focus:ring-sky-200 focus:outline-none sm:min-h-10"
                                />
                            </div>
                        </div>

                        {hasActiveFilters && (
                            <div className="mt-3 flex justify-end">
                                <Button variant="ghost" size="sm" onClick={clearFilters}>
                                    Clear filters
                                </Button>
                            </div>
                        )}
                    </Card>

                    {appointmentsQuery.isPending ? (
                        <Card className="p-6" aria-busy="true">
                            <div role="status" className="space-y-3">
                                <p className="text-sm font-medium text-slate-600">Loading appointments…</p>
                                <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
                                <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
                                <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
                            </div>
                        </Card>
                    ) : appointmentsQuery.isError ? (
                        <ErrorState
                            title="Could not load appointments"
                            message={
                                appointmentsQuery.error instanceof ApiError
                                    ? appointmentsQuery.error.message
                                    : 'Unable to load appointments right now.'
                            }
                            onRetry={() => void appointmentsQuery.refetch()}
                        />
                    ) : rows.length === 0 ? (
                        <EmptyState
                            title="No appointments found"
                            description={
                                hasActiveFilters
                                    ? 'No appointments match the current search or filters.'
                                    : 'There are no appointments recorded yet.'
                            }
                            action={
                                hasActiveFilters ? (
                                    <Button variant="secondary" size="sm" onClick={clearFilters}>
                                        Clear filters
                                    </Button>
                                ) : undefined
                            }
                        />
                    ) : (
                        <Card className="overflow-hidden">
                            <Table>
                                <TableHead>
                                    <tr>
                                        <Th>Date &amp; time</Th>
                                        <Th>Patient</Th>
                                        <Th>Doctor</Th>
                                        <Th>Status</Th>
                                    </tr>
                                </TableHead>
                                <TableBody>
                                    {rows.map((row) => (
                                        <TableRow key={row.id}>
                                            <Td className="whitespace-nowrap tabular-nums">
                                                <div className="font-medium text-slate-900">{row.appointment_date}</div>
                                                <div className="text-xs text-slate-500">
                                                    {row.start_time} – {row.end_time}
                                                </div>
                                            </Td>
                                            <Td className="font-medium text-slate-900">{row.patient_name}</Td>
                                            <Td>{row.doctor_name}</Td>
                                            <Td>
                                                <div className="flex flex-col items-start gap-1">
                                                    <Badge variant={row.status === 'booked' ? 'sky' : 'red'}>
                                                        {row.status === 'booked' ? 'Booked' : 'Cancelled'}
                                                    </Badge>
                                                    {row.cancellation_reason && (
                                                        <span className="text-xs text-slate-500">
                                                            {row.cancellation_reason}
                                                        </span>
                                                    )}
                                                </div>
                                            </Td>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            {meta && (
                                <Pagination
                                    meta={meta}
                                    onPageChange={setPage}
                                    onPerPageChange={(nextPerPage) => {
                                        setPerPage(nextPerPage);
                                        setPage(1);
                                    }}
                                />
                            )}
                        </Card>
                    )}
                </div>
            </AdminLayout>
        </>
    );
}
