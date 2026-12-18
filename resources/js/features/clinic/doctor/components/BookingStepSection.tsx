import { type Dispatch, type SetStateAction, type SubmitEvent } from 'react';

import { type AuthUser, type Slot } from '@/types/clinic';
import { type BookingConfirmation, type BookingFieldErrors, type BookingStep } from '../types';
import { BookingConfirmedSection } from './BookingConfirmedSection';
import { GuestDetailsForm } from './GuestDetailsForm';
import { ReviewSection } from './ReviewSection';

interface BookingStepSectionProps {
    confirmation: BookingConfirmation | null;
    selectedSlot: Slot | null;
    isPatient: boolean;
    step: BookingStep;
    stepLabel: string;
    guestName: string;
    guestEmail: string;
    guestPhone: string;
    fieldErrors: BookingFieldErrors;
    emailDescribedBy: string | undefined;
    phoneDescribedBy: string | undefined;
    setGuestName: Dispatch<SetStateAction<string>>;
    setGuestEmail: Dispatch<SetStateAction<string>>;
    setGuestPhone: Dispatch<SetStateAction<string>>;
    clearErrors: (...fields: (keyof BookingFieldErrors)[]) => void;
    authUser: AuthUser | null;
    submitError: string | null;
    isPending: boolean;
    onBookAnother: () => void;
    onContinueToReview: (event: SubmitEvent<HTMLFormElement>) => void;
    onConfirm: () => void;
    onEditDetails: () => void;
    onCancel: () => void;
}

export function BookingStepSection({
    confirmation,
    selectedSlot,
    isPatient,
    step,
    stepLabel,
    guestName,
    guestEmail,
    guestPhone,
    fieldErrors,
    emailDescribedBy,
    phoneDescribedBy,
    setGuestName,
    setGuestEmail,
    setGuestPhone,
    clearErrors,
    authUser,
    submitError,
    isPending,
    onBookAnother,
    onContinueToReview,
    onConfirm,
    onEditDetails,
    onCancel,
}: BookingStepSectionProps) {
    if (confirmation) {
        return (
            <BookingConfirmedSection confirmation={confirmation} isPatient={isPatient} onBookAnother={onBookAnother} />
        );
    }
    if (!selectedSlot) {
        return null;
    }
    return (
        <section
            aria-labelledby="booking-flow-heading"
            className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-start-1 lg:row-start-2"
        >
            {!isPatient && step === 'details' ? (
                <GuestDetailsForm
                    stepLabel={stepLabel}
                    guestName={guestName}
                    guestEmail={guestEmail}
                    guestPhone={guestPhone}
                    fieldErrors={fieldErrors}
                    emailDescribedBy={emailDescribedBy}
                    phoneDescribedBy={phoneDescribedBy}
                    setGuestName={setGuestName}
                    setGuestEmail={setGuestEmail}
                    setGuestPhone={setGuestPhone}
                    clearErrors={clearErrors}
                    onSubmit={onContinueToReview}
                    onCancel={onCancel}
                />
            ) : (
                <ReviewSection
                    stepLabel={stepLabel}
                    isPatient={isPatient}
                    authUser={authUser}
                    guestName={guestName}
                    guestEmail={guestEmail}
                    guestPhone={guestPhone}
                    submitError={submitError}
                    isPending={isPending}
                    onConfirm={onConfirm}
                    onEditDetails={onEditDetails}
                    onCancel={onCancel}
                />
            )}
        </section>
    );
}
