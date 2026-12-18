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

export function CreateDoctorDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const queryClient = useQueryClient();
    const toast = useToast();
    const nameId = useId();
    const emailId = useId();
    const startId = useId();
    const endId = useId();
    const createUserId = useId();

    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [startWorkingHour, setStartWorkingHour] = useState('08:00');
    const [endWorkingHour, setEndWorkingHour] = useState('17:00');
    const [createUser, setCreateUser] = useState(true);
    const [formError, setFormError] = useState<string | null>(null);
    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

    const createMutation = useMutation({
        mutationFn: (payload: {
            name: string;
            email: string;
            start_working_hour: string;
            end_working_hour: string;
            create_user: boolean;
        }) => api<Doctor>('/admin/data/doctors', { method: 'POST', body: payload }),
        onSuccess: (created) => {
            toast.success(`Doctor ${created.name} created.`);
            void queryClient.invalidateQueries({ queryKey: ['admin', 'doctors'] });
            void queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] });
            onClose();
        },
        onError: (error) => {
            const mapped = mapDoctorApiError(error, 'Could not create doctor.');
            setFormError(mapped.formError);
            setFieldErrors(mapped.fieldErrors);
            toast.error(mapped.formError);
        },
    });

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (createMutation.isPending) return;
        setFormError(null);

        const nextErrors: Record<string, string> = {};
        if (!name.trim()) {
            nextErrors.name = 'Doctor name is required.';
        }
        if (createUser && !email.trim()) {
            nextErrors.email = 'Email is required when creating a user account.';
        }
        const hoursErrors = validateWorkingHoursClient(startWorkingHour, endWorkingHour);
        if (hoursErrors.start) nextErrors.start_working_hour = hoursErrors.start;
        if (hoursErrors.end) nextErrors.end_working_hour = hoursErrors.end;

        if (Object.keys(nextErrors).length > 0) {
            setFieldErrors(nextErrors);
            return;
        }
        setFieldErrors({});

        createMutation.mutate({
            name: name.trim(),
            email: email.trim(),
            start_working_hour: startWorkingHour.trim(),
            end_working_hour: endWorkingHour.trim(),
            create_user: createUser,
        });
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            title="Add doctor"
            description="Create a clinic doctor profile and optional login."
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                {formError && <FormError>{formError}</FormError>}

                <Field label="Name" htmlFor={nameId} error={fieldErrors.name}>
                    <Input
                        id={nameId}
                        type="text"
                        value={name}
                        onChange={(event) => setName(event.target.value)}
                        placeholder="Dr. Wanjiku Njoroge"
                        invalid={Boolean(fieldErrors.name)}
                    />
                </Field>

                <Field
                    label="Email"
                    htmlFor={emailId}
                    hint={
                        createUser
                            ? 'Creates a doctor account with default password.'
                            : 'Optional link to an existing doctor account.'
                    }
                    error={fieldErrors.email}
                >
                    <Input
                        id={emailId}
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="doctor@clinic.local"
                        invalid={Boolean(fieldErrors.email)}
                    />
                </Field>

                <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Start working hour" htmlFor={startId} error={fieldErrors.start_working_hour}>
                        <Input
                            id={startId}
                            type="text"
                            value={startWorkingHour}
                            onChange={(event) => setStartWorkingHour(event.target.value)}
                            placeholder="08:00"
                            invalid={Boolean(fieldErrors.start_working_hour)}
                        />
                    </Field>

                    <Field label="End working hour" htmlFor={endId} error={fieldErrors.end_working_hour}>
                        <Input
                            id={endId}
                            type="text"
                            value={endWorkingHour}
                            onChange={(event) => setEndWorkingHour(event.target.value)}
                            placeholder="17:00"
                            invalid={Boolean(fieldErrors.end_working_hour)}
                        />
                    </Field>
                </div>

                <label htmlFor={createUserId} className="flex min-h-11 items-center gap-2.5 text-sm text-slate-700">
                    <input
                        id={createUserId}
                        type="checkbox"
                        checked={createUser}
                        onChange={(event) => setCreateUser(event.target.checked)}
                        className="size-4 rounded border-slate-300 text-sky-700 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                    />
                    <span>Create user account</span>
                </label>

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <Button variant="secondary" onClick={onClose} disabled={createMutation.isPending}>
                        Cancel
                    </Button>
                    <Button type="submit" variant="primary" disabled={createMutation.isPending}>
                        {createMutation.isPending ? 'Creating…' : 'Create doctor'}
                    </Button>
                </div>
            </form>
        </Dialog>
    );
}
