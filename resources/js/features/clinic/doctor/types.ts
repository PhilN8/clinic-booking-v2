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

export interface AvailabilityResponse {
    doctor_id: number;
    date: string;
    slots: Slot[];
}

export interface BookingPayload {
    doctor_id: number;
    appointment_date: string;
    start_time: string;
    patient_name?: string;
    patient_email?: string;
    patient_phone?: string;
}

export interface BookingErrorOutcome {
    fieldErrors: BookingFieldErrors | null;
    submitError: string | null;
    returnToDetails: boolean;
}
