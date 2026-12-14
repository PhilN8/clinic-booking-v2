import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';

import ClinicLayout from '../../layouts/ClinicLayout';
import { type Appointment, type Doctor, type Patient } from '../../types/clinic';

interface MyAppointmentsProps {
    patient: Patient;
    appointments: Appointment[];
    upcoming: Appointment[];
    past: Appointment[];
    doctors: Doctor[];
    todayDate: string;
    maxBookingDate: string;
    clinicTz: string;
}

export default function MyAppointmentsPage({
    patient,
    appointments,
    upcoming,
    past,
    doctors,
    todayDate,
    maxBookingDate,
    clinicTz,
}: MyAppointmentsProps) {
    const [reschedulingId, setReschedulingId] = useState<number | null>(null);
    const [newDate, setNewDate] = useState<string>(todayDate);
    const [newTime, setNewTime] = useState<string>('09:00');
    const [cancellingId, setCancellingId] = useState<number | null>(null);
    const [cancelReason, setCancelReason] = useState<string>('');

    const doctorById = new Map(doctors.map((d) => [d.id, d]));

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
        const doc = doctorById.get(appt.doctor_id);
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
                            {doc ? doc.name : `Doctor #${appt.doctor_id}`}
                            {appt.rescheduled_from_id ? ` · Rescheduled from #${appt.rescheduled_from_id}` : ''}
                        </p>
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
            <Head title="My Appointments — Clinic Booking" />
            <ClinicLayout clinicTz={clinicTz}>
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">My Appointments</h1>
                        <p className="mt-1 text-sm text-slate-600">
                            {patient.name} · {appointments.length} appointment(s) on record.
                        </p>
                    </div>
                    <Link
                        href="/"
                        className="rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white hover:bg-sky-800"
                    >
                        Book New Slot
                    </Link>
                </div>

                <section>
                    <h2 className="mb-3 text-base font-semibold text-slate-900">Upcoming</h2>
                    {upcoming.length === 0 ? (
                        <div className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
                            No upcoming appointments.{' '}
                            <Link href="/" className="font-medium text-sky-700 hover:underline">
                                Browse doctors
                            </Link>{' '}
                            to book a 30-minute slot.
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
