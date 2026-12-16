import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { useQuery } from '@tanstack/react-query';
import { type SubmitEvent, useState } from 'react';

import ClinicLayout from '@/layouts/ClinicLayout';
import { api } from '@/lib/api';
import { type AuthUser, type Doctor, type Slot } from '@/types/clinic';

interface DoctorProps {
    doctor: Doctor;
    date: string;
    todayDate: string;
    maxBookingDays: number;
    maxBookingDate: string;
    clinicTz: string;
}

interface AvailabilityResponse {
    doctor_id: number;
    date: string;
    slots: Slot[];
}

export default function DoctorPage({ doctor, date, todayDate, maxBookingDays, maxBookingDate, clinicTz }: DoctorProps) {
    const page = usePage();
    const authUser = (page.props as { auth?: { user?: AuthUser | null } }).auth?.user ?? null;
    const isPatient = authUser !== null && authUser.role === 'patient';
    const [selectedDate, setSelectedDate] = useState(date);
    const [selectedStart, setSelectedStart] = useState<string>('');
    const [guestName, setGuestName] = useState<string>('');
    const [guestEmail, setGuestEmail] = useState<string>('');
    const [guestPhone, setGuestPhone] = useState<string>('');

    const form = useForm({
        doctor_id: doctor.id,
        patient_name: '',
        patient_email: '',
        patient_phone: '',
        appointment_date: date,
        start_time: '',
    });

    const availabilityQuery = useQuery({
        queryKey: ['availability', doctor.id, selectedDate],
        queryFn: ({ signal }) =>
            api<AvailabilityResponse>(`/doctors/${doctor.id}/availability?date=${encodeURIComponent(selectedDate)}`, {
                signal,
            }),
    });
    const slots = availabilityQuery.data?.slots ?? [];
    const availabilityError =
        availabilityQuery.error instanceof Error && availabilityQuery.error.message
            ? availabilityQuery.error.message
            : 'Could not load availability. Please try again.';

    const handleDateChange = (nextDate: string) => {
        if (!nextDate) {
            return;
        }
        setSelectedStart('');
        setSelectedDate(nextDate);
        router.replace({
            url: `/doctors/${doctor.id}?date=${encodeURIComponent(nextDate)}`,
            preserveState: true,
            preserveScroll: true,
        });
    };

    const handleSelectSlot = (start: string) => {
        setSelectedStart(start);
        form.setData({
            doctor_id: doctor.id,
            patient_name: guestName,
            patient_email: guestEmail,
            patient_phone: guestPhone,
            appointment_date: selectedDate,
            start_time: start,
        });
    };

    const handleBook = (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!selectedStart) return;
        form.transform((data) => ({
            ...data,
            patient_name: isPatient ? '' : guestName,
            patient_email: isPatient ? '' : guestEmail,
            patient_phone: isPatient ? '' : guestPhone,
            appointment_date: selectedDate,
            start_time: selectedStart,
        }));
        form.post('/appointments');
    };

    return (
        <>
            <Head title={`${doctor.name} — Clinic Booking`} />
            <ClinicLayout clinicTz={clinicTz}>
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <Link href="/doctors" className="text-sm font-medium text-slate-600 hover:text-slate-900">
                            &larr; All Doctors
                        </Link>
                        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{doctor.name}</h1>
                        <p className="mt-1 text-sm text-slate-600">
                            Working hours: {doctor.start_working_hour} – {doctor.end_working_hour} (30-min slots)
                        </p>
                    </div>

                    <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                        <span>Appointment Date</span>
                        <input
                            type="date"
                            value={selectedDate}
                            min={todayDate}
                            max={maxBookingDate}
                            onChange={(e) => handleDateChange(e.target.value)}
                            className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:ring-2 focus:ring-sky-100 focus:outline-none"
                        />
                    </label>
                </div>

                {!isPatient && (
                    <div className="mb-6 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
                        Guest bookings can be made up to {maxBookingDays} days ahead. Provide an email address to
                        receive appointment confirmations.{' '}
                        {!authUser && (
                            <>
                                Patient accounts can book up to 30 days ahead and manage appointments online.{' '}
                                <Link href="/register" className="font-medium text-sky-700 hover:text-sky-800">
                                    Register
                                </Link>{' '}
                                or{' '}
                                <Link href="/login" className="font-medium text-sky-700 hover:text-sky-800">
                                    log in
                                </Link>
                                .
                            </>
                        )}
                    </div>
                )}

                <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h2 className="text-base font-semibold text-slate-900">Available Slots for {selectedDate}</h2>

                    {availabilityQuery.isPending ? (
                        <div className="mt-4">
                            <p role="status" className="text-sm text-slate-600">
                                Loading availability…
                            </p>
                            <div
                                className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6"
                                aria-hidden="true"
                            >
                                {Array.from({ length: 6 }, (_, index) => (
                                    <div key={index} className="h-11 animate-pulse rounded-lg bg-slate-100" />
                                ))}
                            </div>
                        </div>
                    ) : availabilityQuery.isError ? (
                        <div
                            role="alert"
                            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                        >
                            <p>{availabilityError}</p>
                            <button
                                type="button"
                                onClick={() => void availabilityQuery.refetch()}
                                disabled={availabilityQuery.isFetching}
                                className="mt-3 min-h-11 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-800 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {availabilityQuery.isFetching ? 'Retrying…' : 'Retry'}
                            </button>
                        </div>
                    ) : slots.length === 0 ? (
                        <p className="mt-4 text-sm text-slate-600">
                            No open slots are available for this date (all slots are booked, outside working hours, or
                            within the 1-hour lead-time window).
                        </p>
                    ) : (
                        <form onSubmit={handleBook} className="mt-4">
                            {/* Available slots are intentionally neutral, never green; colour marks selection state. */}
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
                                {slots.map((slot) => {
                                    const isSelected = selectedStart === slot.start;
                                    return (
                                        <button
                                            key={slot.start}
                                            type="button"
                                            onClick={() => handleSelectSlot(slot.start)}
                                            className={`min-h-11 rounded-lg border px-3 py-2.5 text-center text-sm font-medium transition ${
                                                isSelected
                                                    ? 'border-sky-600 bg-sky-50 text-sky-900 ring-1 ring-sky-600'
                                                    : 'border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50'
                                            }`}
                                        >
                                            {slot.start} – {slot.end}
                                        </button>
                                    );
                                })}
                            </div>

                            {!isPatient && (
                                <div className="mt-5 grid max-w-2xl gap-4 sm:grid-cols-2">
                                    <div>
                                        <label
                                            htmlFor="patient_name"
                                            className="block text-sm font-medium text-slate-700"
                                        >
                                            Your Full Name
                                        </label>
                                        <input
                                            id="patient_name"
                                            type="text"
                                            required
                                            placeholder="e.g. Samuel Kiprop"
                                            value={guestName}
                                            onChange={(e) => setGuestName(e.target.value)}
                                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                                        />
                                        {form.errors.patient_name && (
                                            <p className="mt-1 text-xs text-red-600">{form.errors.patient_name}</p>
                                        )}
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="patient_email"
                                            className="block text-sm font-medium text-slate-700"
                                        >
                                            Email address
                                        </label>
                                        <input
                                            id="patient_email"
                                            type="email"
                                            required={!guestPhone.trim()}
                                            placeholder="you@example.com"
                                            value={guestEmail}
                                            onChange={(e) => setGuestEmail(e.target.value)}
                                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                                        />
                                        {form.errors.patient_email && (
                                            <p className="mt-1 text-xs text-red-600">{form.errors.patient_email}</p>
                                        )}
                                    </div>
                                    <div>
                                        <label
                                            htmlFor="patient_phone"
                                            className="block text-sm font-medium text-slate-700"
                                        >
                                            Phone number
                                        </label>
                                        <input
                                            id="patient_phone"
                                            type="tel"
                                            required={!guestEmail.trim()}
                                            placeholder="Phone number"
                                            value={guestPhone}
                                            onChange={(e) => setGuestPhone(e.target.value)}
                                            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                                        />
                                        {form.errors.patient_phone && (
                                            <p className="mt-1 text-xs text-red-600">{form.errors.patient_phone}</p>
                                        )}
                                    </div>
                                    <p className="self-end text-xs text-slate-500">
                                        Provide an email address or phone number. Email guests receive booking and
                                        schedule updates; phone numbers are for clinic follow-up.
                                    </p>
                                </div>
                            )}

                            {isPatient && authUser && (
                                <div className="mt-5 max-w-sm rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                                    <h3 className="font-semibold text-slate-900">Booking details</h3>
                                    <p className="mt-2 text-slate-700">
                                        Name: <span className="font-medium text-slate-900">{authUser.name}</span>
                                    </p>
                                    <p className="mt-1 text-slate-700">
                                        Email: <span className="font-medium text-slate-900">{authUser.email}</span>
                                    </p>
                                    <p className="mt-2 text-xs text-slate-600">
                                        This appointment will be booked under your account.
                                    </p>
                                </div>
                            )}

                            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
                                <div className="text-sm text-slate-600">
                                    {selectedStart ? (
                                        <span>
                                            Selected:{' '}
                                            <strong className="text-slate-900">
                                                {selectedDate} at {selectedStart}
                                            </strong>{' '}
                                            {isPatient ? (
                                                <>
                                                    for <strong className="text-slate-900">{authUser?.name}</strong>
                                                </>
                                            ) : guestName ? (
                                                <>
                                                    for <strong className="text-slate-900">{guestName}</strong>
                                                </>
                                            ) : null}
                                        </span>
                                    ) : (
                                        <span>Choose a 30-minute slot above to book.</span>
                                    )}
                                </div>

                                <button
                                    type="submit"
                                    disabled={
                                        !selectedStart ||
                                        (!isPatient &&
                                            (!guestName.trim() || (!guestEmail.trim() && !guestPhone.trim()))) ||
                                        form.processing
                                    }
                                    className="min-h-11 rounded-lg bg-sky-700 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {form.processing ? 'Booking...' : 'Confirm Booking'}
                                </button>
                            </div>
                        </form>
                    )}
                </section>
            </ClinicLayout>
        </>
    );
}
