import { Link } from '@inertiajs/react';

import { type Doctor } from '@/types/clinic';

interface DoctorHeaderProps {
    doctor: Doctor;
    todayDate: string;
    maxBookingDate: string;
    selectedDate: string;
    onDateChange: (date: string) => void;
}

export function DoctorHeader({ doctor, todayDate, maxBookingDate, selectedDate, onDateChange }: DoctorHeaderProps) {
    return (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
                <Link
                    href="/doctors"
                    className="rounded-sm text-sm font-medium text-slate-600 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                >
                    &larr; All doctors
                </Link>
                <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{doctor.name}</h1>
                <p className="mt-1 text-sm text-slate-600">
                    Working hours: {doctor.start_working_hour} – {doctor.end_working_hour} (30-min slots)
                </p>
            </div>

            <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                <span>Appointment date</span>
                <input
                    type="date"
                    value={selectedDate}
                    min={todayDate}
                    max={maxBookingDate}
                    onChange={(e) => onDateChange(e.target.value)}
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 focus:border-sky-600 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                />
            </label>
        </div>
    );
}
