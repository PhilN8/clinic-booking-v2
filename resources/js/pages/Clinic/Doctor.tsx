import { Head, Link, router, usePage } from '@inertiajs/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useState } from 'react';

import ClinicLayout from '@/layouts/ClinicLayout';
import { ApiError, api } from '@/lib/api';
import { type Appointment, type AuthUser, type Doctor, type Slot } from '@/types/clinic';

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

interface BookingPayload {
    doctor_id: number;
    appointment_date: string;
    start_time: string;
    patient_name?: string;
    patient_email?: string;
    patient_phone?: string;
}

type BookingStep = 'details' | 'review';

type BookingFieldErrors = Partial<Record<'patient_name' | 'patient_email' | 'patient_phone' | 'contact', string>>;

interface BookingConfirmation {
    id: number;
    doctorName: string;
    date: string;
    startTime: string;
    endTime: string;
    patientName: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const inputClassName =
    'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none';
const inputErrorClassName =
    'min-h-11 w-full rounded-lg border border-red-400 bg-white px-3 py-2 text-sm text-slate-900 focus:border-red-500 focus-visible:ring-2 focus-visible:ring-red-200 focus-visible:outline-none';
const secondaryButtonClassName =
    'inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors duration-150 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50';
const primaryButtonClassName =
    'inline-flex min-h-11 items-center justify-center rounded-lg bg-sky-700 px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-sky-800 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50';

function validateGuestDetails(name: string, email: string, phone: string): BookingFieldErrors {
    const errors: BookingFieldErrors = {};
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const trimmedPhone = phone.trim();

    if (!trimmedName) {
        errors.patient_name = 'Enter your full name.';
    }
    if (!trimmedEmail && !trimmedPhone) {
        errors.contact = 'Provide an email address or a phone number (at least one).';
    } else if (trimmedEmail && !EMAIL_PATTERN.test(trimmedEmail)) {
        errors.patient_email = 'Enter a valid email address.';
    }

    return errors;
}

export default function DoctorPage({ doctor, date, todayDate, maxBookingDays, maxBookingDate, clinicTz }: DoctorProps) {
    const page = usePage();
    const authUser = (page.props as { auth?: { user?: AuthUser | null } }).auth?.user ?? null;
    const isPatient = authUser !== null && authUser.role === 'patient';
    const queryClient = useQueryClient();

    const [selectedDate, setSelectedDate] = useState(date);
    const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
    const [step, setStep] = useState<BookingStep>('details');
    const [guestName, setGuestName] = useState('');
    const [guestEmail, setGuestEmail] = useState('');
    const [guestPhone, setGuestPhone] = useState('');
    const [fieldErrors, setFieldErrors] = useState<BookingFieldErrors>({});
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);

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

    const bookMutation = useMutation({
        mutationFn: (payload: BookingPayload) => api<Appointment>('/appointments', { method: 'POST', body: payload }),
        onSuccess: (appointment, payload) => {
            setConfirmation({
                id: appointment.id,
                doctorName: doctor.name,
                date: appointment.appointment_date,
                startTime: appointment.start_time,
                endTime: appointment.end_time,
                patientName: isPatient ? (authUser?.name ?? '') : (payload.patient_name ?? ''),
            });
            setSelectedSlot(null);
            setStep('details');
            setFieldErrors({});
            setSubmitError(null);
            void queryClient.invalidateQueries({ queryKey: ['availability', doctor.id] });
        },
        onError: (error, payload) => {
            if (error instanceof ApiError) {
                const serverErrors = { ...error.fieldErrors };
                const detailField = typeof error.details?.field === 'string' ? error.details.field : null;
                if (detailField && !serverErrors[detailField]) {
                    serverErrors[detailField] = error.message;
                }

                const mapped: BookingFieldErrors = {};
                if (serverErrors.patient_name) mapped.patient_name = serverErrors.patient_name;
                if (serverErrors.patient_email) mapped.patient_email = serverErrors.patient_email;
                if (serverErrors.patient_phone) mapped.patient_phone = serverErrors.patient_phone;

                if (Object.keys(mapped).length > 0) {
                    setFieldErrors(mapped);
                    setSubmitError(null);
                    if (!isPatient) {
                        setStep('details');
                    } else {
                        setSubmitError(error.message);
                    }
                } else {
                    setSubmitError(error.message);
                }
            } else {
                setSubmitError('Could not complete the booking. Please try again.');
            }
            void queryClient.invalidateQueries({
                queryKey: ['availability', doctor.id, payload.appointment_date],
            });
        },
    });

