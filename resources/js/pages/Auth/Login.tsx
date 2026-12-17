import { Head, Link, useForm } from '@inertiajs/react';
import { type SubmitEvent } from 'react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import ClinicLayout from '@/layouts/ClinicLayout';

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

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        form.post('/login');
    };

    return (
        <>
            <Head title="Log in — Clinic Booking" />
            <ClinicLayout>
                <Card className="mx-auto max-w-md p-6">
                    <h1 className="text-xl font-semibold tracking-tight text-slate-900">Log in</h1>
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
                            <Button
                                variant="secondary"
                                size="sm"
                                className="mt-3"
                                onClick={() =>
                                    form.setData({
                                        ...form.data,
                                        email: demoPatient.email,
                                        password: demoPatient.password,
                                    })
                                }
                            >
                                Fill demo login
                            </Button>
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                        <Field label="Email" htmlFor="email" error={form.errors.email}>
                            <Input
                                id="email"
                                type="email"
                                required
                                autoComplete="email"
                                value={form.data.email}
                                onChange={(event) => form.setData('email', event.target.value)}
                                invalid={Boolean(form.errors.email)}
                            />
                        </Field>

                        <Field label="Password" htmlFor="password" error={form.errors.password}>
                            <Input
                                id="password"
                                type="password"
                                required
                                autoComplete="current-password"
                                value={form.data.password}
                                onChange={(event) => form.setData('password', event.target.value)}
                                invalid={Boolean(form.errors.password)}
                            />
                        </Field>

                        <label htmlFor="remember" className="flex min-h-11 items-center gap-2.5 text-sm text-slate-700">
                            <input
                                id="remember"
                                type="checkbox"
                                checked={form.data.remember}
                                onChange={(event) => form.setData('remember', event.target.checked)}
                                className="h-4 w-4 rounded border-slate-300 text-sky-700 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                            />
                            <span>Remember me</span>
                        </label>

                        <Button type="submit" variant="primary" className="w-full" disabled={form.processing}>
                            {form.processing ? 'Signing in…' : 'Log in'}
                        </Button>
                    </form>

                    <p className="mt-4 text-center text-sm text-slate-600">
                        Don&apos;t have an account?{' '}
                        <Link
                            href="/register"
                            className="rounded-sm font-medium text-sky-700 hover:text-sky-800 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                        >
                            Register as a patient
                        </Link>
                    </p>
                </Card>
            </ClinicLayout>
        </>
    );
}
