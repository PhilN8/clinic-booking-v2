import { type Appointment } from '@/types/clinic';

export interface AdminAppointmentRow extends Appointment {
    doctor_name: string;
    patient_name: string;
}
