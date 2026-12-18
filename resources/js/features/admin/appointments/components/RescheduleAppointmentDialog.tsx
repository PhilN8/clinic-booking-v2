import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useId, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FormError } from '@/components/ui/ErrorState';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { ApiError, api } from '@/lib/api';
import { type Appointment } from '@/types/clinic';
import { type AdminAppointmentRow } from '../types';
import { SlotSelectField } from './SlotSelectField';

function initialRescheduleDate(appointment: AdminAppointmentRow | null, todayDate: string): string {
    const base = appointment?.appointment_date ?? todayDate;
    return base >= todayDate ? base : todayDate;
}

export function RescheduleAppointmentDialog({
    appointment,
    onClose,
    todayDate,
    maxBookingDate,
}: {
    appointment: AdminAppointmentRow | null;
    onClose: () => void;
    todayDate: string;
    maxBookingDate: string;
}) {
    const queryClient = useQueryClient();
    const toast = useToast();
    const dateFieldId = useId();

    const [newDate, setNewDate] = useState(() => initialRescheduleDate(appointment, todayDate));
    const [newStartTime, setNewStartTime] = useState('');
    const [formError, setFormError] = useState<string | null>(null);

    const rescheduleMutation = useMutation({
        mutationFn: (payload: { id: number; new_appointment_date: string; new_start_time: string }) =>
            api<Appointment>(`/admin/data/appointments/${payload.id}/reschedule`, {
                method: 'PATCH',
                body: {
                    new_appointment_date: payload.new_appointment_date,
                    new_start_time: payload.new_start_time,
                },
            }),
        onSuccess: (updated) => {
            toast.success(`Appointment rescheduled to ${updated.appointment_date} at ${updated.start_time}.`);
            void queryClient.invalidateQueries({ queryKey: ['admin', 'appointments'] });
            void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
            void queryClient.invalidateQueries({ queryKey: ['doctor-availability'] });
            onClose();
        },
        onError: (error) => {
            const message = error instanceof ApiError ? error.message : 'Could not reschedule appointment.';
            setFormError(message);
            toast.error(message);
        },
    });

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!appointment || rescheduleMutation.isPending) return;
        setFormError(null);

        if (!newDate || !newStartTime) {
            setFormError('Select a new date and open slot.');
            return;
        }

        rescheduleMutation.mutate({
            id: appointment.id,
            new_appointment_date: newDate,
            new_start_time: newStartTime,
        });
    };

    return (
        <Dialog
            open={appointment !== null}
            onClose={onClose}
            title="Reschedule appointment"
            description={
                appointment
                    ? `${appointment.patient_name} with ${appointment.doctor_name} (currently ${appointment.appointment_date} at ${appointment.start_time})`
                    : undefined
            }
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                {formError && <FormError>{formError}</FormError>}

                <Field label="New date" htmlFor={dateFieldId}>
                    <Input
                        id={dateFieldId}
                        type="date"
                        min={todayDate}
                        max={maxBookingDate}
                        value={newDate}
                        onChange={(event) => {
                            setNewDate(event.target.value);
                            setNewStartTime('');
                        }}
                        required
                    />
                </Field>

                {appointment && (
                    <SlotSelectField
                        doctorId={appointment.doctor_id}
                        date={newDate}
                        selectedTime={newStartTime}
                        onSelectTime={setNewStartTime}
                    />
                )}

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <Button variant="secondary" onClick={onClose} disabled={rescheduleMutation.isPending}>
                        Cancel
                    </Button>
                    <Button type="submit" variant="primary" disabled={rescheduleMutation.isPending || !newStartTime}>
                        {rescheduleMutation.isPending ? 'Rescheduling…' : 'Confirm reschedule'}
                    </Button>
                </div>
            </form>
        </Dialog>
    );
}
