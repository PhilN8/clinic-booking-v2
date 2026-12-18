import { ApiError } from '@/lib/api';
import { type AuthUser, type Slot } from '@/types/clinic';
import {
    type BookingConfirmation,
    type BookingErrorOutcome,
    type BookingFieldErrors,
    type BookingPayload,
    type BookingStep,
} from './types';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateGuestDetails(name: string, email: string, phone: string): BookingFieldErrors {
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

export function stepLabelFor(options: {
    confirmation: BookingConfirmation | null;
    selectedSlot: Slot | null;
    isPatient: boolean;
    step: BookingStep;
}): string {
    if (options.confirmation) {
        return 'Booking complete';
    }
    if (!options.selectedSlot) {
        return 'Step 1 · Choose a time';
    }
    if (options.isPatient) {
        return 'Step 2 of 2 · Review & confirm';
    }
    if (options.step === 'details') {
        return 'Step 2 of 3 · Your details';
    }
    return 'Step 3 of 3 · Review & confirm';
}

export function fieldErrorIds(
    fields: Array<'patient_email' | 'patient_phone' | 'contact'>,
    fieldErrors: BookingFieldErrors,
): string[] {
    return fields.filter((field) => Boolean(fieldErrors[field])).map((field) => `${field}-error`);
}

export function bookingSummaryPatient(options: {
    isPatient: boolean;
    authUser: AuthUser | null;
    guestName: string;
}): string {
    if (options.isPatient) {
        return options.authUser?.name ?? '';
    }
    return options.guestName.trim() || 'Enter your details';
}

export function availabilityErrorMessage(error: unknown): string {
    return error instanceof Error && error.message ? error.message : 'Could not load availability. Please try again.';
}

export function removeFieldErrors(
    previous: BookingFieldErrors,
    fields: Array<keyof BookingFieldErrors>,
): BookingFieldErrors {
    let changed = false;
    const next = { ...previous };
    for (const field of fields) {
        if (next[field]) {
            delete next[field];
            changed = true;
        }
    }
    return changed ? next : previous;
}

export function bookingErrorOutcome(error: unknown, isPatient: boolean): BookingErrorOutcome {
    if (!(error instanceof ApiError)) {
        return {
            fieldErrors: null,
            submitError: 'Could not complete the booking. Please try again.',
            returnToDetails: false,
        };
    }

    const serverErrors = { ...error.fieldErrors };
    const detailField = typeof error.details?.field === 'string' ? error.details.field : null;
    if (detailField && !serverErrors[detailField]) {
        serverErrors[detailField] = error.message;
    }

    const mapped: BookingFieldErrors = {};
    if (serverErrors.patient_name) mapped.patient_name = serverErrors.patient_name;
    if (serverErrors.patient_email) mapped.patient_email = serverErrors.patient_email;
    if (serverErrors.patient_phone) mapped.patient_phone = serverErrors.patient_phone;

    if (Object.keys(mapped).length === 0) {
        return { fieldErrors: null, submitError: error.message, returnToDetails: false };
    }

    return {
        fieldErrors: mapped,
        submitError: isPatient ? error.message : null,
        returnToDetails: !isPatient,
    };
}

export function buildBookingPayload(options: {
    doctorId: number;
    selectedDate: string;
    selectedSlot: Slot;
    isPatient: boolean;
    guestName: string;
    guestEmail: string;
    guestPhone: string;
}): BookingPayload {
    const payload: BookingPayload = {
        doctor_id: options.doctorId,
        appointment_date: options.selectedDate,
        start_time: options.selectedSlot.start,
    };
    if (!options.isPatient) {
        payload.patient_name = options.guestName.trim();
        const email = options.guestEmail.trim();
        if (email) {
            payload.patient_email = email;
        }
        const phone = options.guestPhone.trim();
        if (phone) {
            payload.patient_phone = phone;
        }
    }
    return payload;
}
