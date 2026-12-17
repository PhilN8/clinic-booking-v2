import { type ReactNode } from 'react';

import { Button } from './Button';

interface ErrorStateProps {
    title?: string;
    message: string;
    onRetry?: () => void;
}

export function ErrorState({ title = 'Unable to load data', message, onRetry }: ErrorStateProps) {
    return (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <p className="font-semibold">{title}</p>
                    <p className="mt-0.5 text-red-800">{message}</p>
                </div>
                {onRetry && (
                    <Button variant="secondary" size="sm" onClick={onRetry}>
                        Retry
                    </Button>
                )}
            </div>
        </div>
    );
}

export function FormError({ children }: { children: ReactNode }) {
    return (
        <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
        >
            {children}
        </div>
    );
}
