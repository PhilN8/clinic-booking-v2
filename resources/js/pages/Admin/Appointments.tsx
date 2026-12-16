import { Head } from '@inertiajs/react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useEffect, useId, useState } from 'react';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Field } from '@/components/ui/Field';
import { Input, Select } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { Table, TableBody, TableHead, TableRow, Td, Th } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import AdminLayout from '@/layouts/AdminLayout';
import { ApiError, api } from '@/lib/api';
import {
    type AdminAppointmentRow,
    type Appointment,
    type Doctor,
    type PaginatedResponse,
    type Patient,
    type Slot,
} from '@/types/clinic';

interface AdminAppointmentsProps {
    todayDate: string;
    maxBookingDate: string;
    maxBookingDays: number;
    clinicTz: string;
    doctors?: Doctor[];
    patients?: Patient[];
}

interface AvailabilityResponse {
    doctor_id: number;
    date: string;
    slots: Slot[];
}

function SlotSelectField({
    doctorId,
    date,
    selectedTime,
    onSelectTime,
}: {
    doctorId: number;
    date: string;
    selectedTime: string;
    onSelectTime: (time: string) => void;
}) {
    const slotId = useId();
    const enabled = doctorId > 0 && Boolean(date);

    const availabilityQuery = useQuery({
        queryKey: ['doctor-availability', doctorId, date],
        enabled,
        queryFn: ({ signal }) =>
            api<AvailabilityResponse>(`/doctors/${doctorId}/availability?date=${encodeURIComponent(date)}`, {
                signal,
            }),
    });

    if (!enabled) {
        return <p className="text-xs text-slate-500">Select a doctor and date to load open slots.</p>;
    }

    if (availabilityQuery.isPending) {
        return (
            <p role="status" className="text-xs text-slate-600">
                Loading open slots…
            </p>
        );
    }

    if (availabilityQuery.isError) {
        return (
            <ErrorState
                title="Could not load slots"
                message={
                    availabilityQuery.error instanceof ApiError
                        ? availabilityQuery.error.message
                        : 'Unable to load availability.'
                }
                onRetry={() => void availabilityQuery.refetch()}
            />
        );
    }

    const slots = availabilityQuery.data?.slots ?? [];
    if (slots.length === 0) {
        return <p className="text-xs text-slate-600">No open slots on {date}.</p>;
    }

    return (
        <Field label="Time slot" htmlFor={slotId}>
            <Select id={slotId} value={selectedTime} onChange={(event) => onSelectTime(event.target.value)} required>
                <option value="">Select a slot</option>
                {slots.map((slot) => (
                    <option key={slot.start} value={slot.start}>
                        {slot.start} – {slot.end}
                    </option>
                ))}
            </Select>
        </Field>
    );
}

