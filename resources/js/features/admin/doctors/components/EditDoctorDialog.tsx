import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useId, useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { FormError } from '@/components/ui/ErrorState';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { useToast } from '@/components/ui/Toast';
import { api } from '@/lib/api';
import { type Doctor } from '@/types/clinic';
import { mapDoctorApiError, validateWorkingHoursClient } from '../doctorForm';

export function EditDoctorDialog({ doctor, onClose }: { doctor: Doctor | null; onClose: () => void }) {
    const queryClient = useQueryClient();
    const toast = useToast();
    const nameId = useId();
    const startId = useId();
    const endId = useId();

    const [name, setName] = useState(doctor?.name ?? '');
    const [startWorkingHour, setStartWorkingHour] = useState(doctor?.start_working_hour ?? '08:00');
    const [endWorkingHour, setEndWorkingHour] = useState(doctor?.end_working_hour ?? '17:00');
    const [formError, setFormError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

    const updateMutation = useMutation({
        mutationFn: (payload: { id: number; name: string; start_working_hour: string; end_working_hour: string }) =>
            api<Doctor>(`/admin/data/doctors/${payload.id}`, {
                method: 'PATCH',
                body: {
                    name: payload.name,
                    start_working_hour: payload.start_working_hour,
                    end_working_hour: payload.end_working_hour,
                },
            }),
        onSuccess: (updated) => {
            toast.success(`Doctor ${updated.name} updated.`);
            void queryClient.invalidateQueries({ queryKey: ['admin', 'doctors'] });
            void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
            onClose();
        },
        onError: (error) => {
            const mapped = mapDoctorApiError(error, 'Could not update doctor.');
            setFormError(mapped.formError);
            setFieldErrors(mapped.fieldErrors);
            toast.error(mapped.formError);
        },
    });

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!doctor || updateMutation.isPending) return;
        setFormError(null);

        const nextErrors: Record<string, string> = {};
        if (!name.trim()) {
            nextErrors.name = 'Doctor name is required.';
        }
        const hoursErrors = validateWorkingHoursClient(startWorkingHour, endWorkingHour);
        if (hoursErrors.start) nextErrors.start_working_hour = hoursErrors.start;
        if (hoursErrors.end) nextErrors.end_working_hour = hoursErrors.end;

        if (Object.keys(nextErrors).length > 0) {
            setFieldErrors(nextErrors);
            return;
        }
        setFieldErrors({});

        updateMutation.mutate({
            id: doctor.id,
            name: name.trim(),
            start_working_hour: startWorkingHour.trim(),
            end_working_hour: endWorkingHour.trim(),
        });
    };

    return (
        <Dialog
            open={doctor !== null}
            onClose={onClose}
            title="Edit doctor"
            description={doctor ? `Update profile and working hours for ${doctor.name}.` : undefined}
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                {formError && <FormError>{formError}</FormError>}

                <Field label="Name" htmlFor={nameId} error={fieldErrors.name}>
                    <Input
                        id={nameId}
                        type="text"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        invalid={Boolean(fieldErrors.name)}
                    />
                </Field>

                <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Start working hour" htmlFor={startId} error={fieldErrors.start_working_hour}>
                        <Input
                            id={startId}
                            type="text"
                            value={startWorkingHour}
                            onChange={(event) => setStartWorkingHour(event.target.value)}
                            invalid={Boolean(fieldErrors.start_working_hour)}
                        />
                    </Field>

                    <Field label="End working hour" htmlFor={endId} error={fieldErrors.end_working_hour}>
                        <Input
                            id={endId}
                            type="text"
                            value={endWorkingHour}
                            onChange={(event) => setEndWorkingHour(event.target.value)}
                            invalid={Boolean(fieldErrors.end_working_hour)}
                        />
                    </Field>
                </div>

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <Button variant="secondary" onClick={onClose} disabled={updateMutation.isPending}>
                        Cancel
                    </Button>
                    <Button type="submit" variant="primary" disabled={updateMutation.isPending}>
                        {updateMutation.isPending ? 'Saving…' : 'Save changes'}
                    </Button>
                </div>
            </form>
        </Dialog>
    );
}
