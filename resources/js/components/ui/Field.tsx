import { type ReactNode } from 'react';

interface FieldProps {
    label: string;
    htmlFor: string;
    hint?: string;
    error?: string;
    children: ReactNode;
}

export function Field({ label, htmlFor, hint, error, children }: FieldProps) {
    return (
        <div>
            <label htmlFor={htmlFor} className="block text-xs font-medium text-slate-700">
                {label}
            </label>
            {children}
            {hint && !error && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
            {error && (
                <p role="alert" className="mt-1 text-xs font-medium text-red-700">
                    {error}
                </p>
            )}
        </div>
    );
}
