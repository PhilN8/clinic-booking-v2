import { Head, Link } from '@inertiajs/react';

import ClinicLayout from '../../layouts/ClinicLayout';

interface HomeProps {
    clinicTz: string;
}

export default function Home({ clinicTz }: HomeProps) {
    return (
        <>
            <Head title="Clinic Booking" />
            <ClinicLayout clinicTz={clinicTz}>
                <section className="rounded-2xl border border-slate-200 bg-white px-6 py-10 shadow-xs sm:px-10 sm:py-14">
                    <p className="text-sm font-semibold uppercase tracking-wide text-sky-700">Clinic Booking</p>
                    <h1 className="mt-3 max-w-2xl text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                        Book a clinic appointment that works for you.
                    </h1>
                    <p className="mt-4 max-w-2xl text-base leading-7 text-slate-600">
                        Browse doctors and available appointment times. Book as a guest, or create a patient account to
                        plan further ahead and manage appointments online.
                    </p>
                    <div className="mt-7 flex flex-wrap items-center gap-3">
                        <Link
                            href="/doctors"
                            className="rounded-lg bg-sky-700 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-sky-800"
                        >
                            Browse doctors
                        </Link>
                        <Link
                            href="/register"
                            className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50"
                        >
                            Register as a patient
                        </Link>
                    </div>
                </section>

                <section className="mt-8">
                    <h2 className="text-xl font-semibold tracking-tight text-slate-900">Choose how you book</h2>
                    <div className="mt-4 grid gap-4 md:grid-cols-2">
                        <article className="rounded-xl border border-slate-200 bg-white p-5">
                            <h3 className="font-semibold text-slate-900">Book as a guest</h3>
                            <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                                <li>Book appointments up to 7 days ahead.</li>
                                <li>Provide an email to receive booking and schedule updates.</li>
                                <li>No account is needed to book.</li>
                            </ul>
                        </article>
                        <article className="rounded-xl border border-slate-200 bg-white p-5">
                            <h3 className="font-semibold text-slate-900">Create a patient account</h3>
                            <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-600">
                                <li>Book appointments up to 30 days ahead.</li>
                                <li>Manage appointments online.</li>
                            </ul>
                        </article>
                    </div>
                    <p className="mt-4 text-sm text-slate-600">
                        Email confirmations and schedule updates are sent when an email address is provided.
                    </p>
                </section>
            </ClinicLayout>
        </>
    );
}
