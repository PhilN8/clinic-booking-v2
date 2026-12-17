import { type ReactNode } from 'react';

export function Table({ children }: { children: ReactNode }) {
    return (
        <div className="max-h-[70vh] overflow-auto overscroll-contain">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">{children}</table>
        </div>
    );
}

export function TableHead({ children }: { children: ReactNode }) {
    return (
        <thead className="sticky top-0 z-10 bg-slate-50 text-xs font-semibold tracking-wide text-slate-600 uppercase">
            {children}
        </thead>
    );
}

export function TableBody({ children }: { children: ReactNode }) {
    return <tbody className="divide-y divide-slate-200 bg-white">{children}</tbody>;
}

export function TableRow({ children, className = '' }: { children: ReactNode; className?: string }) {
    return (
        <tr
            className={`transition-colors hover:bg-slate-50/70 focus-within:bg-slate-50/70 focus-visible:bg-slate-50/70 ${className}`}
        >
            {children}
        </tr>
    );
}

export function Th({ children, className = '' }: { children: ReactNode; className?: string }) {
    return <th className={`px-4 py-3 whitespace-nowrap sm:px-5 ${className}`}>{children}</th>;
}

export function Td({ children, className = '' }: { children: ReactNode; className?: string }) {
    return <td className={`px-4 py-3.5 text-slate-700 sm:px-5 ${className}`}>{children}</td>;
}
