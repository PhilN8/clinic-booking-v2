import { buttonClassName } from '@/components/ui/Button';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function Error({ error }: Props) {
    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12 text-slate-900">
            <main className="w-full max-w-md rounded-2xl border border-slate-200 bg-white px-6 py-8 text-center shadow-xs">
                <p className="text-sm font-semibold tracking-wide text-sky-700 uppercase">Error {error.status}</p>
                <h1 className="mt-2 text-xl font-semibold tracking-tight text-slate-900">{error.message}</h1>
                <p className="mt-2 text-sm text-slate-600">Return to the home page to continue booking.</p>
                <a href="/" className={buttonClassName('primary', 'md', 'mt-5')}>
                    Go home
                </a>
            </main>
        </div>
    );
}
