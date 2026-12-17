import { Head, Link, router, usePage } from '@inertiajs/react';
import { useMemo, useState } from 'react';

import ClinicLayout from '@/layouts/ClinicLayout';
import { type Doctor } from '@/types/clinic';

interface IndexProps {
    doctors: Doctor[];
    todayDate: string;
    clinicTz: string;
}

function readSearchQuery(url: string): string {
    const queryStart = url.indexOf('?');
    if (queryStart === -1) return '';

    return new URLSearchParams(url.slice(queryStart)).get('q') ?? '';
}

function doctorCountLabel(count: number): string {
    return count === 1 ? '1 doctor available.' : `${count} doctors available.`;
}

export default function Index({ doctors, todayDate, clinicTz }: IndexProps) {
    const page = usePage();
    const [query, setQuery] = useState(() => readSearchQuery(page.url));
    const trimmedQuery = query.trim();

    const filteredDoctors = useMemo(() => {
        const needle = trimmedQuery.toLowerCase();
        if (!needle) return doctors;

        return doctors.filter((doctor) => doctor.name.toLowerCase().includes(needle));
    }, [doctors, trimmedQuery]);

    const syncSearchQuery = (nextQuery: string) => {
        router.replace({
            url: nextQuery ? `/doctors?q=${encodeURIComponent(nextQuery)}` : '/doctors',
            preserveState: true,
            preserveScroll: true,
        });
    };

    const updateQuery = (nextQuery: string) => {
        setQuery(nextQuery);
        syncSearchQuery(nextQuery);
    };

    const clearSearch = () => {
        updateQuery('');
    };

    return (
        <>
            <Head title="Doctors — Clinic Booking" />
            <ClinicLayout clinicTz={clinicTz}>
                <div className="mb-6">
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Clinic doctors</h1>
                    <p className="mt-1 text-sm text-slate-600">
                        Select a doctor to view open 30-minute slots. Appointments require at least 1 hour advance
                        notice.
                    </p>
                </div>

                <div className="mb-6">
                    <label htmlFor="doctor-search" className="block text-sm font-medium text-slate-700">
                        Search doctors
                    </label>
                    <div className="relative mt-2 max-w-md">
                        <input
                            id="doctor-search"
                            type="search"
                            autoComplete="off"
                            placeholder="Search by name"
                            value={query}
                            onChange={(event) => updateQuery(event.target.value)}
                            className="min-h-11 w-full rounded-lg border border-slate-300 bg-white py-2.5 pr-20 pl-3.5 text-sm text-slate-900 placeholder:text-slate-500 focus:border-sky-600 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none [&::-webkit-search-cancel-button]:appearance-none"
                        />
                        {query.length > 0 && (
                            <button
                                type="button"
                                onClick={clearSearch}
                                aria-label="Clear search query"
                                className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors duration-150 hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:outline-none"
                            >
                                Clear
                            </button>
                        )}
                    </div>
                    <p className="mt-3 text-sm text-slate-600" aria-live="polite">
                        {trimmedQuery
                            ? `${filteredDoctors.length} of ${doctors.length} doctors match “${trimmedQuery}”.`
                            : doctorCountLabel(doctors.length)}
                    </p>
                </div>

                {doctors.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
                        <h2 className="text-base font-semibold text-slate-900">No doctors are available yet</h2>
                        <p className="mt-1 text-sm text-slate-600">Please check back soon for new availability.</p>
                    </div>
                ) : filteredDoctors.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
                        <h2 className="text-base font-semibold text-slate-900">No doctors match “{trimmedQuery}”</h2>
                        <p className="mt-1 text-sm text-slate-600">
                            Try a different name, or clear the search to see every doctor.
                        </p>
                        <button
                            type="button"
                            onClick={clearSearch}
                            className="mt-4 min-h-11 rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white transition-colors duration-150 hover:bg-sky-800 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 focus-visible:outline-none"
                        >
                            Clear search
                        </button>
                    </div>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {filteredDoctors.map((doc) => (
                            <div
                                key={doc.id}
                                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
                            >
                                <div>
                                    <h2 className="text-base font-semibold text-slate-900">{doc.name}</h2>
                                    <p className="mt-1 text-sm text-slate-600">
                                        Daily hours: {doc.start_working_hour} – {doc.end_working_hour}
                                    </p>
                                </div>

                                <div className="mt-5">
                                    <Link
                                        href={`/doctors/${doc.id}?date=${todayDate}`}
                                        className="inline-flex min-h-11 w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors duration-150 hover:border-slate-400 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-sky-600 focus-visible:ring-offset-2 focus-visible:outline-none"
                                    >
                                        View availability
                                    </Link>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </ClinicLayout>
        </>
    );
}
