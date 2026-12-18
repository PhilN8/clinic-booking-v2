import { router } from '@inertiajs/react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent } from 'react';

import { api } from '@/lib/api';
import { type Appointment, type AuthUser, type Doctor, type Slot } from '@/types/clinic';
import {
    availabilityErrorMessage,
    bookingErrorOutcome,
    bookingSummaryPatient,
    buildBookingPayload,
    fieldErrorIds,
    removeFieldErrors,
    stepLabelFor,
    validateGuestDetails,
} from '../booking';
import { type AvailabilityResponse, type BookingFieldErrors, type BookingPayload } from '../types';
import { useDoctorFormState } from './useDoctorFormState';

interface UseBookingFlowOptions {
    doctor: Doctor;
    date: string;
    isPatient: boolean;
    authUser: AuthUser | null;
}

export function useBookingFlow({ doctor, date, isPatient, authUser }: UseBookingFlowOptions) {
    const queryClient = useQueryClient();

    const {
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
    } = useDoctorFormState(date);

    const availabilityQuery = useQuery({
        queryKey: ['availability', doctor.id, selectedDate],
        queryFn: ({ signal }) =>
            api<AvailabilityResponse>(`/doctors/${doctor.id}/availability?date=${encodeURIComponent(selectedDate)}`, {
                signal,
            }),
    });
    const slots = availabilityQuery.data?.slots ?? [];
    const availabilityError = availabilityErrorMessage(availabilityQuery.error);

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
            const outcome = bookingErrorOutcome(error, isPatient);
            if (outcome.fieldErrors) {
                setFieldErrors(outcome.fieldErrors);
            }
            setSubmitError(outcome.submitError);
            if (outcome.returnToDetails) {
                setStep('details');
            }
            void queryClient.invalidateQueries({
                queryKey: ['availability', doctor.id, payload.appointment_date],
            });
        },
    });

    const clearErrors = (...fields: (keyof BookingFieldErrors)[]) => {
        setFieldErrors((previous) => removeFieldErrors(previous, fields));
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
        const payload = buildBookingPayload({
            doctorId: doctor.id,
            selectedDate,
            selectedSlot,
            isPatient,
            guestName,
            guestEmail,
            guestPhone,
        });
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

    const handleEditDetails = () => {
        setSubmitError(null);
        setFieldErrors({});
        setStep('details');
    };

    return {
        selectedDate,
        selectedSlot,
        step,
        guestName,
        guestEmail,
        guestPhone,
        fieldErrors,
        submitError,
        confirmation,
        slots,
        availabilityError,
        isAvailabilityPending: availabilityQuery.isPending,
        isAvailabilityError: availabilityQuery.isError,
        isAvailabilityFetching: availabilityQuery.isFetching,
        refetchAvailability: () => void availabilityQuery.refetch(),
        isBooking: bookMutation.isPending,
        setGuestName,
        setGuestEmail,
        setGuestPhone,
        clearErrors,
        handleDateChange,
        handleSelectSlot,
        handleContinueToReview,
        handleConfirm,
        handleBookAnother,
        handleEditDetails,
        clearSelection,
        stepLabel: stepLabelFor({ confirmation, selectedSlot, isPatient, step }),
        emailDescribedBy: fieldErrorIds(['patient_email', 'contact'], fieldErrors).join(' ') || undefined,
        phoneDescribedBy: fieldErrorIds(['patient_phone', 'contact'], fieldErrors).join(' ') || undefined,
        patientDisplay: bookingSummaryPatient({ isPatient, authUser, guestName }),
    };
}
