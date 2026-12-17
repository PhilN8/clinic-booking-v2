import { useId } from 'react';

import { CloseIcon } from './Icon';

interface SearchInputProps {
    label: string;
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    className?: string;
}

export function SearchInput({ label, value, onChange, placeholder = 'Search...', className = '' }: SearchInputProps) {
    const id = useId();

    return (
        <div className={className}>
            <label htmlFor={id} className="block text-xs font-medium text-slate-700">
                {label}
            </label>
            <div className="relative mt-1">
                <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                >
                    <path
                        fillRule="evenodd"
                        d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
                        clipRule="evenodd"
                    />
                </svg>
                <input
                    id={id}
                    type="search"
                    value={value}
                    onChange={(event) => onChange(event.target.value)}
                    placeholder={placeholder}
                    className="min-h-11 w-full rounded-lg border border-slate-300 bg-white py-2 pr-12 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-600 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none sm:min-h-10"
                />
                {value && (
                    <button
                        type="button"
                        onClick={() => onChange('')}
                        aria-label={`Clear ${label.toLowerCase()}`}
                        className="absolute top-1/2 right-0 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                    >
                        <CloseIcon className="h-4 w-4" />
                    </button>
                )}
            </div>
        </div>
    );
}
