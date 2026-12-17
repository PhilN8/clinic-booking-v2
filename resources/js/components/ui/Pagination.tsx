import { useId } from 'react';

import { type PaginationMeta } from '@/types/clinic';

import { Button } from './Button';

interface PaginationProps {
    meta: PaginationMeta;
    onPageChange: (page: number) => void;
    onPerPageChange: (perPage: number) => void;
    perPageOptions?: number[];
}

export function Pagination({ meta, onPageChange, onPerPageChange, perPageOptions = [10, 25, 50] }: PaginationProps) {
    const perPageId = useId();
    const start = meta.total === 0 ? 0 : (meta.current_page - 1) * meta.per_page + 1;
    const end = Math.min(meta.total, meta.current_page * meta.per_page);

    return (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-white px-4 py-3 sm:px-5">
            <p className="text-xs text-slate-600 tabular-nums">
                Showing <span className="font-medium text-slate-900">{start}</span>–
                <span className="font-medium text-slate-900">{end}</span> of{' '}
                <span className="font-medium text-slate-900">{meta.total}</span>
            </p>

            <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                    <label htmlFor={perPageId} className="text-xs font-medium text-slate-600">
                        Rows per page
                    </label>
                    <select
                        id={perPageId}
                        value={meta.per_page}
                        onChange={(event) => onPerPageChange(Number(event.target.value))}
                        className="min-h-11 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-900 tabular-nums focus:border-sky-600 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none sm:min-h-8"
                    >
                        {perPageOptions.map((option) => (
                            <option key={option} value={option}>
                                {option}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="flex items-center gap-2">
                    <Button
                        variant="secondary"
                        size="sm"
                        disabled={meta.current_page <= 1}
                        onClick={() => onPageChange(meta.current_page - 1)}
                    >
                        Previous
                    </Button>
                    <span className="text-xs text-slate-600 tabular-nums">
                        Page {meta.current_page} of {meta.last_page}
                    </span>
                    <Button
                        variant="secondary"
                        size="sm"
                        disabled={meta.current_page >= meta.last_page}
                        onClick={() => onPageChange(meta.current_page + 1)}
                    >
                        Next
                    </Button>
                </div>
            </div>
        </div>
    );
}
