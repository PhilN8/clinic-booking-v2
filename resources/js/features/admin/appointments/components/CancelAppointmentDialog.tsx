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

export function CancelAppointmentDialog({
    appointment,
    onClose,
}: {
    appointment: AdminAppointmentRow | null;
    onClose: () => void;
}) {
    const queryClient = useQueryClient();
    const toast = useToast();
    const reasonFieldId = useId();
    const [reason, setReason] = useState('');
    const [formError, setFormError] = useState<string | null>(null);

    const cancelMutation = useMutation({
        mutationFn: (payload: { id: number; reason?: string }) =>
            api<Appointment>(`/admin/data/appointments/${payload.id}/cancel`, {
                method: 'PATCH',
                body: payload.reason ? { reason: payload.reason } : {},
            }),
        onSuccess: () => {
            toast.success('Appointment cancelled.');
            void queryClient.invalidateQueries({ queryKey: ['admin', 'appointments'] });
            void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
            void queryClient.invalidateQueries({ queryKey: ['doctor-availability'] });
            onClose();
        },
        onError: (error) => {
            const message = error instanceof ApiError ? error.message : 'Could not cancel appointment.';
            setFormError(message);
            toast.error(message);
        },
    });

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!appointment || cancelMutation.isPending) return;
        setFormError(null);
        const trimmed = reason.trim();
        cancelMutation.mutate({
            id: appointment.id,
            reason: trimmed || undefined,
        });
    };

    return (
        <Dialog
            open={appointment !== null}
            onClose={onClose}
            title="Cancel appointment"
            description={
                appointment
                    ? `${appointment.patient_name} with ${appointment.doctor_name} on ${appointment.appointment_date} at ${appointment.start_time}`
                    : undefined
            }
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                {formError && <FormError>{formError}</FormError>}

                <Field label="Reason (optional)" htmlFor={reasonFieldId}>
                    <Input
                        id={reasonFieldId}
                        type="text"
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        placeholder="e.g. Patient requested cancellation"
                    />
                </Field>

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <Button variant="secondary" onClick={onClose} disabled={cancelMutation.isPending}>
                        Keep appointment
                    </Button>
                    <Button type="submit" variant="danger" disabled={cancelMutation.isPending}>
                        {cancelMutation.isPending ? 'Cancelling…' : 'Cancel appointment'}
                    </Button>
                </div>
            </form>
        </Dialog>
    );
}
