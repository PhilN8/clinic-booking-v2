import { type Dispatch, type SetStateAction, type SubmitEvent } from 'react';

import { inputClassName, inputErrorClassName, primaryButtonClassName, secondaryButtonClassName } from '../styles';
import { type BookingFieldErrors } from '../types';
import { BookingFlowHeading } from './BookingFlowHeading';

interface GuestDetailsFormProps {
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
    onSubmit: (event: SubmitEvent<HTMLFormElement>) => void;
    onCancel: () => void;
}

export function GuestDetailsForm({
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
    onSubmit,
    onCancel,
}: GuestDetailsFormProps) {
    return (
        <>
            <BookingFlowHeading stepLabel={stepLabel} heading="Your details" />
            <p className="mt-1 text-sm text-slate-600">
                Tell us who the appointment is for. We only need your name and one way to reach you.
            </p>
            <form onSubmit={onSubmit} noValidate className="mt-5 max-w-xl space-y-4">
                <div>
                    <label htmlFor="patient_name" className="block text-sm font-medium text-slate-700">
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
                        aria-describedby={fieldErrors.patient_name ? 'patient_name-error' : undefined}
                        className={fieldErrors.patient_name ? `${inputErrorClassName} mt-1` : `${inputClassName} mt-1`}
                    />
                    {fieldErrors.patient_name && (
                        <p id="patient_name-error" className="mt-1 text-sm text-red-700">
                            {fieldErrors.patient_name}
                        </p>
                    )}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor="patient_email" className="block text-sm font-medium text-slate-700">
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
                                fieldErrors.patient_email ? `${inputErrorClassName} mt-1` : `${inputClassName} mt-1`
                            }
                        />
                        {fieldErrors.patient_email && (
                            <p id="patient_email-error" className="mt-1 text-sm text-red-700">
                                {fieldErrors.patient_email}
                            </p>
                        )}
                    </div>
                    <div>
                        <label htmlFor="patient_phone" className="block text-sm font-medium text-slate-700">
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
                                fieldErrors.patient_phone ? `${inputErrorClassName} mt-1` : `${inputClassName} mt-1`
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
                    Provide an email address or a phone number (at least one). Email guests receive booking
                    confirmations and schedule updates; phone numbers are for clinic follow-up.
                </p>

                <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
                    <button type="submit" className={primaryButtonClassName}>
                        Continue to review
                    </button>
                    <button type="button" onClick={onCancel} className={secondaryButtonClassName}>
                        Choose another time
                    </button>
                </div>
            </form>
        </>
    );
}
