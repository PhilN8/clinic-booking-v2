import { type ReactNode, createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';

import { CloseIcon } from './Icon';

export type ToastVariant = 'success' | 'error';

export interface ToastItem {
    id: number;
    variant: ToastVariant;
    message: string;
}

interface ToastContextValue {
    success: (message: string) => void;
    error: (message: string) => void;
    dismiss: (id: number) => void;
}

const noop = () => {};

const ToastContext = createContext<ToastContextValue>({
    success: noop,
    error: noop,
    dismiss: noop,
});

export function ToastProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<ToastItem[]>([]);
    const nextId = useRef(1);

    const dismiss = useCallback((id: number) => {
        setToasts((current) => current.filter((item) => item.id !== id));
    }, []);

    const push = useCallback(
        (variant: ToastVariant, message: string) => {
            const id = nextId.current++;
            setToasts((current) => [...current, { id, variant, message }]);
            window.setTimeout(() => {
                dismiss(id);
            }, 4500);
        },
        [dismiss],
    );

    const value = useMemo<ToastContextValue>(
        () => ({
            success: (message: string) => push('success', message),
            error: (message: string) => push('error', message),
            dismiss,
        }),
        [push, dismiss],
    );

    return (
        <ToastContext.Provider value={value}>
            {children}
            <div
                aria-live="polite"
                aria-label="Notifications"
                className="pointer-events-none fixed right-4 bottom-4 left-4 z-50 flex flex-col gap-2 sm:left-auto sm:w-full sm:max-w-sm"
            >
                {toasts.map((item) => (
                    <div
                        key={item.id}
                        role={item.variant === 'error' ? 'alert' : 'status'}
                        className={`pointer-events-auto flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm font-medium shadow-md transition-opacity duration-150 ${
                            item.variant === 'error'
                                ? 'border-red-200 bg-red-50 text-red-900'
                                : 'border-sky-200 bg-white text-slate-900'
                        }`}
                    >
                        <span>{item.message}</span>
                        <button
                            type="button"
                            onClick={() => dismiss(item.id)}
                            aria-label="Dismiss notification"
                            className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none sm:min-h-8 sm:min-w-8"
                        >
                            <CloseIcon className="h-4 w-4" />
                        </button>
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
}

export function useToast(): ToastContextValue {
    return useContext(ToastContext);
}
