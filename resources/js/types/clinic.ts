export type UserRole = 'admin' | 'doctor' | 'patient';

export interface AuthUser {
    id: number;
    name: string;
    email: string;
    role: UserRole;
    doctor_id: number | null;
    patient_id: number | null;
}

export interface Doctor {
    id: number;
    user_id?: number | null;
    name: string;
    start_working_hour: string;
    end_working_hour: string;
}

export interface Patient {
    id: number;
    user_id?: number | null;
    name: string;
    email?: string | null;
    phone?: string | null;
}

export interface Slot {
    start: string;
    end: string;
}

export interface Appointment {
    id: number;
    doctor_id: number;
    patient_id: number;
    appointment_date: string;
    start_time: string;
    end_time: string;
    status: 'booked' | 'cancelled';
    cancellation_reason: string | null;
    cancelled_at: string | null;
    created_at: string;
    rescheduled_from_id: number | null;
}

export interface PaginationMeta {
    current_page: number;
    per_page: number;
    total: number;
    last_page: number;
}

export interface PaginatedResponse<T> {
    data: T[];
    meta: PaginationMeta;
}