    const clearErrors = (...fields: (keyof BookingFieldErrors)[]) => {
        setFieldErrors((previous) => {
            let changed = false;
            const next = { ...previous };
            for (const field of fields) {
                if (next[field]) {
                    delete next[field];
                    changed = true;
                }
            }
            return changed ? next : previous;
        });
    };

    const clearSelection = () => {
        setSelectedSlot(null);
        setStep('details');
        setFieldErrors({});
        setSubmitError(null);
    };

    const handleDateChange = (nextDate: string) => {
        if (!nextDate) {
            return;
        }
        clearSelection();
        setSelectedDate(nextDate);
        router.replace({
            url: `/doctors/${doctor.id}?date=${encodeURIComponent(nextDate)}`,
            preserveState: true,
            preserveScroll: true,
        });
    };

    const handleSelectSlot = (slot: Slot) => {
        setConfirmation(null);
        setSelectedSlot(slot);
        setStep(isPatient ? 'review' : 'details');
        setFieldErrors({});
        setSubmitError(null);
    };

    const handleContinueToReview = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!selectedSlot || bookMutation.isPending) {
            return;
        }
        if (!isPatient) {
            const errors = validateGuestDetails(guestName, guestEmail, guestPhone);
            setFieldErrors(errors);
            if (Object.keys(errors).length > 0) {
                setSubmitError(null);
                return;
            }
        }
        setSubmitError(null);
        setStep('review');
    };

    const handleConfirm = () => {
        if (!selectedSlot || bookMutation.isPending) {
            return;
        }
        const payload: BookingPayload = {
            doctor_id: doctor.id,
            appointment_date: selectedDate,
            start_time: selectedSlot.start,
        };
        if (!isPatient) {
            payload.patient_name = guestName.trim();
            const email = guestEmail.trim();
            if (email) {
                payload.patient_email = email;
            }
            const phone = guestPhone.trim();
            if (phone) {
                payload.patient_phone = phone;
            }
        }
        setSubmitError(null);
        setFieldErrors({});
        bookMutation.mutate(payload);
    };

    const handleBookAnother = () => {
        setConfirmation(null);
        setSelectedSlot(null);
        setStep('details');
        setGuestName('');
        setGuestEmail('');
        setGuestPhone('');
        setFieldErrors({});
        setSubmitError(null);
        bookMutation.reset();
    };

    const stepLabel = confirmation
        ? 'Booking complete'
        : !selectedSlot
          ? 'Step 1 · Choose a time'
          : isPatient
            ? 'Step 2 of 2 · Review & confirm'
            : step === 'details'
              ? 'Step 2 of 3 · Your details'
              : 'Step 3 of 3 · Review & confirm';

    const emailDescribedBy =
        [fieldErrors.patient_email ? 'patient_email-error' : null, fieldErrors.contact ? 'contact-error' : null]
            .filter(Boolean)
            .join(' ') || undefined;
    const phoneDescribedBy =
        [fieldErrors.patient_phone ? 'patient_phone-error' : null, fieldErrors.contact ? 'contact-error' : null]
            .filter(Boolean)
            .join(' ') || undefined;

    return (
        <>
            <Head title={`${doctor.name} — Clinic Booking`} />
            <ClinicLayout clinicTz={clinicTz}>
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <Link
                            href="/doctors"
                            className="rounded-sm text-sm font-medium text-slate-600 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                        >
                            &larr; All doctors
                        </Link>
                        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{doctor.name}</h1>
                        <p className="mt-1 text-sm text-slate-600">
                            Working hours: {doctor.start_working_hour} – {doctor.end_working_hour} (30-min slots)
                        </p>
                    </div>

                    <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                        <span>Appointment date</span>
                        <input
                            type="date"
                            value={selectedDate}
                            min={todayDate}
                            max={maxBookingDate}
                            onChange={(e) => handleDateChange(e.target.value)}
                            className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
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
                                <Link
                                    href="/register"
                                    className="rounded-sm font-medium text-sky-700 hover:text-sky-800 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                                >
                                    Register
                                </Link>{' '}
                                or{' '}
                                <Link
                                    href="/login"
                                    className="rounded-sm font-medium text-sky-700 hover:text-sky-800 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                                >
                                    log in
                                </Link>
                                .
                            </>
                        )}
                    </div>
                )}

                <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
                    <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-start-1 lg:row-start-1">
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
                                    className="mt-3 min-h-11 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-800 transition-colors duration-150 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-200 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {availabilityQuery.isFetching ? 'Retrying…' : 'Retry'}
                                </button>
                            </div>
                        ) : slots.length === 0 ? (
                            <p className="mt-4 text-sm text-slate-600">
                                No open slots are available for this date (all slots are booked, outside working hours,
                                or within the 1-hour lead-time window).
                            </p>
                        ) : (
                            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
                                {slots.map((slot) => {
                                    const isSelected =
                                        selectedSlot !== null &&
                                        selectedSlot.start === slot.start &&
                                        selectedSlot.end === slot.end;
                                    return (
                                        <button
                                            key={slot.start}
                                            type="button"
                                            onClick={() => handleSelectSlot(slot)}
                                            aria-pressed={isSelected}
                                            className={`min-h-11 rounded-lg border px-3 py-2.5 text-center text-sm font-medium transition-colors duration-150 hover:border-slate-400 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none ${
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
                        )}
                    </section>

                    {!confirmation && (
                        <aside
                            aria-labelledby="booking-summary-heading"
                            className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start"
                        >
                            <p className="text-xs font-medium text-slate-500">{stepLabel}</p>
                            <h2 id="booking-summary-heading" className="mt-1 text-base font-semibold text-slate-900">
                                Booking summary
                            </h2>
                            <dl className="mt-4 space-y-3 text-sm">
                                <div>
                                    <dt className="text-slate-500">Doctor</dt>
                                    <dd className="font-medium text-slate-900">{doctor.name}</dd>
                                </div>
                                <div>
                                    <dt className="text-slate-500">Date</dt>
                                    <dd className="font-medium text-slate-900">{selectedDate}</dd>
                                </div>
                                <div>
                                    <dt className="text-slate-500">Time</dt>
                                    <dd className="font-medium text-slate-900">
                                        {selectedSlot ? `${selectedSlot.start} – ${selectedSlot.end}` : 'Choose a time'}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-slate-500">Patient</dt>
                                    <dd className="font-medium text-slate-900">
                                        {isPatient ? (authUser?.name ?? '') : guestName.trim() || 'Enter your details'}
                                    </dd>
                                </div>
                            </dl>
                        </aside>
                    )}

                    {confirmation ? (
                        <section
                            aria-labelledby="booking-confirmation-heading"
                            className="min-w-0 rounded-xl border border-sky-200 bg-sky-50 p-6 shadow-xs lg:col-span-2 lg:col-start-1 lg:row-start-2"
                        >
                            <div role="status" aria-live="polite">
                                <p className="text-xs font-semibold text-sky-800">Appointment booked</p>
                                <h2
                                    id="booking-confirmation-heading"
                                    className="mt-1 text-lg font-semibold text-slate-900"
                                >
                                    Booking confirmed
                                </h2>
                                <p className="mt-1 text-sm text-slate-700">
                                    Your appointment is booked. Save these details for your visit.
                                </p>
                            </div>
                            <dl className="mt-4 grid gap-3 rounded-lg border border-sky-200 bg-white px-4 py-3 text-sm sm:grid-cols-2">
                                <div>
                                    <dt className="text-slate-500">Doctor</dt>
                                    <dd className="font-medium text-slate-900">{confirmation.doctorName}</dd>
                                </div>
                                <div>
                                    <dt className="text-slate-500">Date</dt>
                                    <dd className="font-medium text-slate-900">{confirmation.date}</dd>
                                </div>
                                <div>
                                    <dt className="text-slate-500">Time</dt>
                                    <dd className="font-medium text-slate-900">
                                        {confirmation.startTime} – {confirmation.endTime}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-slate-500">Patient</dt>
                                    <dd className="font-medium text-slate-900">{confirmation.patientName}</dd>
                                </div>
                            </dl>
                            <div className="mt-5 flex flex-wrap items-center gap-3">
                                <button type="button" onClick={handleBookAnother} className={primaryButtonClassName}>
                                    Book another
                                </button>
                                {isPatient && (
                                    <Link href="/my/appointments" className={secondaryButtonClassName}>
                                        View my appointments
                                    </Link>
                                )}
                            </div>
                        </section>
                    ) : selectedSlot ? (
                        <section
                            aria-labelledby="booking-flow-heading"
                            className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-start-1 lg:row-start-2"
                        >
                            {!isPatient && step === 'details' ? (
                                <>
                                    <p className="text-xs font-medium text-slate-500">{stepLabel}</p>
                                    <h2 id="booking-flow-heading" className="mt-1 text-lg font-semibold text-slate-900">
                                        Your details
                                    </h2>
                                    <p className="mt-1 text-sm text-slate-600">
                                        Tell us who the appointment is for. We only need your name and one way to reach
                                        you.
                                    </p>
                                    <form
                                        onSubmit={handleContinueToReview}
                                        noValidate
                                        className="mt-5 max-w-xl space-y-4"
                                    >
                                        <div>
                                            <label
                                                htmlFor="patient_name"
                                                className="block text-sm font-medium text-slate-700"
                                            >
                                                Your full name
                                            </label>
                                            <input
                                                id="patient_name"
                                                name="patient_name"
                                                type="text"
                                                autoComplete="name"
                                                placeholder="e.g. Samuel Kiprop"
                                                value={guestName}
                                                onChange={(e) => {
                                                    setGuestName(e.target.value);
                                                    clearErrors('patient_name');
                                                }}
                                                aria-invalid={fieldErrors.patient_name ? true : undefined}
                                                aria-describedby={
                                                    fieldErrors.patient_name ? 'patient_name-error' : undefined
                                                }
                                                className={
                                                    fieldErrors.patient_name
                                                        ? `${inputErrorClassName} mt-1`
                                                        : `${inputClassName} mt-1`
                                                }
                                            />
                                            {fieldErrors.patient_name && (
                                                <p id="patient_name-error" className="mt-1 text-sm text-red-700">
                                                    {fieldErrors.patient_name}
                                                </p>
                                            )}
                                        </div>

                                        <div className="grid gap-4 sm:grid-cols-2">
                                            <div>
                                                <label
                                                    htmlFor="patient_email"
                                                    className="block text-sm font-medium text-slate-700"
                                                >
                                                    Email address
                                                </label>
                                                <input
                                                    id="patient_email"
                                                    name="patient_email"
                                                    type="email"
                                                    inputMode="email"
                                                    autoComplete="email"
                                                    placeholder="you@example.com"
                                                    value={guestEmail}
                                                    onChange={(e) => {
                                                        setGuestEmail(e.target.value);
                                                        clearErrors('patient_email', 'contact');
                                                    }}
                                                    aria-invalid={fieldErrors.patient_email ? true : undefined}
                                                    aria-describedby={emailDescribedBy}
                                                    className={
                                                        fieldErrors.patient_email
                                                            ? `${inputErrorClassName} mt-1`
                                                            : `${inputClassName} mt-1`
                                                    }
                                                />
                                                {fieldErrors.patient_email && (
                                                    <p id="patient_email-error" className="mt-1 text-sm text-red-700">
                                                        {fieldErrors.patient_email}
                                                    </p>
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
                                                    name="patient_phone"
                                                    type="tel"
                                                    inputMode="tel"
                                                    autoComplete="tel"
                                                    placeholder="e.g. 0712 345 678"
                                                    value={guestPhone}
                                                    onChange={(e) => {
                                                        setGuestPhone(e.target.value);
                                                        clearErrors('patient_phone', 'contact');
                                                    }}
                                                    aria-invalid={fieldErrors.patient_phone ? true : undefined}
                                                    aria-describedby={phoneDescribedBy}
                                                    className={
                                                        fieldErrors.patient_phone
                                                            ? `${inputErrorClassName} mt-1`
                                                            : `${inputClassName} mt-1`
                                                    }
                                                />
                                                {fieldErrors.patient_phone && (
                                                    <p id="patient_phone-error" className="mt-1 text-sm text-red-700">
                                                        {fieldErrors.patient_phone}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        {fieldErrors.contact && (
                                            <p
                                                id="contact-error"
                                                role="alert"
                                                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
                                            >
                                                {fieldErrors.contact}
                                            </p>
                                        )}

                                        <p className="text-xs text-slate-500">
                                            Provide an email address or a phone number (at least one). Email guests
                                            receive booking confirmations and schedule updates; phone numbers are for
                                            clinic follow-up.
                                        </p>

                                        <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
                                            <button type="submit" className={primaryButtonClassName}>
                                                Continue to review
                                            </button>
                                            <button
                                                type="button"
                                                onClick={clearSelection}
                                                className={secondaryButtonClassName}
                                            >
                                                Choose another time
                                            </button>
                                        </div>
                                    </form>
                                </>
                            ) : (
                                <>
                                    <p className="text-xs font-medium text-slate-500">{stepLabel}</p>
                                    <h2 id="booking-flow-heading" className="mt-1 text-lg font-semibold text-slate-900">
                                        Review &amp; confirm
                                    </h2>
                                    <p className="mt-1 text-sm text-slate-600">
                                        Check the appointment details before booking.
                                    </p>

                                    {isPatient && authUser ? (
                                        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                                            <p className="font-medium text-slate-900">Booking under your account</p>
                                            <p className="mt-1 text-slate-700">
                                                {authUser.name} · {authUser.email}
                                            </p>
                                            <p className="mt-2 text-xs text-slate-600">
                                                This appointment will be booked under your account.
                                            </p>
                                        </div>
                                    ) : (
                                        <dl className="mt-4 grid gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm sm:grid-cols-2">
                                            <div>
                                                <dt className="text-slate-500">Name</dt>
                                                <dd className="font-medium text-slate-900">{guestName.trim()}</dd>
                                            </div>
                                            <div>
                                                <dt className="text-slate-500">Email</dt>
                                                <dd className="font-medium text-slate-900">
                                                    {guestEmail.trim() || 'Not provided'}
                                                </dd>
                                            </div>
                                            <div>
                                                <dt className="text-slate-500">Phone</dt>
                                                <dd className="font-medium text-slate-900">
                                                    {guestPhone.trim() || 'Not provided'}
                                                </dd>
                                            </div>
                                        </dl>
                                    )}

                                    {submitError && (
                                        <div
                                            role="alert"
                                            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                                        >
                                            {submitError}
                                        </div>
                                    )}

                                    <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
                                        <button
                                            type="button"
                                            onClick={handleConfirm}
                                            disabled={bookMutation.isPending}
                                            className={primaryButtonClassName}
                                        >
                                            {bookMutation.isPending ? 'Booking…' : 'Confirm booking'}
                                        </button>
                                        {!isPatient && (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSubmitError(null);
                                                    setFieldErrors({});
                                                    setStep('details');
                                                }}
                                                disabled={bookMutation.isPending}
                                                className={secondaryButtonClassName}
                                            >
                                                Edit details
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            onClick={clearSelection}
                                            disabled={bookMutation.isPending}
                                            className={secondaryButtonClassName}
                                        >
                                            Choose another time
                                        </button>
                                    </div>
                                </>
                            )}
                        </section>
                    ) : null}
                </div>
            </ClinicLayout>
        </>
    );
}
