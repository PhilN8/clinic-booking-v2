import { Head, Link, useForm } from '@inertiajs/react';
import { type SubmitEvent } from 'react';

import ClinicLayout from '../../layouts/ClinicLayout';

interface LoginProps {
    demoPatient?: {
        email: string;
        password: string;
    };
}

export default function Login({ demoPatient }: LoginProps) {
    const form = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const handleSubmit = (e: SubmitEvent<HTMLFormElement>) => {
        e.preventDefault();
        form.post('/login');
    };

    return (
        <>
            <Head title="Log in — Clinic Booking" />
            <ClinicLayout>
                <div className="mx-auto max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                    <h1 className="text-xl font-semibold text-slate-900">Log in</h1>
                    <p className="mt-1 text-sm text-slate-600">
                        Sign in to manage your appointments or clinic schedule.
                    </p>

                    {demoPatient && (
                        <div className="mt-5 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-slate-700">
                            <h2 className="font-semibold text-slate-900">Demo patient account</h2>
                            <p className="mt-2">
                                Email: <code className="font-medium">{demoPatient.email}</code>
                            </p>
                            <p className="mt-1">
                                Password: <code className="font-medium">{demoPatient.password}</code>
                            </p>
                            <button
                                type="button"
                                onClick={() =>
                                    form.setData({
                                        ...form.data,
                                        email: demoPatient.email,
                                        password: demoPatient.password,
                                    })
                                }
                                className="mt-3 rounded-md border border-sky-300 bg-white px-3 py-1.5 text-xs font-medium text-sky-800 hover:bg-sky-100"
                            >
                                Fill demo login
                            </button>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                        <div>
                            <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                                Email
                            </label>
                            <input
                                id="email"
                                type="email"
                                required
                                value={form.data.email}
                                onChange={(e) => form.setData('email', e.target.value)}
                                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                            />
                            {form.errors.email && <p className="mt-1 text-xs text-red-600">{form.errors.email}</p>}
                        </div>

                        <div>
                            <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                                Password
                            </label>
                            <input
                                id="password"
                                type="password"
                                required
                                value={form.data.password}
                                onChange={(e) => form.setData('password', e.target.value)}
                                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                            />
                            {form.errors.password && (
                                <p className="mt-1 text-xs text-red-600">{form.errors.password}</p>
                            )}
                        </div>

                        <label className="flex items-center gap-2 text-sm text-slate-600">
                            <input
                                type="checkbox"
                                checked={form.data.remember}
                                onChange={(e) => form.setData('remember', e.target.checked)}
                                className="rounded border-slate-300 text-sky-700 focus:ring-sky-600"
                            />
                            Remember me
                        </label>

                        <button
                            type="submit"
                            disabled={form.processing}
                            className="w-full rounded-lg bg-sky-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-sky-800 disabled:opacity-50"
                        >
                            {form.processing ? 'Signing in…' : 'Log in'}
                        </button>
                    </form>

                    <p className="mt-4 text-center text-sm text-slate-600">
                        Don&apos;t have an account?{' '}
                        <Link href="/register" className="font-medium text-sky-700 hover:text-sky-800">
                            Register as a patient
                        </Link>
                    </p>
                </div>
            </ClinicLayout>
        </>
    );
}
