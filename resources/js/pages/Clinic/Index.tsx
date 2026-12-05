import { Head, Link } from '@inertiajs/react';
import { useEffect, useState } from 'react';

import ClinicLayout from '../../layouts/ClinicLayout';
import { type Doctor, type Patient } from '../../types/clinic';

interface IndexProps {
    doctors: Doctor[];
    patients: Patient[];
    todayDate: string;
    clinicTz: string;
}

export default function Index({ doctors, patients, todayDate, clinicTz }: IndexProps) {
    const [activePatientId, setActivePatientId] = useState<number>(patients[0]?.id ?? 1);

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

    return (
        <>
            <Head title="Doctors — Clinic Booking" />
            <ClinicLayout
                patients={patients}
                activePatientId={activePatientId}
                onPatientChange={handlePatientChange}
                clinicTz={clinicTz}
            >
                <div className="mb-6">
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                        Clinic Doctors
                    </h1>
                    <p className="mt-1 text-sm text-slate-600">
                        Select a doctor to view open 30-minute slots. Appointments require at least 1 hour advance notice.
                    </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {doctors.map((doc) => (
                        <div
                            key={doc.id}
                            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                        >
                            <div>
                                <h2 className="text-base font-semibold text-slate-900">{doc.name}</h2>
                                <p className="mt-1 text-sm text-slate-600">
                                    Daily hours: {doc.start_working_hour} – {doc.end_working_hour}
                                </p>
                            </div>

                            <div className="mt-5">
                                <Link
                                    href={`/doctors/${doc.id}?date=${todayDate}`}
                                    className="inline-flex w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition hover:border-slate-400 hover:bg-slate-50"
                                >
                                    View Availability
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            </ClinicLayout>
        </>
    );
}
