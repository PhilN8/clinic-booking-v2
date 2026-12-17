import { useState } from 'react';

import { type Slot } from '@/types/clinic';

export type BookingStep = 'details' | 'review';

export type BookingFieldErrors = Partial<
    Record<'patient_name' | 'patient_email' | 'patient_phone' | 'contact', string>
>;

export interface BookingConfirmation {
    id: number;
    doctorName: string;
    date: string;
    startTime: string;
    endTime: string;
    patientName: string;
}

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

export function useDoctorFormState(initialDate: string) {
    const [selectedDate, setSelectedDate] = useState(initialDate);
    const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
    const [step, setStep] = useState<BookingStep>('details');
    const [guestName, setGuestName] = useState('');
    const [guestEmail, setGuestEmail] = useState('');
    const [guestPhone, setGuestPhone] = useState('');
    const [fieldErrors, setFieldErrors] = useState<BookingFieldErrors>({});
    const [submitError, setSubmitError] = useState<string | null>(null);
    const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);

    return {
        selectedDate,
        setSelectedDate,
        selectedSlot,
        setSelectedSlot,
        step,
        setStep,
        guestName,
        setGuestName,
        guestEmail,
        setGuestEmail,
        guestPhone,
        setGuestPhone,
        fieldErrors,
        setFieldErrors,
        submitError,
        setSubmitError,
        confirmation,
        setConfirmation,
    };
}
