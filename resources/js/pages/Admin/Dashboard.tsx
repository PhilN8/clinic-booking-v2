import { Head, router } from '@inertiajs/react';
import { type SubmitEvent, useState } from 'react';

import ClinicLayout from '../../layouts/ClinicLayout';
import { type Appointment, type Doctor, type ManagedUser, type Patient, type UserRole } from '../../types/clinic';

interface DashboardProps {
    doctors: Doctor[];
    users: ManagedUser[];
    appointments: Appointment[];
    patients: Patient[];
    todayDate: string;
    clinicTz: string;
}

const roles: UserRole[] = ['admin', 'doctor', 'patient'];

export default function AdminDashboard({
    doctors,
    users,
    appointments,
    patients,
    todayDate,
    clinicTz,
}: DashboardProps) {
    const [editingDoctorId, setEditingDoctorId] = useState<number | null>(null);
    const [editName, setEditName] = useState<string>('');
    const [editStart, setEditStart] = useState<string>('');
    const [editEnd, setEditEnd] = useState<string>('');

    const [newName, setNewName] = useState<string>('');
    const [newEmail, setNewEmail] = useState<string>('');
    const [newStart, setNewStart] = useState<string>('09:00');
    const [newEnd, setNewEnd] = useState<string>('17:00');
    const [createUser, setCreateUser] = useState<boolean>(false);

    const [bookDoctorId, setBookDoctorId] = useState<string>(doctors[0] ? String(doctors[0].id) : '');
    const [bookPatientId, setBookPatientId] = useState<string>(patients[0] ? String(patients[0].id) : '');
    const [bookDate, setBookDate] = useState<string>(todayDate);
    const [bookTime, setBookTime] = useState<string>('09:00');

    const [reschedulingId, setReschedulingId] = useState<number | null>(null);
    const [newDate, setNewDate] = useState<string>(todayDate);
    const [newTime, setNewTime] = useState<string>('09:00');
    const [cancellingId, setCancellingId] = useState<number | null>(null);
    const [cancelReason, setCancelReason] = useState<string>('');

    const doctorById = new Map(doctors.map((d) => [d.id, d]));
    const patientById = new Map(patients.map((p) => [p.id, p]));

    const startEditingDoctor = (doctor: Doctor) => {
        setEditingDoctorId(doctor.id);
        setEditName(doctor.name);
        setEditStart(doctor.start_working_hour);
        setEditEnd(doctor.end_working_hour);
    };

    const submitDoctorEdit = (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (editingDoctorId === null) return;
        router.patch(`/admin/doctors/${editingDoctorId}`, {
            name: editName,
            start_working_hour: editStart,
            end_working_hour: editEnd,
        });
    };

    const submitDoctorCreate = (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        router.post('/admin/doctors', {
            name: newName,
            email: newEmail,
            start_working_hour: newStart,
            end_working_hour: newEnd,
            create_user: createUser,
        });
    };

    const submitBook = (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        if (!bookDoctorId || !bookPatientId) return;
        router.post('/admin/appointments', {
            doctor_id: Number(bookDoctorId),
            patient_id: Number(bookPatientId),
            appointment_date: bookDate,
            start_time: bookTime,
        });
    };

    const submitCancel = (id: number) => {
        router.patch(
            `/appointments/${id}/cancel`,
            { reason: cancelReason },
            {
                onSuccess: () => {
                    setCancellingId(null);
                    setCancelReason('');
                },
            },
        );
    };

    const submitReschedule = (id: number) => {
        router.patch(
            `/appointments/${id}/reschedule`,
            {
                new_appointment_date: newDate,
                new_start_time: newTime,
            },
            {
                onSuccess: () => setReschedulingId(null),
            },
        );
    };

    return (
        <>
            <Head title="Admin — Clinic Booking" />
            <ClinicLayout clinicTz={clinicTz}>
                <div className="mb-6">
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Admin Panel</h1>
                    <p className="mt-1 text-sm text-slate-600">Manage doctors, user roles, and appointments.</p>
                </div>

                <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                    <h2 className="text-base font-semibold text-slate-900">Doctors</h2>
                    <div className="mt-4 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-slate-200">
                                    <th className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                                        Name
                                    </th>
                                    <th className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                                        Working Hours
                                    </th>
                                    <th className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {doctors.length === 0 && (
                                    <tr>
                                        <td colSpan={3} className="px-3 py-3 text-slate-500">
                                            No doctors yet.
                                        </td>
                                    </tr>
                                )}
                                {doctors.map((doctor) => (
                                    <tr key={doctor.id} className="border-b border-slate-100">
                                        <td className="px-3 py-2.5 font-medium text-slate-900">{doctor.name}</td>
                                        <td className="px-3 py-2.5 text-slate-700">
                                            {doctor.start_working_hour} – {doctor.end_working_hour}
                                        </td>
                                        <td className="px-3 py-2.5">
                                            <button
                                                type="button"
                                                onClick={() => startEditingDoctor(doctor)}
                                                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                                            >
                                                Edit
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {editingDoctorId !== null && (
                        <form
                            onSubmit={submitDoctorEdit}
                            className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-200 pt-4"
                        >
                            <label className="text-sm">
                                <span className="block text-xs font-medium text-slate-600">Name</span>
                                <input
                                    type="text"
                                    value={editName}
                                    onChange={(e) => setEditName(e.target.value)}
                                    className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                                />
                            </label>
                            <label className="text-sm">
                                <span className="block text-xs font-medium text-slate-600">Start Time</span>
                                <input
                                    type="text"
                                    value={editStart}
                                    onChange={(e) => setEditStart(e.target.value)}
                                    placeholder="09:00"
                                    className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                                />
                            </label>
                            <label className="text-sm">
                                <span className="block text-xs font-medium text-slate-600">End Time</span>
                                <input
                                    type="text"
                                    value={editEnd}
                                    onChange={(e) => setEditEnd(e.target.value)}
                                    placeholder="17:00"
                                    className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                                />
                            </label>
                            <button
                                type="submit"
                                className="rounded-lg bg-sky-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-sky-800"
                            >
                                Save Doctor
                            </button>
                            <button
                                type="button"
                                onClick={() => setEditingDoctorId(null)}
                                className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                            >
                                Close
                            </button>
                        </form>
                    )}

                    <form
                        onSubmit={submitDoctorCreate}
                        className="mt-4 flex flex-wrap items-end gap-3 border-t border-slate-200 pt-4"
                    >
                        <label className="text-sm">
                            <span className="block text-xs font-medium text-slate-600">Name</span>
                            <input
                                type="text"
                                required
                                value={newName}
                                onChange={(e) => setNewName(e.target.value)}
                                className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                            />
                        </label>
                        <label className="text-sm">
                            <span className="block text-xs font-medium text-slate-600">Email</span>
                            <input
                                type="email"
                                value={newEmail}
                                onChange={(e) => setNewEmail(e.target.value)}
                                placeholder="Optional when no user is created"
                                className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                            />
                        </label>
                        <label className="text-sm">
                            <span className="block text-xs font-medium text-slate-600">Start Time</span>
                            <input
                                type="text"
                                value={newStart}
                                onChange={(e) => setNewStart(e.target.value)}
                                placeholder="09:00"
                                className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                            />
                        </label>
                        <label className="text-sm">
                            <span className="block text-xs font-medium text-slate-600">End Time</span>
                            <input
                                type="text"
                                value={newEnd}
                                onChange={(e) => setNewEnd(e.target.value)}
                                placeholder="17:00"
                                className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                            />
                        </label>
                        <label className="flex items-center gap-2 text-sm text-slate-700">
                            <input
                                type="checkbox"
                                checked={createUser}
                                onChange={(e) => setCreateUser(e.target.checked)}
                                className="h-4 w-4 rounded border-slate-300"
                            />
                            Create linked user
                        </label>
                        <button
                            type="submit"
                            className="rounded-lg bg-sky-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-sky-800"
                        >
                            Add Doctor
                        </button>
                    </form>
                </section>

                <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                    <h2 className="text-base font-semibold text-slate-900">Users</h2>
                    <div className="mt-4 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-slate-200">
                                    <th className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                                        Name
                                    </th>
                                    <th className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                                        Email
                                    </th>
                                    <th className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                                        Role
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {users.length === 0 && (
                                    <tr>
                                        <td colSpan={3} className="px-3 py-3 text-slate-500">
                                            No users yet.
                                        </td>
                                    </tr>
                                )}
                                {users.map((user) => (
                                    <tr key={user.id} className="border-b border-slate-100">
                                        <td className="px-3 py-2.5 text-slate-900">{user.name}</td>
                                        <td className="px-3 py-2.5 text-slate-700">{user.email}</td>
                                        <td className="px-3 py-2.5">
                                            <select
                                                value={user.role}
                                                onChange={(e) =>
                                                    router.patch(`/admin/users/${user.id}/role`, {
                                                        role: e.target.value as UserRole,
                                                    })
                                                }
                                                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                                            >
                                                {roles.map((role) => (
                                                    <option key={role} value={role}>
                                                        {role}
                                                    </option>
                                                ))}
                                            </select>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </section>

                <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                    <h2 className="text-base font-semibold text-slate-900">Book an Appointment</h2>
                    <form onSubmit={submitBook} className="mt-4 flex flex-wrap items-end gap-3">
                        <label className="text-sm">
                            <span className="block text-xs font-medium text-slate-600">Doctor</span>
                            <select
                                value={bookDoctorId}
                                onChange={(e) => setBookDoctorId(e.target.value)}
                                className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                            >
                                <option value="">Select a doctor</option>
                                {doctors.map((doctor) => (
                                    <option key={doctor.id} value={doctor.id}>
                                        {doctor.name}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="text-sm">
                            <span className="block text-xs font-medium text-slate-600">Patient</span>
                            <select
                                value={bookPatientId}
                                onChange={(e) => setBookPatientId(e.target.value)}
                                className="mt-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                            >
                                <option value="">Select a patient</option>
                                {patients.map((patient) => (
                                    <option key={patient.id} value={patient.id}>
                                        {patient.name}
                                    </option>
                                ))}
                            </select>
                        </label>
                        <label className="text-sm">
                            <span className="block text-xs font-medium text-slate-600">Date</span>
                            <input
                                type="date"
                                value={bookDate}
                                min={todayDate}
                                onChange={(e) => setBookDate(e.target.value)}
                                className="mt-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                            />
                        </label>
                        <label className="text-sm">
                            <span className="block text-xs font-medium text-slate-600">Start Time (24h)</span>
                            <input
                                type="text"
                                value={bookTime}
                                onChange={(e) => setBookTime(e.target.value)}
                                placeholder="09:00"
                                className="mt-1 w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                            />
                        </label>
                        <button
                            type="submit"
                            disabled={!bookDoctorId || !bookPatientId}
                            className="rounded-lg bg-sky-700 px-4 py-1.5 text-sm font-medium text-white hover:bg-sky-800 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            Book Slot
                        </button>
                    </form>
                </section>

                <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                    <h2 className="text-base font-semibold text-slate-900">All Appointments</h2>
                    <div className="mt-4 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                            <thead>
                                <tr className="border-b border-slate-200">
                                    <th className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                                        Date / Time
                                    </th>
                                    <th className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                                        Doctor
                                    </th>
                                    <th className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                                        Patient
                                    </th>
                                    <th className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                                        Status
                                    </th>
                                    <th className="px-3 py-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                                        Actions
                                    </th>
                                </tr>
                            </thead>
                            <tbody>
                                {appointments.length === 0 && (
                                    <tr>
                                        <td colSpan={5} className="px-3 py-3 text-slate-500">
                                            No appointments yet.
                                        </td>
                                    </tr>
                                )}
                                {appointments.map((appt) => {
                                    const doctor = doctorById.get(appt.doctor_id);
                                    const patient = patientById.get(appt.patient_id);
                                    const isBooked = appt.status === 'booked';
                                    return (
                                        <tr key={appt.id} className="border-b border-slate-100 align-top">
                                            <td className="px-3 py-2.5 whitespace-nowrap text-slate-900">
                                                {appt.appointment_date} · {appt.start_time} – {appt.end_time}
                                                {appt.rescheduled_from_id ? (
                                                    <span className="block text-xs text-slate-500">
                                                        Rescheduled from #{appt.rescheduled_from_id}
                                                    </span>
                                                ) : null}
                                            </td>
                                            <td className="px-3 py-2.5 text-slate-700">
                                                {doctor ? doctor.name : `Doctor #${appt.doctor_id}`}
                                            </td>
                                            <td className="px-3 py-2.5 text-slate-700">
                                                {patient ? patient.name : `Patient #${appt.patient_id}`}
                                                {patient?.email && (
                                                    <span className="block text-xs text-slate-500">
                                                        {patient.email}
                                                    </span>
                                                )}
                                                {patient?.phone && (
                                                    <span className="block text-xs text-slate-500">
                                                        {patient.phone}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2.5">
                                                {/* Cancelled badge avoids red so red stays reserved for errors/urgency. */}
                                                <span
                                                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
                                                        isBooked
                                                            ? 'border-sky-200 bg-sky-50 text-sky-800'
                                                            : 'border-slate-200 bg-slate-100 text-slate-600'
                                                    }`}
                                                >
                                                    {appt.status}
                                                </span>
                                                {appt.cancellation_reason && (
                                                    <span className="mt-1 block text-xs text-slate-500">
                                                        Reason: {appt.cancellation_reason}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2.5">
                                                {isBooked ? (
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setCancellingId(null);
                                                                setReschedulingId(
                                                                    reschedulingId === appt.id ? null : appt.id,
                                                                );
                                                                setNewDate(appt.appointment_date);
                                                                setNewTime(appt.start_time);
                                                            }}
                                                            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                                                        >
                                                            Reschedule
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                                setReschedulingId(null);
                                                                setCancellingId(
                                                                    cancellingId === appt.id ? null : appt.id,
                                                                );
                                                                setCancelReason('');
                                                            }}
                                                            className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50"
                                                        >
                                                            Cancel
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-slate-400">—</span>
                                                )}

                                                {cancellingId === appt.id && (
                                                    <div className="mt-3 flex flex-wrap items-end gap-2">
                                                        <input
                                                            type="text"
                                                            value={cancelReason}
                                                            onChange={(e) => setCancelReason(e.target.value)}
                                                            placeholder="Reason (optional)"
                                                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => submitCancel(appt.id)}
                                                            className="rounded-lg bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700"
                                                        >
                                                            Confirm
                                                        </button>
                                                    </div>
                                                )}

                                                {reschedulingId === appt.id && (
                                                    <div className="mt-3 flex flex-wrap items-end gap-2">
                                                        <input
                                                            type="date"
                                                            value={newDate}
                                                            min={todayDate}
                                                            onChange={(e) => setNewDate(e.target.value)}
                                                            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                                                        />
                                                        <input
                                                            type="text"
                                                            value={newTime}
                                                            onChange={(e) => setNewTime(e.target.value)}
                                                            placeholder="10:00"
                                                            className="w-24 rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-sky-600 focus:outline-none"
                                                        />
                                                        <button
                                                            type="button"
                                                            onClick={() => submitReschedule(appt.id)}
                                                            className="rounded-lg bg-sky-700 px-3 py-1.5 text-sm font-medium text-white hover:bg-sky-800"
                                                        >
                                                            Confirm
                                                        </button>
                                                    </div>
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </section>
            </ClinicLayout>
        </>
    );
}
