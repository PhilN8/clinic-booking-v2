import { Link } from '@inertiajs/react';

import { primaryButtonClassName, secondaryButtonClassName } from '../styles';
import { type BookingConfirmation } from '../types';

interface BookingConfirmedSectionProps {
    confirmation: BookingConfirmation;
    isPatient: boolean;
    onBookAnother: () => void;
}

export function BookingConfirmedSection({ confirmation, isPatient, onBookAnother }: BookingConfirmedSectionProps) {
    return (
        <section
            aria-labelledby="booking-confirmation-heading"
            className="min-w-0 rounded-xl border border-sky-200 bg-sky-50 p-6 shadow-xs lg:col-span-2 lg:col-start-1 lg:row-start-2"
        >
            <div role="status" aria-live="polite">
                <p className="text-xs font-semibold text-sky-800">Appointment booked</p>
                <h2 id="booking-confirmation-heading" className="mt-1 text-lg font-semibold text-slate-900">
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
                <button type="button" onClick={onBookAnother} className={primaryButtonClassName}>
                    Book another
                </button>
                {isPatient && (
                    <Link href="/my/appointments" className={secondaryButtonClassName}>
                        View my appointments
                    </Link>
                )}
            </div>
        </section>
    );
}
