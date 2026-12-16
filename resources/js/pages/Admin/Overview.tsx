import { Head, Link } from '@inertiajs/react';
import { useQuery } from '@tanstack/react-query';

import AdminLayout from '@/layouts/AdminLayout';
import { api } from '@/lib/api';
import { type AdminOverviewData, type AdminTrendPoint } from '@/types/clinic';

interface OverviewProps {
    todayDate: string;
    maxBookingDate: string;
    maxBookingDays: number;
    clinicTz: string;
}

const primaryActionClassName =
    'inline-flex min-h-11 items-center rounded-lg bg-sky-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-sky-800 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none';
const secondaryActionClassName =
    'inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none';
const cardClassName = 'rounded-xl border border-slate-200 bg-white p-5 shadow-xs';

function formatDayLabel(date: string): string {
    const parsed = new Date(`${date}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) {
        return date;
    }
    return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(parsed);
}

function BookingTrend({ trend }: { trend: AdminTrendPoint[] }) {
    const chartWidth = 560;
    const chartHeight = 180;
    const padding = { top: 16, right: 16, bottom: 30, left: 32 };
    const plotWidth = chartWidth - padding.left - padding.right;
    const plotHeight = chartHeight - padding.top - padding.bottom;
    const baselineY = padding.top + plotHeight;
    const maxCount = Math.max(1, ...trend.map((point) => point.count));
    const total = trend.reduce((sum, point) => sum + point.count, 0);
    const peak = trend.reduce<AdminTrendPoint | null>(
        (current, point) => (current === null || point.count > current.count ? point : current),
        null,
    );

    const xFor = (index: number) =>
        trend.length <= 1 ? padding.left + plotWidth / 2 : padding.left + (index / (trend.length - 1)) * plotWidth;
    const yFor = (count: number) => baselineY - (count / maxCount) * plotHeight;
    const linePath =
        trend.length > 0
            ? `M ${trend.map((point, index) => `${xFor(index).toFixed(1)} ${yFor(point.count).toFixed(1)}`).join(' L ')}`
            : '';
    const areaPath =
        trend.length > 0
            ? `${linePath} L ${xFor(trend.length - 1).toFixed(1)} ${baselineY} L ${xFor(0).toFixed(1)} ${baselineY} Z`
            : '';
    const labelIndexes = Array.from(new Set([0, 4, 9, trend.length - 1])).filter(
        (index) => index >= 0 && index < trend.length,
    );
    const firstDay = trend[0]?.date ?? '';
    const lastDay = trend[trend.length - 1]?.date ?? '';

    return (
        <figure className="m-0">
            <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm text-slate-600">Booked appointments per day</span>
                <span className="text-xs text-slate-500 tabular-nums">
                    14-day total: {total}
                    {peak && peak.count > 0 ? ` · peak ${peak.count} on ${formatDayLabel(peak.date)}` : ''}
                </span>
            </figcaption>

            <div className="mt-4 overflow-hidden">
                <svg
                    role="img"
                    aria-label={`Booked appointments over the next 14 days, ${formatDayLabel(firstDay)} to ${formatDayLabel(lastDay)}`}
                    viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                    className="h-auto w-full"
                >
                    <line
                        x1={padding.left}
                        y1={baselineY}
                        x2={chartWidth - padding.right}
                        y2={baselineY}
                        className="stroke-slate-200"
                        strokeWidth={1}
                        vectorEffect="non-scaling-stroke"
                    />
                    <line
                        x1={padding.left}
                        y1={padding.top}
                        x2={chartWidth - padding.right}
                        y2={padding.top}
                        className="stroke-slate-100"
                        strokeWidth={1}
                        strokeDasharray="4 4"
                        vectorEffect="non-scaling-stroke"
                    />

                    {areaPath && <path d={areaPath} className="fill-sky-100" fillOpacity={0.85} />}
                    {linePath && (
                        <path
                            d={linePath}
                            fill="none"
                            className="stroke-sky-700"
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            vectorEffect="non-scaling-stroke"
                        />
                    )}
                    {trend.map((point, index) => (
                        <circle
                            key={point.date}
                            cx={xFor(index)}
                            cy={yFor(point.count)}
                            r={point.count > 0 ? 3.5 : 2}
                            className={point.count > 0 ? 'fill-white stroke-sky-700' : 'fill-slate-300 stroke-white'}
                            strokeWidth={point.count > 0 ? 2 : 1}
                            vectorEffect="non-scaling-stroke"
                        />
                    ))}

                    <text
                        x={padding.left - 6}
                        y={padding.top + 4}
                        textAnchor="end"
                        className="fill-slate-500"
                        fontSize={10}
                    >
                        {maxCount}
                    </text>
                    <text
                        x={padding.left - 6}
                        y={baselineY + 4}
                        textAnchor="end"
                        className="fill-slate-500"
                        fontSize={10}
                    >
                        0
                    </text>
                    {labelIndexes.map((index) => (
                        <text
                            key={index}
                            x={xFor(index)}
                            y={chartHeight - 8}
                            textAnchor={index === 0 ? 'start' : index === trend.length - 1 ? 'end' : 'middle'}
                            className="fill-slate-500"
                            fontSize={10}
                        >
                            {formatDayLabel(trend[index].date)}
                        </text>
                    ))}
                </svg>
            </div>

            <ul className="sr-only">
                {trend.map((point) => (
                    <li key={point.date}>
                        {formatDayLabel(point.date)}: {point.count} booked
                    </li>
                ))}
            </ul>
        </figure>
    );
}

function OverviewSkeleton() {
    return (
        <div role="status" aria-live="polite">
            <p className="text-sm text-slate-600">Loading overview…</p>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-hidden="true">
                {Array.from({ length: 4 }, (_, index) => (
                    <div key={index} className={`${cardClassName} h-28 animate-pulse bg-slate-100`} />
                ))}
            </div>
            <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" aria-hidden="true">
                <div className={`${cardClassName} h-72 animate-pulse bg-slate-100`} />
                <div className={`${cardClassName} h-72 animate-pulse bg-slate-100`} />
            </div>
        </div>
    );
}

function OverviewContent({ data }: { data: AdminOverviewData }) {
    const { metrics, trend, today_schedule: todaySchedule } = data;

    return (
        <div className="space-y-6">
            <section aria-label="Clinic metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className={cardClassName}>
                    <p className="text-sm font-medium text-slate-600">Today&apos;s appointments</p>
                    <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                        {metrics.today_appointments}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">Booked for {formatDayLabel(data.today_date)}</p>
                </div>
                <div className={cardClassName}>
                    <p className="text-sm font-medium text-slate-600">Upcoming booked</p>
                    <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                        {metrics.upcoming_booked}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">From now onward</p>
                </div>
                <div className={cardClassName}>
                    <p className="text-sm font-medium text-slate-600">Cancelled (last 7 days)</p>
                    <p className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                        {metrics.cancelled_last_7_days}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">Recent cancellations</p>
                </div>
                <div className={cardClassName}>
                    <p className="text-sm font-medium text-slate-600">Clinic roster</p>
                    <div className="mt-2 grid grid-cols-2 gap-3">
                        <div>
                            <p className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                                {metrics.doctors}
                            </p>
                            <p className="text-xs text-slate-500">Doctors</p>
                        </div>
                        <div>
                            <p className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                                {metrics.patients}
                            </p>
                            <p className="text-xs text-slate-500">Patients</p>
                        </div>
                    </div>
                </div>
            </section>

            <div className="grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <section aria-labelledby="booking-trend-heading" className={cardClassName}>
                    <div className="mb-4">
                        <h2 id="booking-trend-heading" className="text-base font-semibold text-slate-900">
                            Next 14 days
                        </h2>
                    </div>
                    <BookingTrend trend={trend} />
                </section>

                <section aria-labelledby="today-schedule-heading" className={cardClassName}>
                    <div className="mb-4 flex items-baseline justify-between gap-3">
                        <h2 id="today-schedule-heading" className="text-base font-semibold text-slate-900">
                            Today&apos;s schedule
                        </h2>
                        <Link
                            href="/admin/appointments"
                            className="text-sm font-medium text-sky-700 transition-colors hover:text-sky-800 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                        >
                            View all
                        </Link>
                    </div>

                    {todaySchedule.length === 0 ? (
                        <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-600">
                            No appointments scheduled for today.
                        </p>
                    ) : (
                        <ul className="divide-y divide-slate-100">
                            {todaySchedule.map((appointment) => (
                                <li
                                    key={appointment.id}
                                    className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                >
                                    <div className="min-w-0">
                                        <p className="text-sm font-medium text-slate-900 tabular-nums">
                                            {appointment.start_time} – {appointment.end_time}
                                        </p>
                                        <p className="mt-0.5 truncate text-sm text-slate-700">
                                            {appointment.patient_name}
                                        </p>
                                        <p className="truncate text-xs text-slate-500">{appointment.doctor_name}</p>
                                    </div>
                                    <Link
                                        href="/admin/appointments"
                                        className="text-sm font-medium text-sky-700 transition-colors hover:text-sky-800 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                                    >
                                        Manage
                                        <span className="sr-only">
                                            {' '}
                                            appointment for {appointment.patient_name} at {appointment.start_time}
                                        </span>
                                    </Link>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            </div>
        </div>
    );
}

export default function AdminOverview({ clinicTz }: OverviewProps) {
    const overviewQuery = useQuery({
        queryKey: ['admin', 'overview'],
        queryFn: ({ signal }) => api<AdminOverviewData>('/admin/data/overview', { signal }),
    });
    const overviewError =
        overviewQuery.error instanceof Error && overviewQuery.error.message
            ? overviewQuery.error.message
            : 'Could not load overview. Please try again.';

    return (
        <>
            <Head title="Overview — Admin — Clinic Booking" />
            <AdminLayout
                title="Overview"
                description="Today at a glance and the next two weeks of booked appointments."
                clinicTz={clinicTz}
                actions={
                    <>
                        <Link href="/admin/appointments" className={primaryActionClassName}>
                            Book appointment
                        </Link>
                        <Link href="/admin/doctors" className={secondaryActionClassName}>
                            Add doctor
                        </Link>
                    </>
                }
            >
                {overviewQuery.isPending ? (
                    <OverviewSkeleton />
                ) : overviewQuery.isError ? (
                    <div
                        role="alert"
                        className="rounded-xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-800"
                    >
                        <p>{overviewError}</p>
                        <button
                            type="button"
                            onClick={() => void overviewQuery.refetch()}
                            disabled={overviewQuery.isFetching}
                            className="mt-3 min-h-11 rounded-lg border border-red-300 bg-white px-4 py-2 font-medium text-red-800 transition-colors hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-200 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {overviewQuery.isFetching ? 'Retrying…' : 'Retry'}
                        </button>
                    </div>
                ) : (
                    <OverviewContent data={overviewQuery.data} />
                )}
            </AdminLayout>
        </>
    );
}
