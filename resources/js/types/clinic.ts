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

export interface ManagedUser {
    id: number;
    name: string;
    email: string;
    role: UserRole;
}

export interface Slot {
    start: string;
    end: string;
}

export interface AdminOverviewMetrics {
    today_appointments: number;
    upcoming_booked: number;
    cancelled_last_7_days: number;
    doctors: number;
    patients: number;
}

export interface AdminTrendPoint {
    date: string;
    count: number;
}

export interface AdminScheduleRow {
    id: number;
    doctor_id: number;
    doctor_name: string;
    patient_id: number;
    patient_name: string;
    appointment_date: string;
    start_time: string;
    end_time: string;
    status: 'booked' | 'cancelled';
}

export interface AdminOverviewData {
    metrics: AdminOverviewMetrics;
    trend: AdminTrendPoint[];
    today_schedule: AdminScheduleRow[];
    today_date: string;
    clinic_tz: string;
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

export interface AdminAppointmentRow extends Appointment {
    doctor_name: string;
    patient_name: string;
}

export interface PaginatedResponse<T> {
    data: T[];
    meta: PaginationMeta;
}
