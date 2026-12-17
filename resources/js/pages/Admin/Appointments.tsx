import { Head } from '@inertiajs/react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useEffect, useId, useState } from 'react';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState, FormError } from '@/components/ui/ErrorState';
import { Field } from '@/components/ui/Field';
import { Input, Select } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TableBody, TableHead, TableRow, Td, Th } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import AdminLayout from '@/layouts/AdminLayout';
import { ApiError, api } from '@/lib/api';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { AdminAppointmentsFilters } from '@/pages/Admin/AdminAppointmentsFilters';
import {
    type AdminAppointmentRow,
    type Appointment,
    type Doctor,
    type PaginatedResponse,
    type PaginationMeta,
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

function initialRescheduleDate(appointment: AdminAppointmentRow | null, todayDate: string): string {
    const base = appointment?.appointment_date ?? todayDate;
    return base >= todayDate ? base : todayDate;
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
                {formError && <FormError>{formError}</FormError>}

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

    const [newDate, setNewDate] = useState(() => initialRescheduleDate(appointment, todayDate));
    const [newStartTime, setNewStartTime] = useState('');
    const [formError, setFormError] = useState<string | null>(null);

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
                {formError && <FormError>{formError}</FormError>}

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
                {formError && <FormError>{formError}</FormError>}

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

const appointmentTableColumns: { key: string; label: string; className?: string }[] = [
    { key: 'date', label: 'Date & time' },
    { key: 'patient', label: 'Patient' },
    { key: 'doctor', label: 'Doctor' },
    { key: 'status', label: 'Status' },
    { key: 'actions', label: 'Actions', className: 'text-right' },
];

function AppointmentsSkeleton() {
    return (
        <Card className="p-6" aria-busy="true">
            <div role="status" className="space-y-3">
                <p className="text-sm font-medium text-slate-600">Loading appointments…</p>
                {Array.from({ length: 3 }, (_, index) => (
                    <div key={index} className="h-10 animate-pulse rounded-lg bg-slate-100" />
                ))}
            </div>
        </Card>
    );
}

function AppointmentsError({ message, onRetry }: { message: string; onRetry: () => void }) {
    return <ErrorState title="Could not load appointments" message={message} onRetry={onRetry} />;
}

function AppointmentsEmpty({
    hasActiveFilters,
    onClearFilters,
}: {
    hasActiveFilters: boolean;
    onClearFilters: () => void;
}) {
    return (
        <EmptyState
            title="No appointments found"
            description={
                hasActiveFilters
                    ? 'No appointments match the current search or filters.'
                    : 'There are no appointments recorded yet.'
            }
            action={
                hasActiveFilters ? (
                    <Button variant="secondary" size="sm" onClick={onClearFilters}>
                        Clear filters
                    </Button>
                ) : undefined
            }
        />
    );
}

function AppointmentsTable({
    rows,
    meta,
    onReschedule,
    onCancel,
    onPageChange,
    onPerPageChange,
}: {
    rows: AdminAppointmentRow[];
    meta?: PaginationMeta;
    onReschedule: (row: AdminAppointmentRow) => void;
    onCancel: (row: AdminAppointmentRow) => void;
    onPageChange: (page: number) => void;
    onPerPageChange: (perPage: number) => void;
}) {
    return (
        <Card className="overflow-hidden">
            <Table>
                <TableHead>
                    <tr>
                        {appointmentTableColumns.map((column) => (
                            <Th key={column.key} className={column.className}>
                                {column.label}
                            </Th>
                        ))}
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
                                        <span className="text-xs text-slate-500">{row.cancellation_reason}</span>
                                    )}
                                </div>
                            </Td>
                            <Td className="text-right whitespace-nowrap">
                                {row.status === 'booked' ? (
                                    <div className="inline-flex items-center gap-2">
                                        <Button variant="secondary" size="sm" onClick={() => onReschedule(row)}>
                                            Reschedule
                                        </Button>
                                        <Button variant="ghost" size="sm" onClick={() => onCancel(row)}>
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
            {meta && <Pagination meta={meta} onPageChange={onPageChange} onPerPageChange={onPerPageChange} />}
        </Card>
    );
}

interface AppointmentsDataViewProps {
    isPending: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => void;
    rows: AdminAppointmentRow[];
    meta?: PaginationMeta;
    hasActiveFilters: boolean;
    onClearFilters: () => void;
    onReschedule: (row: AdminAppointmentRow) => void;
    onCancel: (row: AdminAppointmentRow) => void;
    onPageChange: (page: number) => void;
    onPerPageChange: (perPage: number) => void;
}

function AppointmentsDataView({
    isPending,
    isError,
    error,
    refetch,
    rows,
    meta,
    hasActiveFilters,
    onClearFilters,
    onReschedule,
    onCancel,
    onPageChange,
    onPerPageChange,
}: AppointmentsDataViewProps) {
    if (isPending) {
        return <AppointmentsSkeleton />;
    }
    if (isError) {
        return (
            <AppointmentsError
                message={error instanceof ApiError ? error.message : 'Unable to load appointments right now.'}
                onRetry={refetch}
            />
        );
    }
    if (rows.length === 0) {
        return <AppointmentsEmpty hasActiveFilters={hasActiveFilters} onClearFilters={onClearFilters} />;
    }
    return (
        <AppointmentsTable
            rows={rows}
            meta={meta}
            onReschedule={onReschedule}
            onCancel={onCancel}
            onPageChange={onPageChange}
            onPerPageChange={onPerPageChange}
        />
    );
}

export default function AdminAppointments({
    todayDate,
    maxBookingDate,
    clinicTz,
    doctors = [],
    patients = [],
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
                    <AdminAppointmentsFilters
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
