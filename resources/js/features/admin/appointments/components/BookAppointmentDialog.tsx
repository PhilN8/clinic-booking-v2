import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useId, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FormError } from '@/components/ui/ErrorState';
import { Field } from '@/components/ui/Field';
import { Input, Select } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api';
import { type Appointment, type Doctor, type Patient } from '@/types/clinic';
import { SlotSelectField } from './SlotSelectField';

export function BookAppointmentDialog({
    open,
    onClose,
    doctors,
    patients,
    todayDate,
    maxBookingDate,
}: {
    open: boolean;
    onClose: () => void;
    doctors: Doctor[];
    patients: Patient[];
    todayDate: string;
    maxBookingDate: string;
}) {
    const queryClient = useQueryClient();
    const toast = useToast();
    const doctorFieldId = useId();
    const patientFieldId = useId();
    const dateFieldId = useId();

    const [doctorId, setDoctorId] = useState(() => (doctors[0]?.id ? String(doctors[0].id) : ''));
    const [patientId, setPatientId] = useState(() => (patients[0]?.id ? String(patients[0].id) : ''));
    const [appointmentDate, setAppointmentDate] = useState(todayDate);
    const [startTime, setStartTime] = useState('');
    const [formError, setFormError] = useState<string | null>(null);

    const bookMutation = useMutation({
        mutationFn: (payload: {
            doctor_id: number;
            patient_id: number;
            appointment_date: string;
            start_time: string;
        }) => api<Appointment>('/admin/data/appointments', { method: 'POST', body: payload }),
        onSuccess: (created) => {
            toast.success(`Appointment booked for ${created.appointment_date} at ${created.start_time}.`);
            void queryClient.invalidateQueries({ queryKey: ['admin', 'appointments'] });
            void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
            void queryClient.invalidateQueries({ queryKey: ['doctor-availability'] });
            onClose();
        },
        onError: (error) => {
            const message = error instanceof ApiError ? error.message : 'Could not book appointment.';
            setFormError(message);
            toast.error(message);
        },
    });

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (bookMutation.isPending) return;
        setFormError(null);

        const parsedDoctor = Number(doctorId);
        const parsedPatient = Number(patientId);
        if (!parsedDoctor || !parsedPatient || !appointmentDate || !startTime) {
            setFormError('Choose a doctor, patient, date, and open slot.');
            return;
        }

        bookMutation.mutate({
            doctor_id: parsedDoctor,
            patient_id: parsedPatient,
            appointment_date: appointmentDate,
            start_time: startTime,
        });
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            title="Book appointment"
            description="Schedule an appointment within the 30-day admin booking window."
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                {formError && <FormError>{formError}</FormError>}

                <Field label="Doctor" htmlFor={doctorFieldId}>
                    <Select
                        id={doctorFieldId}
                        value={doctorId}
                        onChange={(event) => {
                            setDoctorId(event.target.value);
                            setStartTime('');
                        }}
                        required
                    >
                        <option value="">Select a doctor</option>
                        {doctors.map((doctor) => (
                            <option key={doctor.id} value={String(doctor.id)}>
                                {doctor.name}
                            </option>
                        ))}
                    </Select>
                </Field>

                <Field label="Patient" htmlFor={patientFieldId}>
                    <Select
                        id={patientFieldId}
                        value={patientId}
                        onChange={(event) => setPatientId(event.target.value)}
                        required
                    >
                        <option value="">Select a patient</option>
                        {patients.map((patient) => (
                            <option key={patient.id} value={String(patient.id)}>
                                {patient.name}
                            </option>
                        ))}
                    </Select>
                </Field>

                <Field label="Date" htmlFor={dateFieldId}>
                    <Input
                        id={dateFieldId}
                        type="date"
                        min={todayDate}
                        max={maxBookingDate}
                        value={appointmentDate}
                        onChange={(event) => {
                            setAppointmentDate(event.target.value);
                            setStartTime('');
                        }}
                        required
                    />
                </Field>

                <SlotSelectField
                    doctorId={Number(doctorId) || 0}
                    date={appointmentDate}
                    selectedTime={startTime}
                    onSelectTime={setStartTime}
                />

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <Button variant="secondary" onClick={onClose} disabled={bookMutation.isPending}>
                        Cancel
                    </Button>
                    <Button type="submit" variant="primary" disabled={bookMutation.isPending || !startTime}>
                        {bookMutation.isPending ? 'Booking…' : 'Confirm booking'}
                    </Button>
                </div>
            </form>
        </Dialog>
    );
}