function BookAppointmentDialog({
    open,
    onClose,
    doctors,
    patients,
    todayDate,
    maxBookingDate,
}: {
    open: boolean;
    onClose: () => void;
    doctors: Doctor[];
    patients: Patient[];
    todayDate: string;
    maxBookingDate: string;
}) {
    const queryClient = useQueryClient();
    const toast = useToast();
    const doctorFieldId = useId();
    const patientFieldId = useId();
    const dateFieldId = useId();

    const [doctorId, setDoctorId] = useState(() => (doctors[0]?.id ? String(doctors[0].id) : ''));
    const [patientId, setPatientId] = useState(() => (patients[0]?.id ? String(patients[0].id) : ''));
    const [appointmentDate, setAppointmentDate] = useState(todayDate);
    const [startTime, setStartTime] = useState('');
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
        if (open) {
            setDoctorId(doctors[0]?.id ? String(doctors[0].id) : '');
            setPatientId(patients[0]?.id ? String(patients[0].id) : '');
            setAppointmentDate(todayDate);
            setStartTime('');
            setFormError(null);
        }
    }, [open, doctors, patients, todayDate]);

    const bookMutation = useMutation({
        mutationFn: (payload: {
            doctor_id: number;
            patient_id: number;
            appointment_date: string;
            start_time: string;
        }) => api<Appointment>('/admin/data/appointments', { method: 'POST', body: payload }),
        onSuccess: (created) => {
            toast.success(`Appointment booked for ${created.appointment_date} at ${created.start_time}.`);
            void queryClient.invalidateQueries({ queryKey: ['admin', 'appointments'] });
            void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
            void queryClient.invalidateQueries({ queryKey: ['doctor-availability'] });
            onClose();
        },
        onError: (error) => {
            const message = error instanceof ApiError ? error.message : 'Could not book appointment.';
            setFormError(message);
            toast.error(message);
        },
    });

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (bookMutation.isPending) return;
        setFormError(null);

        const parsedDoctor = Number(doctorId);
        const parsedPatient = Number(patientId);
        if (!parsedDoctor || !parsedPatient || !appointmentDate || !startTime) {
            setFormError('Choose a doctor, patient, date, and open slot.');
            return;
        }

        bookMutation.mutate({
            doctor_id: parsedDoctor,
            patient_id: parsedPatient,
            appointment_date: appointmentDate,
            start_time: startTime,
        });
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            title="Book appointment"
            description="Schedule an appointment within the 30-day admin booking window."
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                {formError && (
                    <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                    >
                        {formError}
                    </div>
                )}

                <Field label="Doctor" htmlFor={doctorFieldId}>
                    <Select
                        id={doctorFieldId}
                        value={doctorId}
                        onChange={(event) => {
                            setDoctorId(event.target.value);
                            setStartTime('');
                        }}
                        required
                    >
                        <option value="">Select a doctor</option>
                        {doctors.map((doctor) => (
                            <option key={doctor.id} value={String(doctor.id)}>
                                {doctor.name}
                            </option>
                        ))}
                    </Select>
                </Field>

                <Field label="Patient" htmlFor={patientFieldId}>
                    <Select
                        id={patientFieldId}
                        value={patientId}
                        onChange={(event) => setPatientId(event.target.value)}
                        required
                    >
                        <option value="">Select a patient</option>
                        {patients.map((patient) => (
                            <option key={patient.id} value={String(patient.id)}>
                                {patient.name}
                            </option>
                        ))}
                    </Select>
                </Field>

                <Field label="Date" htmlFor={dateFieldId}>
                    <Input
                        id={dateFieldId}
                        type="date"
                        min={todayDate}
                        max={maxBookingDate}
                        value={appointmentDate}
                        onChange={(event) => {
                            setAppointmentDate(event.target.value);
                            setStartTime('');
                        }}
                        required
                    />
                </Field>

                <SlotSelectField
                    doctorId={Number(doctorId) || 0}
                    date={appointmentDate}
                    selectedTime={startTime}
                    onSelectTime={setStartTime}
                />

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <Button variant="secondary" onClick={onClose} disabled={bookMutation.isPending}>
                        Cancel
                    </Button>
                    <Button type="submit" variant="primary" disabled={bookMutation.isPending || !startTime}>
                        {bookMutation.isPending ? 'Booking…' : 'Confirm booking'}
                    </Button>
                </div>
            </form>
        </Dialog>
    );
}

function RescheduleAppointmentDialog({
    appointment,
    onClose,
    todayDate,
    maxBookingDate,
}: {
    appointment: AdminAppointmentRow | null;
    onClose: () => void;
    todayDate: string;
    maxBookingDate: string;
}) {
    const queryClient = useQueryClient();
    const toast = useToast();
    const dateFieldId = useId();

    const [newDate, setNewDate] = useState(appointment?.appointment_date ?? todayDate);
    const [newStartTime, setNewStartTime] = useState('');
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
        if (appointment) {
            setNewDate(appointment.appointment_date >= todayDate ? appointment.appointment_date : todayDate);
            setNewStartTime('');
            setFormError(null);
        }
    }, [appointment, todayDate]);

    const rescheduleMutation = useMutation({
        mutationFn: (payload: { id: number; new_appointment_date: string; new_start_time: string }) =>
            api<Appointment>(`/admin/data/appointments/${payload.id}/reschedule`, {
                method: 'PATCH',
                body: {
                    new_appointment_date: payload.new_appointment_date,
                    new_start_time: payload.new_start_time,
                },
            }),
        onSuccess: (updated) => {
            toast.success(`Appointment rescheduled to ${updated.appointment_date} at ${updated.start_time}.`);
            void queryClient.invalidateQueries({ queryKey: ['admin', 'appointments'] });
            void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
            void queryClient.invalidateQueries({ queryKey: ['doctor-availability'] });
            onClose();
        },
        onError: (error) => {
            const message = error instanceof ApiError ? error.message : 'Could not reschedule appointment.';
            setFormError(message);
            toast.error(message);
        },
    });

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!appointment || rescheduleMutation.isPending) return;
        setFormError(null);

        if (!newDate || !newStartTime) {
            setFormError('Select a new date and open slot.');
            return;
        }

        rescheduleMutation.mutate({
            id: appointment.id,
            new_appointment_date: newDate,
            new_start_time: newStartTime,
        });
    };

    return (
        <Dialog
            open={appointment !== null}
            onClose={onClose}
            title="Reschedule appointment"
            description={
                appointment
                    ? `${appointment.patient_name} with ${appointment.doctor_name} (currently ${appointment.appointment_date} at ${appointment.start_time})`
                    : undefined
            }
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                {formError && (
                    <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                    >
                        {formError}
                    </div>
                )}

                <Field label="New date" htmlFor={dateFieldId}>
                    <Input
                        id={dateFieldId}
                        type="date"
                        min={todayDate}
                        max={maxBookingDate}
                        value={newDate}
                        onChange={(event) => {
                            setNewDate(event.target.value);
                            setNewStartTime('');
                        }}
                        required
                    />
                </Field>

                {appointment && (
                    <SlotSelectField
                        doctorId={appointment.doctor_id}
                        date={newDate}
                        selectedTime={newStartTime}
                        onSelectTime={setNewStartTime}
                    />
                )}

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <Button variant="secondary" onClick={onClose} disabled={rescheduleMutation.isPending}>
                        Cancel
                    </Button>
                    <Button type="submit" variant="primary" disabled={rescheduleMutation.isPending || !newStartTime}>
                        {rescheduleMutation.isPending ? 'Rescheduling…' : 'Confirm reschedule'}
                    </Button>
                </div>
            </form>
        </Dialog>
    );
}

