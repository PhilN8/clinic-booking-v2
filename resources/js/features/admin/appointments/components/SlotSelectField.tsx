import { useQuery } from '@tanstack/react-query';
import { useId } from 'react';

import { ErrorState } from '@/components/ui/ErrorState';
import { Field } from '@/components/ui/Field';
import { Select } from '@/components/ui/Input';
import { ApiError, api } from '@/lib/api';
import { type Slot } from '@/types/clinic';

interface AvailabilityResponse {
    doctor_id: number;
    date: string;
    slots: Slot[];
}

export function SlotSelectField({
    doctorId,
    date,
    selectedTime,
    onSelectTime,
}: {
    doctorId: number;
    date: string;
    selectedTime: string;
    onSelectTime: (time: string) => void;
}) {
    const slotId = useId();
    const enabled = doctorId > 0 && Boolean(date);

    const availabilityQuery = useQuery({
        queryKey: ['doctor-availability', doctorId, date],
        enabled,
        queryFn: ({ signal }) =>
            api<AvailabilityResponse>(`/doctors/${doctorId}/availability?date=${encodeURIComponent(date)}`, {
                signal,
            }),
    });

    if (!enabled) {
        return <p className="text-xs text-slate-500">Select a doctor and date to load open slots.</p>;
    }

    if (availabilityQuery.isPending) {
        return (
            <p role="status" className="text-xs text-slate-600">
                Loading open slots…
            </p>
        );
    }

    if (availabilityQuery.isError) {
        return (
            <ErrorState
                title="Could not load slots"
                message={
                    availabilityQuery.error instanceof ApiError
                        ? availabilityQuery.error.message
                        : 'Unable to load availability.'
                }
                onRetry={() => void availabilityQuery.refetch()}
            />
        );
    }

    const slots = availabilityQuery.data?.slots ?? [];
    if (slots.length === 0) {
        return <p className="text-xs text-slate-600">No open slots on {date}.</p>;
    }

    return (
        <Field label="Time slot" htmlFor={slotId}>
            <Select id={slotId} value={selectedTime} onChange={(event) => onSelectTime(event.target.value)} required>
                <option value="">Select a slot</option>
                {slots.map((slot) => (
                    <option key={slot.start} value={slot.start}>
                        {slot.start} – {slot.end}
                    </option>
                ))}
            </Select>
        </Field>
    );
}
