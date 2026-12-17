import { Head } from '@inertiajs/react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useEffect, useId, useState } from 'react';

import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { SearchInput } from '@/components/ui/SearchInput';
import { Table, TableBody, TableHead, TableRow, Td, Th } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import AdminLayout from '@/layouts/AdminLayout';
import { ApiError, api } from '@/lib/api';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { type ManagedUser, type PaginatedResponse, type UserRole } from '@/types/clinic';

interface AdminUsersProps {
    todayDate: string;
    maxBookingDate: string;
    maxBookingDays: number;
    clinicTz: string;
}

const roleLabels: Record<UserRole, string> = {
    admin: 'Admin',
    doctor: 'Doctor',
    patient: 'Patient',
};

const roleBadgeVariants: Record<UserRole, BadgeVariant> = {
    admin: 'amber',
    doctor: 'sky',
    patient: 'emerald',
};

function ChangeRoleDialog({ user, onClose }: { user: ManagedUser | null; onClose: () => void }) {
    const queryClient = useQueryClient();
    const toast = useToast();
    const roleId = useId();

    const [role, setRole] = useState<UserRole>(user?.role ?? 'patient');
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
        if (user) {
            setRole(user.role);
            setFormError(null);
        }
    }, [user]);

    const updateMutation = useMutation({
        mutationFn: (payload: { id: number; role: UserRole }) =>
            api<ManagedUser>(`/admin/data/users/${payload.id}/role`, {
                method: 'PATCH',
                body: { role: payload.role },
            }),
        onSuccess: (updated) => {
            toast.success(`Role updated: ${updated.name} is now ${roleLabels[updated.role]}.`);
            void queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
            onClose();
        },
        onError: (error) => {
            const message = error instanceof ApiError ? error.message : 'Could not update role.';
            setFormError(message);
            toast.error(message);
        },
    });

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (!user || updateMutation.isPending) return;
        setFormError(null);
        updateMutation.mutate({ id: user.id, role });
    };

    return (
        <Dialog
            open={user !== null}
            onClose={onClose}
            title="Change role"
            description={user ? `Update access for ${user.name} (${user.email}).` : undefined}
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

                <Field
                    label="New role"
                    htmlFor={roleId}
                    hint="Changing a role changes which screens and actions this account can use."
                >
                    <Select
                        id={roleId}
                        value={role}
                        onChange={(event) => setRole(event.target.value as UserRole)}
                        disabled={updateMutation.isPending}
                    >
                        <option value="patient">Patient</option>
                        <option value="doctor">Doctor</option>
                        <option value="admin">Admin</option>
                    </Select>
                </Field>

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                    <Button variant="secondary" onClick={onClose} disabled={updateMutation.isPending}>
                        Cancel
                    </Button>
                    <Button
                        type="submit"
                        variant="primary"
                        disabled={updateMutation.isPending || !user || role === user.role}
                    >
                        {updateMutation.isPending ? 'Saving…' : 'Save role'}
                    </Button>
                </div>
            </form>
        </Dialog>
    );
}

export default function AdminUsers({ clinicTz }: AdminUsersProps) {
    const roleFilterId = useId();
    const [searchInput, setSearchInput] = useState('');
    const debouncedQuery = useDebouncedValue(searchInput.trim(), 150);
    const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [editing, setEditing] = useState<ManagedUser | null>(null);

    useEffect(() => {
        setPage(1);
    }, [debouncedQuery]);

    const usersQuery = useQuery({
        queryKey: ['admin', 'users', { q: debouncedQuery, role: roleFilter, page, per_page: perPage }],
        queryFn: ({ signal }) => {
            const params = new URLSearchParams();
            if (debouncedQuery) params.set('q', debouncedQuery);
            if (roleFilter) params.set('role', roleFilter);
            params.set('page', String(page));
            params.set('per_page', String(perPage));
            return api<PaginatedResponse<ManagedUser>>(`/admin/data/users?${params.toString()}`, { signal });
        },
        placeholderData: keepPreviousData,
    });

    const rows = usersQuery.data?.data ?? [];
    const meta = usersQuery.data?.meta;
    const hasFilters = Boolean(searchInput.trim()) || roleFilter !== '';

    const clearFilters = () => {
        setSearchInput('');
        setRoleFilter('');
        setPage(1);
    };

    return (
        <>
            <Head title="Users — Admin — Clinic Booking" />
            <AdminLayout title="Users" description="Find accounts and maintain access roles." clinicTz={clinicTz}>
                <div className="space-y-4">
                    <Card className="p-4 sm:p-5">
                        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto] sm:items-end">
                            <SearchInput
                                label="Search users"
                                value={searchInput}
                                onChange={setSearchInput}
                                placeholder="Search by name or email"
                            />

                            <Field label="Filter by role" htmlFor={roleFilterId}>
                                <Select
                                    id={roleFilterId}
                                    value={roleFilter}
                                    onChange={(event) => {
                                        setRoleFilter(event.target.value as UserRole | '');
                                        setPage(1);
                                    }}
                                >
                                    <option value="">All roles</option>
                                    <option value="admin">Admin</option>
                                    <option value="doctor">Doctor</option>
                                    <option value="patient">Patient</option>
                                </Select>
                            </Field>

                            {hasFilters && (
                                <Button variant="secondary" onClick={clearFilters}>
                                    Clear filters
                                </Button>
                            )}
                        </div>
                    </Card>

                    {usersQuery.isPending ? (
                        <Card className="p-6" aria-busy="true">
                            <div role="status" className="space-y-3">
                                <p className="text-sm font-medium text-slate-600">Loading users…</p>
                                <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
                                <div className="h-10 animate-pulse rounded-lg bg-slate-100" />
                            </div>
                        </Card>
                    ) : usersQuery.isError ? (
                        <ErrorState
                            title="Could not load users"
                            message={
                                usersQuery.error instanceof ApiError
                                    ? usersQuery.error.message
                                    : 'Unable to load users right now.'
                            }
                            onRetry={() => void usersQuery.refetch()}
                        />
                    ) : rows.length === 0 ? (
                        <EmptyState
                            title="No users found"
                            description={hasFilters ? 'No users match your search or role filter.' : 'No accounts yet.'}
                            action={
                                hasFilters ? (
                                    <Button variant="secondary" size="sm" onClick={clearFilters}>
                                        Clear filters
                                    </Button>
                                ) : undefined
                            }
                        />
                    ) : (
                        <Card className="overflow-hidden">
                            <Table>
                                <TableHead>
                                    <tr>
                                        <Th>Name</Th>
                                        <Th>Email</Th>
                                        <Th>Role</Th>
                                        <Th className="text-right">Actions</Th>
                                    </tr>
                                </TableHead>
                                <TableBody>
                                    {rows.map((user) => (
                                        <TableRow key={user.id}>
                                            <Td className="font-medium text-slate-900">{user.name}</Td>
                                            <Td className="text-slate-600">{user.email}</Td>
                                            <Td>
                                                <Badge variant={roleBadgeVariants[user.role]}>
                                                    {roleLabels[user.role]}
                                                </Badge>
                                            </Td>
                                            <Td className="text-right">
                                                <Button variant="secondary" size="sm" onClick={() => setEditing(user)}>
                                                    Change role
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

                <ChangeRoleDialog user={editing} onClose={() => setEditing(null)} />
            </AdminLayout>
        </>
    );
}
