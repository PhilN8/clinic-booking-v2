import { type Slot } from '@/types/clinic';

interface BookingSummaryAsideProps {
    stepLabel: string;
    doctorName: string;
    selectedDate: string;
    selectedSlot: Slot | null;
    patientDisplay: string;
}

export function BookingSummaryAside({
    stepLabel,
    doctorName,
    selectedDate,
    selectedSlot,
    patientDisplay,
}: BookingSummaryAsideProps) {
    return (
        <aside
            aria-labelledby="booking-summary-heading"
            className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start"
        >
            <p className="text-xs font-medium text-slate-500">{stepLabel}</p>
            <h2 id="booking-summary-heading" className="mt-1 text-base font-semibold text-slate-900">
                Booking summary
            </h2>
            <dl className="mt-4 space-y-3 text-sm">
                <div>
                    <dt className="text-slate-500">Doctor</dt>
                    <dd className="font-medium text-slate-900">{doctorName}</dd>
                </div>
                <div>
                    <dt className="text-slate-500">Date</dt>
                    <dd className="font-medium text-slate-900">{selectedDate}</dd>
                </div>
                <div>
                    <dt className="text-slate-500">Time</dt>
                    <dd className="font-medium text-slate-900">
                        {selectedSlot ? `${selectedSlot.start} – ${selectedSlot.end}` : 'Choose a time'}
                    </dd>
                </div>
                <div>
                    <dt className="text-slate-500">Patient</dt>
                    <dd className="font-medium text-slate-900">{patientDisplay}</dd>
                </div>
            </dl>
        </aside>
    );
}
