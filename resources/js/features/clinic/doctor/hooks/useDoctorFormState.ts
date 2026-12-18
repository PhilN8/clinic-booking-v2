import { useState } from 'react';

import { type Slot } from '@/types/clinic';
import { type BookingConfirmation, type BookingFieldErrors, type BookingStep } from '../types';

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
