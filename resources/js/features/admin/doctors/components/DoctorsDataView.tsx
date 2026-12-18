import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { ApiError } from '@/lib/api';
import { type Doctor, type PaginationMeta } from '@/types/clinic';
import { DoctorsTable } from './DoctorsTable';

function DoctorsSkeleton() {
    return (
        <Card className="p-6" aria-busy="true">
            <div role="status" className="space-y-3">
                <p className="text-sm font-medium text-slate-600">Loading doctors…</p>
                {Array.from({ length: 2 }, (_, index) => (
                    <div key={index} className="h-10 animate-pulse rounded-lg bg-slate-100" />
                ))}
            </div>
        </Card>
    );
}

function DoctorsError({ message, onRetry }: { message: string; onRetry: () => void }) {
    return <ErrorState title="Could not load doctors" message={message} onRetry={onRetry} />;
}

function DoctorsEmpty({ hasSearch, onAddDoctor }: { hasSearch: boolean; onAddDoctor: () => void }) {
    return (
        <EmptyState
            title="No doctors found"
            description={hasSearch ? 'No doctors match your search.' : 'Add a doctor to get started.'}
            action={
                <Button variant="primary" size="sm" onClick={onAddDoctor}>
                    Add doctor
                </Button>
            }
        />
    );
}

interface DoctorsDataViewProps {
    isPending: boolean;
    isError: boolean;
    error: unknown;
    refetch: () => void;
    rows: Doctor[];
    meta?: PaginationMeta;
    hasSearch: boolean;
    onAddDoctor: () => void;
    onEdit: (doctor: Doctor) => void;
    onPageChange: (page: number) => void;
    onPerPageChange: (perPage: number) => void;
}

export function DoctorsDataView({
    isPending,
    isError,
    error,
    refetch,
    rows,
    meta,
    hasSearch,
    onAddDoctor,
    onEdit,
    onPageChange,
    onPerPageChange,
}: DoctorsDataViewProps) {
    if (isPending) {
        return <DoctorsSkeleton />;
    }
    if (isError) {
        return (
            <DoctorsError
                message={error instanceof ApiError ? error.message : 'Unable to load doctors right now.'}
                onRetry={refetch}
            />
        );
    }
    if (rows.length === 0) {
        return <DoctorsEmpty hasSearch={hasSearch} onAddDoctor={onAddDoctor} />;
    }
    return (
        <DoctorsTable
            rows={rows}
            meta={meta}
            onEdit={onEdit}
            onPageChange={onPageChange}
            onPerPageChange={onPerPageChange}
        />
    );
}
