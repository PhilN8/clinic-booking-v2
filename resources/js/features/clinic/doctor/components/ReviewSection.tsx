import { type AuthUser } from '@/types/clinic';
import { primaryButtonClassName, secondaryButtonClassName } from '../styles';
import { BookingFlowHeading } from './BookingFlowHeading';

interface ReviewSectionProps {
    stepLabel: string;
    isPatient: boolean;
    authUser: AuthUser | null;
    guestName: string;
    guestEmail: string;
    guestPhone: string;
    submitError: string | null;
    isPending: boolean;
    onConfirm: () => void;
    onEditDetails: () => void;
    onCancel: () => void;
}

export function ReviewSection({
    stepLabel,
    isPatient,
    authUser,
    guestName,
    guestEmail,
    guestPhone,
    submitError,
    isPending,
    onConfirm,
    onEditDetails,
    onCancel,
}: ReviewSectionProps) {
    return (
        <>
            <BookingFlowHeading stepLabel={stepLabel} heading="Review & confirm" />
            <p className="mt-1 text-sm text-slate-600">Check the appointment details before booking.</p>

            {isPatient && authUser ? (
                <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
                    <p className="font-medium text-slate-900">Booking under your account</p>
                    <p className="mt-1 text-slate-700">
                        {authUser.name} · {authUser.email}
                    </p>
                    <p className="mt-2 text-xs text-slate-600">This appointment will be booked under your account.</p>
                </div>
            ) : (
                <dl className="mt-4 grid gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm sm:grid-cols-2">
                    <div>
                        <dt className="text-slate-500">Name</dt>
                        <dd className="font-medium text-slate-900">{guestName.trim()}</dd>
                    </div>
                    <div>
                        <dt className="text-slate-500">Email</dt>
                        <dd className="font-medium text-slate-900">{guestEmail.trim() || 'Not provided'}</dd>
                    </div>
                    <div>
                        <dt className="text-slate-500">Phone</dt>
                        <dd className="font-medium text-slate-900">{guestPhone.trim() || 'Not provided'}</dd>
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
                <button type="button" onClick={onConfirm} disabled={isPending} className={primaryButtonClassName}>
                    {isPending ? 'Booking…' : 'Confirm booking'}
                </button>
                {!isPatient && (
                    <button
                        type="button"
                        onClick={onEditDetails}
                        disabled={isPending}
                        className={secondaryButtonClassName}
                    >
                        Edit details
                    </button>
                )}
                <button type="button" onClick={onCancel} disabled={isPending} className={secondaryButtonClassName}>
                    Choose another time
                </button>
            </div>
        </>
    );
}
