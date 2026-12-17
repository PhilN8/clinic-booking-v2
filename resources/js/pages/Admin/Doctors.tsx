import { Head } from '@inertiajs/react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useEffect, useId, useState } from 'react';

import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { Table, TableBody, TableHead, TableRow, Td, Th } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import AdminLayout from '@/layouts/AdminLayout';
import { ApiError, api } from '@/lib/api';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { type Doctor, type PaginatedResponse } from '@/types/clinic';

interface AdminDoctorsProps {
    todayDate: string;
    maxBookingDate: string;
    maxBookingDays: number;
    clinicTz: string;
}

function validateWorkingHoursClient(start: string, end: string): { start?: string; end?: string } {
    const hhmm = /^([01]\d|2[0-3]):([0-5]\d)$/;
    const errors: { start?: string; end?: string } = {};

    const startMatch = hhmm.exec(start.trim());
    const endMatch = hhmm.exec(end.trim());
    if (!startMatch) {
        errors.start = 'Use 24-hour HH:MM format (e.g. 08:00).';
    } else if (Number(startMatch[2]) % 30 !== 0) {
        errors.start = 'Working hours must align to 30-minute boundaries.';
    }

    if (!endMatch) {
        errors.end = 'Use 24-hour HH:MM format (e.g. 17:00).';
    } else if (Number(endMatch[2]) % 30 !== 0) {
        errors.end = 'Working hours must align to 30-minute boundaries.';
    }

    if (startMatch && endMatch && !errors.start && !errors.end) {
        const startMins = Number(startMatch[1]) * 60 + Number(startMatch[2]);
        const endMins = Number(endMatch[1]) * 60 + Number(endMatch[2]);
        if (endMins <= startMins) {
            errors.end = 'End working hour must be after start working hour.';
        }
    }

    return errors;
}

function mapDoctorApiError(
    error: unknown,
    fallback: string,
): {
    formError: string;
    fieldErrors: Record<string, string>;
} {
    if (!(error instanceof ApiError)) {
        return { formError: fallback, fieldErrors: {} };
    }
    const fieldErrors: Record<string, string> = { ...error.fieldErrors };
    if (error.code === 'INVALID_WORKING_HOURS') {
        if (error.message.includes('start_working_hour')) {
            fieldErrors.start_working_hour = error.message;
        } else {
            fieldErrors.end_working_hour = error.message;
        }
    } else if (error.code === 'USER_EMAIL_TAKEN' || error.code === 'INVALID_ROLE') {
        fieldErrors.email = error.message;
    } else if (error.code === 'INVALID_REQUEST') {
        if (error.message.includes('name')) {
            fieldErrors.name = error.message;
        } else if (error.message.includes('email')) {
            fieldErrors.email = error.message;
        }
    }
    return { formError: error.message, fieldErrors };
}

function CreateDoctorDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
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

    useEffect(() => {
        if (open) {
            setName('');
            setEmail('');
            setStartWorkingHour('08:00');
            setEndWorkingHour('17:00');
            setCreateUser(true);
            setFormError(null);
            setFieldErrors({});
        }
    }, [open]);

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
                {formError && (
                    <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                    >
                        {formError}
                    </div>
                )}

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

                <label htmlFor={createUserId} className="flex items-center gap-2.5 text-sm text-slate-700">
                    <input
                        id={createUserId}
                        type="checkbox"
                        checked={createUser}
                        onChange={(event) => setCreateUser(event.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-sky-700 focus:ring-sky-200"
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

function EditDoctorDialog({ doctor, onClose }: { doctor: Doctor | null; onClose: () => void }) {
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

    useEffect(() => {
        if (doctor) {
            setName(doctor.name);
            setStartWorkingHour(doctor.start_working_hour);
            setEndWorkingHour(doctor.end_working_hour);
            setFormError(null);
            setFieldErrors({});
        }
    }, [doctor]);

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
                {formError && (
                    <div
                        role="alert"
                        className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                    >
                        {formError}
                    </div>
                )}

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

export default function AdminDoctors({ clinicTz }: AdminDoctorsProps) {
    const [searchInput, setSearchInput] = useState('');
    const debouncedQuery = useDebouncedValue(searchInput.trim(), 150);
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [createOpen, setCreateOpen] = useState(false);
    const [editing, setEditing] = useState<Doctor | null>(null);

    useEffect(() => {
        setPage(1);
    }, [debouncedQuery]);

    const doctorsQuery = useQuery({
        queryKey: ['admin', 'doctors', { q: debouncedQuery, page, per_page: perPage }],
        queryFn: ({ signal }) => {
            const params = new URLSearchParams();
            if (debouncedQuery) params.set('q', debouncedQuery);
            params.set('page', String(page));
            params.set('per_page', String(perPage));
            return api<PaginatedResponse<Doctor>>(`/admin/data/doctors?${params.toString()}`, { signal });
        },
        placeholderData: keepPreviousData,
    });

    const rows = doctorsQuery.data?.data ?? [];
    const meta = doctorsQuery.data?.meta;
    const hasSearch = Boolean(searchInput.trim());

    return (
        <>
            <Head title="Doctors — Admin — Clinic Booking" />
            <AdminLayout
                title="Doctors"
                description="Manage clinic doctors and their daily working hours."
                clinicTz={clinicTz}
                actions={
                    <Button variant="primary" onClick={() => setCreateOpen(true)}>
                        Add doctor
                    </Button>
                }
            >
                <div className="space-y-4">
                    <Card className="p-4 sm:p-5">
                        <SearchInput
                            label="Search doctors"
                            value={searchInput}
                            onChange={setSearchInput}
                            placeholder="Search by doctor name"
                            className="max-w-md"
                        />
                    </Card>

                    {doctorsQuery.isPending ? (
                        <Card className="p-6" aria-busy="true">
                            <div role="status" className="space-y-3">
                                <p className="text-sm font-medium text-slate-600">Loading doctors…</p>
                                <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
                                <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
                            </div>
                        </Card>
                    ) : doctorsQuery.isError ? (
                        <ErrorState
                            title="Could not load doctors"
                            message={
                                doctorsQuery.error instanceof ApiError
                                    ? doctorsQuery.error.message
                                    : 'Unable to load doctors right now.'
                            }
                            onRetry={() => void doctorsQuery.refetch()}
                        />
                    ) : rows.length === 0 ? (
                        <EmptyState
                            title="No doctors found"
                            description={hasSearch ? 'No doctors match your search.' : 'Add a doctor to get started.'}
                            action={
                                hasSearch ? (
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => {
                                            setSearchInput('');
                                            setPage(1);
                                        }}
                                    >
                                        Clear search
                                    </Button>
                                ) : (
                                    <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
                                        Add doctor
                                    </Button>
                                )
                            }
                        />
                    ) : (
                        <Card className="overflow-hidden">
                            <Table>
                                <TableHead>
                                    <tr>
                                        <Th>Name</Th>
                                        <Th>Working hours</Th>
                                        <Th>Account</Th>
                                        <Th className="text-right">Actions</Th>
                                    </tr>
                                </TableHead>
                                <TableBody>
                                    {rows.map((doctor) => (
                                        <TableRow key={doctor.id}>
                                            <Td className="font-medium text-slate-900">{doctor.name}</Td>
                                            <Td className="tabular-nums">
                                                {doctor.start_working_hour} – {doctor.end_working_hour}
                                            </Td>
                                            <Td>
                                                <Badge variant={doctor.user_id ? 'sky' : 'neutral'}>
                                                    {doctor.user_id ? 'Linked' : 'Profile only'}
                                                </Badge>
                                            </Td>
                                            <Td className="text-right">
                                                <Button
                                                    variant="secondary"
                                                    size="sm"
                                                    onClick={() => setEditing(doctor)}
                                                >
                                                    Edit
                                                </Button>
                                            </Td>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                            {meta && (
                                <Pagination
                                    meta={meta}
                                    onPageChange={setPage}
                                    onPerPageChange={(nextPerPage) => {
                                        setPerPage(nextPerPage);
                                        setPage(1);
                                    }}
                                />
                            )}
                        </Card>
                    )}
                </div>

                <CreateDoctorDialog open={createOpen} onClose={() => setCreateOpen(false)} />
                <EditDoctorDialog doctor={editing} onClose={() => setEditing(null)} />
            </AdminLayout>
        </>
    );
}
