import { Head, router } from '@inertiajs/react';
import { type SubmitEvent, useState } from 'react';

import ClinicLayout from '../../layouts/ClinicLayout';
import { type Appointment, type Doctor, type Patient } from '../../types/clinic';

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

    const submitWorkingHours = (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        router.patch('/doctor/working-hours', {
            start_working_hour: startWorkingHour,
            end_working_hour: endWorkingHour,
        });
    };

    const submitFollowUp = (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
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
            <div key={appt.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2.5">
                            <span className="text-base font-semibold text-slate-900">
                                {appt.appointment_date} · {appt.start_time} – {appt.end_time}
                            </span>
                            {/* Cancelled badge avoids red so red stays reserved for errors/urgency. */}
                            <span
                                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                    isBooked
                                        ? 'border-sky-200 bg-sky-50 text-sky-800'
                                        : 'border-slate-200 bg-slate-100 text-slate-600'
                                }`}
                            >
                                {appt.status}
                            </span>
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
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => {
                                    setCancellingId(null);
                                    setReschedulingId(reschedulingId === appt.id ? null : appt.id);
                                    setNewDate(appt.appointment_date);
                                    setNewTime(appt.start_time);
                                }}
                                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                            >
                                Reschedule
                            </button>
                            <button
                                type="button"
                                onClick={() => {
                                    setReschedulingId(null);
                                    setCancellingId(cancellingId === appt.id ? null : appt.id);
                                    setCancelReason('');
                                }}
                                className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50"
                            >
                                Cancel
                            </button>
                        </div>
                    )}
                </div>

                {cancellingId === appt.id && (
                    <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-200 pt-4">
                        <label className="grow text-sm">
                            <span className="block text-xs font-medium text-slate-600">
                                Cancellation reason (optional)
                            </span>
                            <input
                                type="text"
                                value={cancelReason}
                                onChange={(e) => setCancelReason(e.target.value)}
                                placeholder="e.g. Schedule conflict"
                                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                            />
                        </label>
                        <button
                            type="button"
                            onClick={() => submitCancel(appt.id)}
                            className="rounded-lg bg-red-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-red-700"
                        >
                            Confirm Cancel
                        </button>
                    </div>
                )}

                {reschedulingId === appt.id && (
                    <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-200 pt-4">
                        <label className="text-sm">
                            <span className="block text-xs font-medium text-slate-600">New Date</span>
                            <input
                                type="date"
                                value={newDate}
                                min={todayDate}
                                max={maxBookingDate}
                                onChange={(e) => setNewDate(e.target.value)}
                                className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                            />
                        </label>
                        <label className="text-sm">
                            <span className="block text-xs font-medium text-slate-600">
                                New Start Time (24h, 30-min grid)
                            </span>
                            <input
                                type="text"
                                value={newTime}
                                onChange={(e) => setNewTime(e.target.value)}
                                placeholder="10:00"
                                className="mt-1 w-32 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                            />
                        </label>
                        <button
                            type="button"
                            onClick={() => submitReschedule(appt.id)}
                            className="rounded-lg bg-sky-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-sky-800"
                        >
                            Confirm Reschedule
                        </button>
                    </div>
                )}
            </div>
        );
    };

    return (
        <>
            <Head title="My Schedule — Clinic Booking" />
            <ClinicLayout clinicTz={clinicTz}>
                <div className="mb-6">
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My Schedule</h1>
                    <p className="mt-1 text-sm text-slate-600">
                        {doctor.name} · {appointments.length} appointment(s) on record.
                    </p>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                        <h2 className="text-base font-semibold text-slate-900">Working Hours</h2>
                        <p className="mt-1 text-sm text-slate-600">Times use 24h HH:MM on a 30-minute grid.</p>
                        <form onSubmit={submitWorkingHours} className="mt-4 flex flex-wrap items-end gap-3">
                            <label className="text-sm">
                                <span className="block text-xs font-medium text-slate-600">Start</span>
                                <input
                                    type="text"
                                    value={startWorkingHour}
                                    onChange={(e) => setStartWorkingHour(e.target.value)}
                                    placeholder="09:00"
                                    className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                                />
                            </label>
                            <label className="text-sm">
                                <span className="block text-xs font-medium text-slate-600">End</span>
                                <input
                                    type="text"
                                    value={endWorkingHour}
                                    onChange={(e) => setEndWorkingHour(e.target.value)}
                                    placeholder="17:00"
                                    className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                                />
                            </label>
                            <button
                                type="submit"
                                className="rounded-lg bg-sky-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-sky-800"
                            >
                                Save Hours
                            </button>
                        </form>
                    </section>

                    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                        <h2 className="text-base font-semibold text-slate-900">Book a Follow-up</h2>
                        <p className="mt-1 text-sm text-slate-600">Book a 30-minute slot for an existing patient.</p>
                        <form onSubmit={submitFollowUp} className="mt-4 flex flex-wrap items-end gap-3">
                            <label className="text-sm">
                                <span className="block text-xs font-medium text-slate-600">Patient</span>
                                <select
                                    value={patientId}
                                    onChange={(e) => setPatientId(e.target.value)}
                                    className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                                >
                                    {patients.length === 0 && <option value="">No patients</option>}
                                    {patients.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="text-sm">
                                <span className="block text-xs font-medium text-slate-600">Date</span>
                                <input
                                    type="date"
                                    value={appointmentDate}
                                    min={todayDate}
                                    max={maxBookingDate}
                                    onChange={(e) => setAppointmentDate(e.target.value)}
                                    className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                                />
                            </label>
                            <label className="text-sm">
                                <span className="block text-xs font-medium text-slate-600">Start Time (24h)</span>
                                <input
                                    type="text"
                                    value={startTime}
                                    onChange={(e) => setStartTime(e.target.value)}
                                    placeholder="09:00"
                                    className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                                />
                            </label>
                            <button
                                type="submit"
                                disabled={!patientId}
                                className="rounded-lg bg-sky-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                Book Slot
                            </button>
                        </form>
                    </section>
                </div>

                <section className="mt-8">
                    <h2 className="mb-3 text-base font-semibold text-slate-900">Upcoming</h2>
                    {upcoming.length === 0 ? (
                        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                            No upcoming appointments.
                        </div>
                    ) : (
                        <div className="space-y-4">{upcoming.map((appt) => renderAppointment(appt, true))}</div>
                    )}
                </section>

                <section className="mt-8">
                    <h2 className="mb-3 text-base font-semibold text-slate-900">Past</h2>
                    {past.length === 0 ? (
                        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                            No past appointments.
                        </div>
                    ) : (
                        <div className="space-y-4">{past.map((appt) => renderAppointment(appt, false))}</div>
                    )}
                </section>
            </ClinicLayout>
        </>
    );
}
