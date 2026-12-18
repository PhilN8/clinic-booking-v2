import { type Slot } from '@/types/clinic';
import { SlotGrid } from './SlotGrid';

interface AvailabilitySectionProps {
    selectedDate: string;
    slots: Slot[];
    isPending: boolean;
    isError: boolean;
    availabilityError: string;
    isFetching: boolean;
    refetch: () => void;
    selectedSlot: Slot | null;
    onSelectSlot: (slot: Slot) => void;
}

export function AvailabilitySection({
    selectedDate,
    slots,
    isPending,
    isError,
    availabilityError,
    isFetching,
    refetch,
    selectedSlot,
    onSelectSlot,
}: AvailabilitySectionProps) {
    return (
        <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-6 shadow-xs lg:col-start-1 lg:row-start-1">
            <h2 className="text-base font-semibold text-slate-900">Available Slots for {selectedDate}</h2>

            {isPending ? (
                <div className="mt-4">
                    <p role="status" className="text-sm text-slate-600">
                        Loading availability…
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6" aria-hidden="true">
                        {Array.from({ length: 6 }, (_, index) => (
                            <div key={index} className="h-11 animate-pulse rounded-lg bg-slate-100" />
                        ))}
                    </div>
                </div>
            ) : isError ? (
                <div
                    role="alert"
                    className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
                >
                    <p>{availabilityError}</p>
                    <button
                        type="button"
                        onClick={refetch}
                        disabled={isFetching}
                        className="mt-3 min-h-11 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-800 transition-colors duration-150 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-200 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {isFetching ? 'Retrying…' : 'Retry'}
                    </button>
                </div>
            ) : slots.length === 0 ? (
                <p className="mt-4 text-sm text-slate-600">
                    No open slots are available for this date (all slots are booked, outside working hours, or within
                    the 1-hour lead-time window).
                </p>
            ) : (
                <SlotGrid slots={slots} selectedSlot={selectedSlot} onSelectSlot={onSelectSlot} />
            )}
        </section>
    );
}
