import { Head } from '@inertiajs/react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type SubmitEvent, useEffect, useId, useState } from 'react';

import { Badge, type BadgeVariant } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState, FormError } from '@/components/ui/ErrorState';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Input';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TableBody, TableHead, TableRow, Td, Th } from '@/components/ui/Table';
import { useToast } from '@/components/ui/Toast';
import AdminLayout from '@/layouts/AdminLayout';
import { ApiError, api } from '@/lib/api';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { UsersFilters } from '@/features/admin/users/components/UsersFilters';
import { type ManagedUser } from '@/features/admin/users/types';
import { type PaginatedResponse, type UserRole } from '@/types/clinic';

interface AdminUsersProps {
    todayDate: string;
    maxBookingDate: string;
    maxBookingDays: number;
    clinicTz: string;
}

const userTableColumns: { key: string; label: string; className?: string }[] = [
    { key: 'name', label: 'Name' },
    { key: 'email', label: 'Email' },
    { key: 'role', label: 'Role' },
    { key: 'actions', label: 'Actions', className: 'text-right' },
];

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
                {formError && <FormError>{formError}</FormError>}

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

function UsersSkeleton() {
    return (
        <Card className="p-6" aria-busy="true">
            <div role="status" className="space-y-3">
                <p className="text-sm font-medium text-slate-600">Loading users…</p>
                {Array.from({ length: 2 }, (_, index) => (
                    <div key={index} className="h-10 animate-pulse rounded-lg bg-slate-100" />
                ))}
            </div>
        </Card>
    );
}

function UsersError({ message, onRetry }: { message: string; onRetry: () => void }) {
    return <ErrorState title="Could not load users" message={message} onRetry={onRetry} />;
}

function UsersEmpty({ hasFilters, onClearFilters }: { hasFilters: boolean; onClearFilters: () => void }) {
    return (
        <EmptyState
            title="No users found"
            description={hasFilters ? 'No users match your search or role filter.' : 'No accounts yet.'}
            action={
                hasFilters ? (
                    <Button variant="secondary" size="sm" onClick={onClearFilters}>
                        Clear filters
                    </Button>
                ) : undefined
            }
        />
    );
}

function UsersTable({
    rows,
    meta,
    onEdit,
    onPageChange,
    onPerPageChange,
}: {
    rows: ManagedUser[];
    meta?: PaginatedResponse<ManagedUser>['meta'];
    onEdit: (user: ManagedUser) => void;
    onPageChange: (page: number) => void;
    onPerPageChange: (perPage: number) => void;
}) {
    return (
        <Card className="overflow-hidden">
            <Table>
                <TableHead>
                    <tr>
                        {userTableColumns.map((column) => (
                            <Th key={column.key} className={column.className}>
                                {column.label}
                            </Th>
                        ))}
                    </tr>
                </TableHead>
                <TableBody>
                    {rows.map((user) => (
                        <TableRow key={user.id}>
                            <Td className="font-medium text-slate-900">{user.name}</Td>
                            <Td className="text-slate-600">{user.email}</Td>
                            <Td>
                                <Badge variant={roleBadgeVariants[user.role]}>{roleLabels[user.role]}</Badge>
                            </Td>
                            <Td className="text-right">
                                <Button variant="secondary" size="sm" onClick={() => onEdit(user)}>
                                    Change role
                                </Button>
                            </Td>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            {meta && <Pagination meta={meta} onPageChange={onPageChange} onPerPageChange={onPerPageChange} />}
        </Card>
    );
}

interface UsersDataViewProps {
    isPending: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => void;
    rows: ManagedUser[];
    meta?: PaginatedResponse<ManagedUser>['meta'];
    hasFilters: boolean;
    onClearFilters: () => void;
    onEdit: (user: ManagedUser) => void;
    onPageChange: (page: number) => void;
    onPerPageChange: (perPage: number) => void;
}

function UsersDataView({
    isPending,
    isError,
    error,
    refetch,
    rows,
    meta,
    hasFilters,
    onClearFilters,
    onEdit,
    onPageChange,
    onPerPageChange,
}: UsersDataViewProps) {
    if (isPending) {
        return <UsersSkeleton />;
    }
    if (isError) {
        return (
            <UsersError
                message={error instanceof ApiError ? error.message : 'Unable to load users right now.'}
                onRetry={refetch}
            />
        );
    }
    if (rows.length === 0) {
        return <UsersEmpty hasFilters={hasFilters} onClearFilters={onClearFilters} />;
    }
    return (
        <UsersTable
            rows={rows}
            meta={meta}
            onEdit={onEdit}
            onPageChange={onPageChange}
            onPerPageChange={onPerPageChange}
        />
    );
}

export default function AdminUsers({ clinicTz }: AdminUsersProps) {
    const [searchInput, setSearchInput] = useState('');
    const debouncedQuery = useDebouncedValue(searchInput.trim(), 150);
    const [roleFilter, setRoleFilter] = useState<UserRole | ''>('');
    const [page, setPage] = useState(1);
    const [perPage, setPerPage] = useState(10);
    const [editing, setEditing] = useState<ManagedUser | null>(null);

    useEffect(() => {
        setPage(1);
    }, [debouncedQuery]);

    useEffect(() => {
        setPage(1);
    }, [roleFilter]);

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
                    <UsersFilters
                        searchInput={searchInput}
                        setSearchInput={setSearchInput}
                        roleFilter={roleFilter}
                        setRoleFilter={setRoleFilter}
                        onClearFilters={clearFilters}
                        hasFilters={hasFilters}
                    />

                    <UsersDataView
                        isPending={usersQuery.isPending}
                        isError={usersQuery.isError}
                        error={usersQuery.error}
                        refetch={() => void usersQuery.refetch()}
                        rows={rows}
                        meta={meta}
                        hasFilters={hasFilters}
                        onClearFilters={clearFilters}
                        onEdit={(user) => setEditing(user)}
                        onPageChange={setPage}
                        onPerPageChange={(nextPerPage) => {
                            setPerPage(nextPerPage);
                            setPage(1);
                        }}
                    />
                </div>

                <ChangeRoleDialog key={editing?.id ?? 'none'} user={editing} onClose={() => setEditing(null)} />
            </AdminLayout>
        </>
    );
}
