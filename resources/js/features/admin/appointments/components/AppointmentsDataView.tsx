import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ApiError } from '@/lib/api';
import { type PaginationMeta } from '@/types/clinic';
import { type AdminAppointmentRow } from '../types';
import { AppointmentsTable } from './AppointmentsTable';

function AppointmentsSkeleton() {
    return (
        <Card className="p-6" aria-busy="true">
            <div role="status" className="space-y-3">
                <p className="text-sm font-medium text-slate-600">Loading appointments…</p>
                {Array.from({ length: 3 }, (_, index) => (
                    <div key={index} className="h-10 animate-pulse rounded-lg bg-slate-100" />
                ))}
            </div>
        </Card>
    );
}

function AppointmentsError({ message, onRetry }: { message: string; onRetry: () => void }) {
    return <ErrorState title="Could not load appointments" message={message} onRetry={onRetry} />;
}

function AppointmentsEmpty({
    hasActiveFilters,
    onClearFilters,
}: {
    hasActiveFilters: boolean;
    onClearFilters: () => void;
}) {
    return (
        <EmptyState
            title="No appointments found"
            description={
                hasActiveFilters
                    ? 'No appointments match the current search or filters.'
                    : 'There are no appointments recorded yet.'
            }
            action={
                hasActiveFilters ? (
                    <Button variant="secondary" size="sm" onClick={onClearFilters}>
                        Clear filters
                    </Button>
                ) : undefined
            }
        />
    );
}

interface AppointmentsDataViewProps {
    isPending: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => void;
    rows: AdminAppointmentRow[];
    meta?: PaginationMeta;
    hasActiveFilters: boolean;
    onClearFilters: () => void;
    onReschedule: (row: AdminAppointmentRow) => void;
    onCancel: (row: AdminAppointmentRow) => void;
    onPageChange: (page: number) => void;
    onPerPageChange: (perPage: number) => void;
}

export function AppointmentsDataView({
    isPending,
    isError,
    error,
    refetch,
    rows,
    meta,
    hasActiveFilters,
    onClearFilters,
    onReschedule,
    onCancel,
    onPageChange,
    onPerPageChange,
}: AppointmentsDataViewProps) {
    if (isPending) {
        return <AppointmentsSkeleton />;
    }
    if (isError) {
        return (
            <AppointmentsError
                message={error instanceof ApiError ? error.message : 'Unable to load appointments right now.'}
                onRetry={refetch}
            />
        );
    }
    if (rows.length === 0) {
        return <AppointmentsEmpty hasActiveFilters={hasActiveFilters} onClearFilters={onClearFilters} />;
    }
    return (
        <AppointmentsTable
            rows={rows}
            meta={meta}
            onReschedule={onReschedule}
            onCancel={onCancel}
            onPageChange={onPageChange}
            onPerPageChange={onPerPageChange}
        />
    );
}
