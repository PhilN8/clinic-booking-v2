import { Head, Link, useForm } from '@inertiajs/react';
import { type SubmitEvent } from 'react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import ClinicLayout from '@/layouts/ClinicLayout';

export default function Register() {
    const form = useForm({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();
        form.post('/register');
    };

    return (
        <>
            <Head title="Register — Clinic Booking" />
            <ClinicLayout>
                <Card className="mx-auto max-w-md p-6">
                    <h1 className="text-xl font-semibold tracking-tight text-slate-900">Create a patient account</h1>
                    <p className="mt-1 text-sm text-slate-600">
                        Book up to 30 days ahead, get email confirmations, and manage your appointments online.
                    </p>

                    <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                        <Field label="Full name" htmlFor="name" error={form.errors.name}>
                            <Input
                                id="name"
                                type="text"
                                required
                                autoComplete="name"
                                value={form.data.name}
                                onChange={(event) => form.setData('name', event.target.value)}
                                invalid={Boolean(form.errors.name)}
                            />
                        </Field>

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

                        <Field
                            label="Password"
                            htmlFor="password"
                            hint="Use at least 8 characters."
                            error={form.errors.password}
                        >
                            <Input
                                id="password"
                                type="password"
                                required
                                autoComplete="new-password"
                                value={form.data.password}
                                onChange={(event) => form.setData('password', event.target.value)}
                                invalid={Boolean(form.errors.password)}
                            />
                        </Field>

                        <Field
                            label="Confirm password"
                            htmlFor="password_confirmation"
                            error={form.errors.password_confirmation}
                        >
                            <Input
                                id="password_confirmation"
                                type="password"
                                required
                                autoComplete="new-password"
                                value={form.data.password_confirmation}
                                onChange={(event) => form.setData('password_confirmation', event.target.value)}
                                invalid={Boolean(form.errors.password_confirmation)}
                            />
                        </Field>

                        <Button type="submit" variant="primary" className="w-full" disabled={form.processing}>
                            {form.processing ? 'Creating account…' : 'Create account'}
                        </Button>
                    </form>

                    <p className="mt-4 text-center text-sm text-slate-600">
                        Already have an account?{' '}
                        <Link
                            href="/login"
                            className="rounded-sm font-medium text-sky-700 hover:text-sky-800 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                        >
                            Log in
                        </Link>
                    </p>
                </Card>
            </ClinicLayout>
        </>
    );
}