function CancelAppointmentDialog({
    appointment,
    onClose,
}: {
    appointment: AdminAppointmentRow | null;
    onClose: () => void;
}) {
    const queryClient = useQueryClient();
    const toast = useToast();
    const reasonFieldId = useId();
    const [reason, setReason] = useState('');
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
        if (appointment) {
            setReason('');
            setFormError(null);
        }
    }, [appointment]);

    const cancelMutation = useMutation({
        mutationFn: (payload: { id: number; reason?: string }) =>
            api<Appointment>(`/admin/data/appointments/${payload.id}/cancel`, {
                method: 'PATCH',
                body: payload.reason ? { reason: payload.reason } : {},
            }),
        onSuccess: () => {
            toast.success('Appointment cancelled.');
            void queryClient.invalidateQueries({ queryKey: ['admin', 'appointments'] });
            void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
            void queryClient.invalidateQueries({ queryKey: ['doctor-availability'] });
            onClose();
        },
        onError: (error) => {
            const message = error instanceof ApiError ? error.message : 'Could not cancel appointment.';
            setFormError(message);
            toast.error(message);
        },
    });

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!appointment || cancelMutation.isPending) return;
        setFormError(null);
        const trimmed = reason.trim();
        cancelMutation.mutate({
            id: appointment.id,
            reason: trimmed || undefined,
        });
    };

    return (
        <Dialog
            open={appointment !== null}
            onClose={onClose}
            title="Cancel appointment"
            description={
                appointment
                    ? `${appointment.patient_name} with ${appointment.doctor_name} on ${appointment.appointment_date} at ${appointment.start_time}`
                    : undefined
            }
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                {formError && (
                    <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                    >
                        {formError}
                    </div>
                )}

                <Field label="Reason (optional)" htmlFor={reasonFieldId}>
                    <Input
                        id={reasonFieldId}
                        type="text"
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        placeholder="e.g. Patient requested cancellation"
                    />
                </Field>

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <Button variant="secondary" onClick={onClose} disabled={cancelMutation.isPending}>
                        Keep appointment
                    </Button>
                    <Button type="submit" variant="danger" disabled={cancelMutation.isPending}>
                        {cancelMutation.isPending ? 'Cancelling…' : 'Cancel appointment'}
                    </Button>
                </div>
            </form>
        </Dialog>
    );
}

export default function AdminAppointments({
    todayDate,
    maxBookingDate,
    clinicTz,
    doctors = [],
    patients = [],
}: AdminAppointmentsProps) {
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

    const [bookOpen, setBookOpen] = useState(false);
    const [rescheduling, setRescheduling] = useState<AdminAppointmentRow | null>(null);
    const [cancelling, setCancelling] = useState<AdminAppointmentRow | null>(null);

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
                actions={
                    <Button variant="primary" onClick={() => setBookOpen(true)}>
                        Book appointment
                    </Button>
                }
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
                                        <Th className="text-right">Actions</Th>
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
                                            <Td className="text-right whitespace-nowrap">
                                                {row.status === 'booked' ? (
                                                    <div className="inline-flex items-center gap-2">
                                                        <Button
                                                            variant="secondary"
                                                            size="sm"
                                                            onClick={() => setRescheduling(row)}
                                                        >
                                                            Reschedule
                                                        </Button>
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => setCancelling(row)}
                                                        >
                                                            Cancel
                                                        </Button>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-slate-400">—</span>
                                                )}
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

                <BookAppointmentDialog
                    open={bookOpen}
                    onClose={() => setBookOpen(false)}
                    doctors={doctors}
                    patients={patients}
                    todayDate={todayDate}
                    maxBookingDate={maxBookingDate}
                />

                <RescheduleAppointmentDialog
                    appointment={rescheduling}
                    onClose={() => setRescheduling(null)}
                    todayDate={todayDate}
                    maxBookingDate={maxBookingDate}
                />

                <CancelAppointmentDialog appointment={cancelling} onClose={() => setCancelling(null)} />
            </AdminLayout>
        </>
    );
}
