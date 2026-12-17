import { type InputHTMLAttributes, type SelectHTMLAttributes, forwardRef } from 'react';

const controlBaseClassName =
    'mt-1 min-h-11 w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none disabled:bg-slate-50 disabled:text-slate-500 sm:min-h-10';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
    invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(({ invalid = false, className = '', ...rest }, ref) => (
    <input
        ref={ref}
        aria-invalid={invalid || undefined}
        className={`${controlBaseClassName} ${invalid ? 'border-red-400' : 'border-slate-300'} ${className}`}
        {...rest}
    />
));

Input.displayName = 'Input';

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
    invalid?: boolean;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
    ({ invalid = false, className = '', children, ...rest }, ref) => (
        <select
            ref={ref}
            aria-invalid={invalid || undefined}
            className={`${controlBaseClassName} ${invalid ? 'border-red-400' : 'border-slate-300'} ${className}`}
            {...rest}
        >
            {children}
        </select>
    ),
);

Select.displayName = 'Select';
