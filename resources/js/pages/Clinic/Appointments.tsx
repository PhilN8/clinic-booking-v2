import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';

import { Badge } from '@/components/ui/Badge';
import { Button, buttonClassName } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import ClinicLayout from '@/layouts/ClinicLayout';
import { type Appointment, type Doctor, type Patient } from '@/types/clinic';

interface AppointmentsProps {
    patient: Patient;
    doctors: Doctor[];
    appointments: Appointment[];
    includeCancelled: boolean;
    todayDate: string;
    clinicTz: string;
}

export default function AppointmentsPage({
    patient,
    doctors,
    appointments,
    includeCancelled,
    todayDate,
    clinicTz,
}: AppointmentsProps) {
    const [reschedulingId, setReschedulingId] = useState<number | null>(null);
    const [newDate, setNewDate] = useState<string>(todayDate);
    const [newTime, setNewTime] = useState<string>('09:00');
    const [cancellingId, setCancellingId] = useState<number | null>(null);
    const [cancelReason, setCancelReason] = useState<string>('');

    const doctorById = new Map(doctors.map((d) => [d.id, d]));

    const toggleCancelled = () => {
        router.get(`/patients/${patient.id}/appointments`, includeCancelled ? {} : { include_cancelled: 'true' });
    };

    const submitCancel = (id: number) => {
        router.patch(
            `/appointments/${id}/cancel`,
            { reason: cancelReason },
            {
                onSuccess: () => {
                    setCancellingId(null);
                    setCancelReason('');
                },
            },
        );
    };

    const submitReschedule = (id: number) => {
        router.patch(
            `/appointments/${id}/reschedule`,
            {
                new_appointment_date: newDate,
                new_start_time: newTime,
            },
            {
                onSuccess: () => {
                    setReschedulingId(null);
                },
            },
        );
    };

    return (
        <>
            <Head title={`${patient.name} — Appointments`} />
            <ClinicLayout clinicTz={clinicTz}>
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                            Appointments for {patient.name}
                        </h1>
                        <p className="mt-1 text-sm text-slate-600">Upcoming bookings sorted chronologically.</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="secondary" onClick={toggleCancelled}>
                            {includeCancelled ? 'Hide cancelled' : 'Show cancelled'}
                        </Button>
                        <Link href="/" className={buttonClassName('primary')}>
                            Book new slot
                        </Link>
                    </div>
                </div>

                {appointments.length === 0 ? (
                    <EmptyState
                        title="No appointments found"
                        description={
                            <>
                                <Link
                                    href="/"
                                    className="rounded-sm font-medium text-sky-700 hover:underline focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                                >
                                    Browse doctors
                                </Link>{' '}
                                to book a 30-minute slot.
                            </>
                        }
                    />
                ) : (
                    <div className="space-y-4">
                        {appointments.map((appt) => {
                            const doc = doctorById.get(appt.doctor_id);
                            const isBooked = appt.status === 'booked';
                            return (
                                <Card key={appt.id} className="p-5">
                                    <div className="flex flex-wrap items-start justify-between gap-4">
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2.5">
                                                <span className="text-base font-semibold text-slate-900 tabular-nums">
                                                    {appt.appointment_date} · {appt.start_time} – {appt.end_time}
                                                </span>
                                                {/* Cancelled badge avoids red so red stays reserved for errors/urgency. */}
                                                <Badge variant={isBooked ? 'sky' : 'neutral'} className="capitalize">
                                                    {appt.status}
                                                </Badge>
                                            </div>
                                            <p className="mt-1 text-sm text-slate-600">
                                                {doc ? doc.name : `Doctor #${appt.doctor_id}`}
                                                {appt.rescheduled_from_id
                                                    ? ` · Rescheduled from #${appt.rescheduled_from_id}`
                                                    : ''}
                                            </p>
                                            {appt.cancellation_reason && (
                                                <p className="mt-1 text-xs text-slate-500">
                                                    Reason: {appt.cancellation_reason}
                                                </p>
                                            )}
                                        </div>

                                        {isBooked && (
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    onClick={() => {
                                                        setCancellingId(null);
                                                        setReschedulingId(reschedulingId === appt.id ? null : appt.id);
                                                        setNewDate(appt.appointment_date);
                                                        setNewTime(appt.start_time);
                                                    }}
                                                >
                                                    Reschedule
                                                </Button>
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    className="border-red-200 text-red-700 hover:bg-red-50 focus-visible:ring-red-200"
                                                    onClick={() => {
                                                        setReschedulingId(null);
                                                        setCancellingId(cancellingId === appt.id ? null : appt.id);
                                                    }}
                                                >
                                                    Cancel
                                                </Button>
                                            </div>
                                        )}
                                    </div>

                                    {cancellingId === appt.id && (
                                        <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-200 pt-4">
                                            <div className="min-w-0 grow">
                                                <Field
                                                    label="Cancellation reason (optional)"
                                                    htmlFor={`cancel-reason-${appt.id}`}
                                                >
                                                    <Input
                                                        id={`cancel-reason-${appt.id}`}
                                                        type="text"
                                                        value={cancelReason}
                                                        onChange={(event) => setCancelReason(event.target.value)}
                                                        placeholder="e.g. Schedule conflict"
                                                    />
                                                </Field>
                                            </div>
                                            <Button variant="danger" onClick={() => submitCancel(appt.id)}>
                                                Confirm cancel
                                            </Button>
                                        </div>
                                    )}

                                    {reschedulingId === appt.id && (
                                        <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-200 pt-4">
                                            <div className="w-40">
                                                <Field label="New date" htmlFor={`reschedule-date-${appt.id}`}>
                                                    <Input
                                                        id={`reschedule-date-${appt.id}`}
                                                        type="date"
                                                        value={newDate}
                                                        min={todayDate}
                                                        onChange={(event) => setNewDate(event.target.value)}
                                                        className="tabular-nums"
                                                    />
                                                </Field>
                                            </div>
                                            <div className="w-56">
                                                <Field
                                                    label="New start time (24h, 30-min grid)"
                                                    htmlFor={`reschedule-time-${appt.id}`}
                                                >
                                                    <Input
                                                        id={`reschedule-time-${appt.id}`}
                                                        type="text"
                                                        value={newTime}
                                                        onChange={(event) => setNewTime(event.target.value)}
                                                        placeholder="10:00"
                                                        className="tabular-nums"
                                                    />
                                                </Field>
                                            </div>
                                            <Button variant="primary" onClick={() => submitReschedule(appt.id)}>
                                                Confirm reschedule
                                            </Button>
                                        </div>
                                    )}
                                </Card>
                            );
                        })}
                    </div>
                )}
            </ClinicLayout>
        </>
    );
}
