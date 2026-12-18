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
