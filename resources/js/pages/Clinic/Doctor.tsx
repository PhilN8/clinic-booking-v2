import { Head, Link, router, useForm } from '@inertiajs/react';
import { type FormEvent, useEffect, useState } from 'react';

import ClinicLayout from '../../layouts/ClinicLayout';
import { type Doctor, type Patient, type Slot } from '../../types/clinic';

interface DoctorProps {
    doctor: Doctor;
    patients: Patient[];
    date: string;
    todayDate: string;
    slots: Slot[];
    dateError?: string;
    clinicTz: string;
}

export default function DoctorPage({
    doctor,
    patients,
    date,
    todayDate,
    slots,
    dateError,
    clinicTz,
}: DoctorProps) {
    const [activePatientId, setActivePatientId] = useState<number>(patients[0]?.id ?? 1);
    const [selectedStart, setSelectedStart] = useState<string>('');

    useEffect(() => {
        const stored = window.localStorage.getItem('clinic_patient_id');
        if (stored) {
            const parsed = Number(stored);
            if (patients.some((p) => p.id === parsed)) {
                setActivePatientId(parsed);
            }
        }
    }, [patients]);

    const handlePatientChange = (id: number) => {
        setActivePatientId(id);
        window.localStorage.setItem('clinic_patient_id', String(id));
    };

    const form = useForm({
        doctor_id: doctor.id,
        patient_id: activePatientId,
        appointment_date: date,
        start_time: '',
    });

    const handleDateChange = (nextDate: string) => {
        setSelectedStart('');
        router.get(`/doctors/${doctor.id}`, { date: nextDate }, { preserveState: false });
    };

    const handleSelectSlot = (start: string) => {
        setSelectedStart(start);
        form.setData({
            doctor_id: doctor.id,
            patient_id: activePatientId,
            appointment_date: date,
            start_time: start,
        });
    };

    const handleBook = (e: FormEvent) => {
        e.preventDefault();
        if (!selectedStart) return;
        form.transform((data) => ({
            ...data,
            patient_id: activePatientId,
            appointment_date: date,
            start_time: selectedStart,
        }));
        form.post('/appointments');
    };

    return (
        <>
            <Head title={`${doctor.name} — Clinic Booking`} />
            <ClinicLayout
                patients={patients}
                activePatientId={activePatientId}
                onPatientChange={handlePatientChange}
                clinicTz={clinicTz}
            >
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <Link href="/" className="text-sm font-medium text-slate-600 hover:text-slate-900">
                            &larr; All Doctors
                        </Link>
                        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">
                            {doctor.name}
                        </h1>
                        <p className="mt-1 text-sm text-slate-600">
                            Working hours: {doctor.start_working_hour} – {doctor.end_working_hour} (30-min slots)
                        </p>
                    </div>

                    <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
                        <span>Appointment Date</span>
                        <input
                            type="date"
                            value={date}
                            min={todayDate}
                            onChange={(e) => handleDateChange(e.target.value)}
                            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none"
                        />
                    </label>
                </div>

                {dateError && (
                    <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                        {dateError}
                    </div>
                )}

                <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h2 className="text-base font-semibold text-slate-900">
                        Available Slots for {date}
                    </h2>

                    {slots.length === 0 ? (
                        <p className="mt-4 text-sm text-slate-600">
                            No open slots are available for this date (all slots are booked, outside working hours, or within the 1-hour lead-time window).
                        </p>
                    ) : (
                        <form onSubmit={handleBook} className="mt-4">
                            {/* Available slots are intentionally neutral, never green; colour marks selection state. */}
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
                                {slots.map((slot) => {
                                    const isSelected = selectedStart === slot.start;
                                    return (
                                        <button
                                            key={slot.start}
                                            type="button"
                                            onClick={() => handleSelectSlot(slot.start)}
                                            className={`rounded-lg border px-3 py-2.5 text-center text-sm font-medium transition ${
                                                isSelected
                                                    ? 'border-sky-600 bg-sky-50 text-sky-900 ring-1 ring-sky-600'
                                                    : 'border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50'
                                            }`}
                                        >
                                            {slot.start} – {slot.end}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4">
                                <div className="text-sm text-slate-600">
                                    {selectedStart ? (
                                        <span>
                                            Selected: <strong className="text-slate-900">{date} at {selectedStart}</strong> for{' '}
                                            <strong className="text-slate-900">
                                                {patients.find((p) => p.id === activePatientId)?.name}
                                            </strong>
                                        </span>
                                    ) : (
                                        <span>Choose a 30-minute slot above to book.</span>
                                    )}
                                </div>

                                <button
                                    type="submit"
                                    disabled={!selectedStart || form.processing}
                                    className="rounded-lg bg-sky-700 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {form.processing ? 'Booking...' : 'Confirm Booking'}
                                </button>
                            </div>
                        </form>
                    )}
                </section>
            </ClinicLayout>
        </>
    );
}
