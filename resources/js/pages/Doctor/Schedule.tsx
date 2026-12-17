import { Head, router } from '@inertiajs/react';
import { type SubmitEvent, useState } from 'react';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Field } from '@/components/ui/Field';
import { Input, Select } from '@/components/ui/Input';
import ClinicLayout from '@/layouts/ClinicLayout';
import { type Appointment, type Doctor, type Patient } from '@/types/clinic';

interface ScheduleProps {
    doctor: Doctor;
    appointments: Appointment[];
    upcoming: Appointment[];
    past: Appointment[];
    patients: Patient[];
    todayDate: string;
    maxBookingDate: string;
    clinicTz: string;
}

export default function SchedulePage({
    doctor,
    appointments,
    upcoming,
    past,
    patients,
    todayDate,
    maxBookingDate,
    clinicTz,
}: ScheduleProps) {
    const [startWorkingHour, setStartWorkingHour] = useState<string>(doctor.start_working_hour);
    const [endWorkingHour, setEndWorkingHour] = useState<string>(doctor.end_working_hour);
    const [patientId, setPatientId] = useState<string>(patients[0] ? String(patients[0].id) : '');
    const [appointmentDate, setAppointmentDate] = useState<string>(todayDate);
    const [startTime, setStartTime] = useState<string>('09:00');
    const [reschedulingId, setReschedulingId] = useState<number | null>(null);
    const [newDate, setNewDate] = useState<string>(todayDate);
    const [newTime, setNewTime] = useState<string>('09:00');
    const [cancellingId, setCancellingId] = useState<number | null>(null);
    const [cancelReason, setCancelReason] = useState<string>('');

    const patientById = new Map(patients.map((p) => [p.id, p]));

    const submitWorkingHours = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        router.patch('/doctor/working-hours', {
            start_working_hour: startWorkingHour,
            end_working_hour: endWorkingHour,
        });
    };

    const submitFollowUp = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!patientId) return;
        router.post('/doctor/appointments', {
            patient_id: Number(patientId),
            appointment_date: appointmentDate,
            start_time: startTime,
        });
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
                onSuccess: () => setReschedulingId(null),
            },
        );
    };

    const renderAppointment = (appt: Appointment, canManage: boolean) => {
        const patient = patientById.get(appt.patient_id);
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
                            {patient ? patient.name : `Patient #${appt.patient_id}`}
                            {appt.rescheduled_from_id ? ` · Rescheduled from #${appt.rescheduled_from_id}` : ''}
                        </p>
                        {patient?.email && <p className="text-xs text-slate-500">{patient.email}</p>}
                        {patient?.phone && <p className="text-xs text-slate-500">{patient.phone}</p>}
                        {appt.cancellation_reason && (
                            <p className="mt-1 text-xs text-slate-500">Reason: {appt.cancellation_reason}</p>
                        )}
                    </div>

                    {canManage && isBooked && (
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
                                    setCancelReason('');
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
                            <Field label="Cancellation reason (optional)" htmlFor={`cancel-reason-${appt.id}`}>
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
                                    max={maxBookingDate}
                                    onChange={(event) => setNewDate(event.target.value)}
                                    className="tabular-nums"
                                />
                            </Field>
                        </div>
                        <div className="w-56">
                            <Field label="New start time (24h, 30-min grid)" htmlFor={`reschedule-time-${appt.id}`}>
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
    };

    return (
        <>
            <Head title="My Schedule — Clinic Booking" />
            <ClinicLayout clinicTz={clinicTz}>
                <div className="mb-6">
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My schedule</h1>
                    <p className="mt-1 text-sm text-slate-600">
                        {doctor.name} · {appointments.length} appointment(s) on record.
                    </p>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card className="p-5">
                        <h2 className="text-base font-semibold text-slate-900">Working hours</h2>
                        <p className="mt-1 text-sm text-slate-600">Times use 24h HH:MM on a 30-minute grid.</p>
                        <form onSubmit={submitWorkingHours} className="mt-4 flex flex-wrap items-end gap-3">
                            <div className="w-28">
                                <Field label="Start" htmlFor="working-hours-start">
                                    <Input
                                        id="working-hours-start"
                                        type="text"
                                        value={startWorkingHour}
                                        onChange={(event) => setStartWorkingHour(event.target.value)}
                                        placeholder="09:00"
                                        className="tabular-nums"
                                    />
                                </Field>
                            </div>
                            <div className="w-28">
                                <Field label="End" htmlFor="working-hours-end">
                                    <Input
                                        id="working-hours-end"
                                        type="text"
                                        value={endWorkingHour}
                                        onChange={(event) => setEndWorkingHour(event.target.value)}
                                        placeholder="17:00"
                                        className="tabular-nums"
                                    />
                                </Field>
                            </div>
                            <Button type="submit" variant="primary">
                                Save hours
                            </Button>
                        </form>
                    </Card>

                    <Card className="p-5">
                        <h2 className="text-base font-semibold text-slate-900">Book a follow-up</h2>
                        <p className="mt-1 text-sm text-slate-600">Book a 30-minute slot for an existing patient.</p>
                        <form onSubmit={submitFollowUp} className="mt-4 flex flex-wrap items-end gap-3">
                            <div className="w-full sm:w-40">
                                <Field label="Patient" htmlFor="follow-up-patient">
                                    <Select
                                        id="follow-up-patient"
                                        value={patientId}
                                        onChange={(event) => setPatientId(event.target.value)}
                                    >
                                        {patients.length === 0 && <option value="">No patients</option>}
                                        {patients.map((patient) => (
                                            <option key={patient.id} value={patient.id}>
                                                {patient.name}
                                            </option>
                                        ))}
                                    </Select>
                                </Field>
                            </div>
                            <div className="w-40">
                                <Field label="Date" htmlFor="follow-up-date">
                                    <Input
                                        id="follow-up-date"
                                        type="date"
                                        value={appointmentDate}
                                        min={todayDate}
                                        max={maxBookingDate}
                                        onChange={(event) => setAppointmentDate(event.target.value)}
                                        className="tabular-nums"
                                    />
                                </Field>
                            </div>
                            <div className="w-36">
                                <Field label="Start time (24h)" htmlFor="follow-up-time">
                                    <Input
                                        id="follow-up-time"
                                        type="text"
                                        value={startTime}
                                        onChange={(event) => setStartTime(event.target.value)}
                                        placeholder="09:00"
                                        className="tabular-nums"
                                    />
                                </Field>
                            </div>
                            <Button type="submit" variant="primary" disabled={!patientId}>
                                Book slot
                            </Button>
                        </form>
                    </Card>
                </div>

                <section className="mt-8">
                    <h2 className="mb-3 text-base font-semibold text-slate-900">Upcoming</h2>
                    {upcoming.length === 0 ? (
                        <EmptyState title="No upcoming appointments" />
                    ) : (
                        <div className="space-y-4">{upcoming.map((appt) => renderAppointment(appt, true))}</div>
                    )}
                </section>

                <section className="mt-8">
                    <h2 className="mb-3 text-base font-semibold text-slate-900">Past</h2>
                    {past.length === 0 ? (
                        <EmptyState title="No past appointments" />
                    ) : (
                        <div className="space-y-4">{past.map((appt) => renderAppointment(appt, false))}</div>
                    )}
                </section>
            </ClinicLayout>
        </>
    );
}
