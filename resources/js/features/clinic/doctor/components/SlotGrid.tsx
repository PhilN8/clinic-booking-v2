import { type Slot } from '@/types/clinic';

interface SlotGridProps {
    slots: Slot[];
    selectedSlot: Slot | null;
    onSelectSlot: (slot: Slot) => void;
}

export function SlotGrid({ slots, selectedSlot, onSelectSlot }: SlotGridProps) {
    return (
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-6">
            {slots.map((slot) => {
                const isSelected =
                    selectedSlot !== null && selectedSlot.start === slot.start && selectedSlot.end === slot.end;
                return (
                    <button
                        key={slot.start}
                        type="button"
                        onClick={() => onSelectSlot(slot)}
                        aria-pressed={isSelected}
                        className={`min-h-11 rounded-lg border px-3 py-2.5 text-center text-sm font-medium transition-colors duration-150 hover:border-slate-400 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none ${
                            isSelected
                                ? 'border-sky-600 bg-sky-50 text-sky-900 ring-1 ring-sky-600'
                                : 'border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50'
                        }`}
                    >
                        {slot.start} – {slot.end}
                    </button>
                );
            })}
        </div>
    );
}
