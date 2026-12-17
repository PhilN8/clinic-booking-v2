import { useId } from 'react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { Input, Select } from '@/components/ui/Input';
import { SearchInput } from '@/components/ui/SearchInput';
import { type Doctor } from '@/types/clinic';

interface AdminAppointmentsFiltersProps {
    searchInput: string;
    setSearchInput: React.Dispatch<React.SetStateAction<string>>;
    status: string;
    setStatus: React.Dispatch<React.SetStateAction<string>>;
    selectedDoctorId: string;
    setSelectedDoctorId: React.Dispatch<React.SetStateAction<string>>;
    dateFrom: string;
    setDateFrom: React.Dispatch<React.SetStateAction<string>>;
    dateTo: string;
    setDateTo: React.Dispatch<React.SetStateAction<string>>;
    doctors: Doctor[];
    onClearFilters: () => void;
    onFilterChanged: () => void;
    hasActiveFilters: boolean;
}

export function AdminAppointmentsFilters({
    searchInput,
    setSearchInput,
    status,
    setStatus,
    selectedDoctorId,
    setSelectedDoctorId,
    dateFrom,
    setDateFrom,
    dateTo,
    setDateTo,
    doctors,
    onClearFilters,
    onFilterChanged,
    hasActiveFilters,
}: AdminAppointmentsFiltersProps) {
    const statusId = useId();
    const doctorId = useId();
    const dateFromId = useId();
    const dateToId = useId();

    return (
        <Card className="p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <SearchInput
                    label="Search"
                    value={searchInput}
                    onChange={(value) => {
                        setSearchInput(value);
                        onFilterChanged();
                    }}
                    placeholder="Doctor or patient name"
                    className="sm:col-span-2"
                />

                <Field label="Status" htmlFor={statusId}>
                    <Select
                        id={statusId}
                        value={status}
                        onChange={(event) => {
                            setStatus(event.target.value);
                            onFilterChanged();
                        }}
                    >
                        <option value="">All statuses</option>
                        <option value="booked">Booked</option>
                        <option value="cancelled">Cancelled</option>
                    </Select>
                </Field>

                <Field label="Doctor" htmlFor={doctorId}>
                    <Select
                        id={doctorId}
                        value={selectedDoctorId}
                        onChange={(event) => {
                            setSelectedDoctorId(event.target.value);
                            onFilterChanged();
                        }}
                    >
                        <option value="">All doctors</option>
                        {doctors.map((doctor) => (
                            <option key={doctor.id} value={String(doctor.id)}>
                                {doctor.name}
                            </option>
                        ))}
                    </Select>
                </Field>

                <Field label="From date" htmlFor={dateFromId}>
                    <Input
                        id={dateFromId}
                        type="date"
                        value={dateFrom}
                        onChange={(event) => {
                            setDateFrom(event.target.value);
                            onFilterChanged();
                        }}
                    />
                </Field>

                <Field label="To date" htmlFor={dateToId}>
                    <Input
                        id={dateToId}
                        type="date"
                        value={dateTo}
                        onChange={(event) => {
                            setDateTo(event.target.value);
                            onFilterChanged();
                        }}
                    />
                </Field>
            </div>

            {hasActiveFilters && (
                <div className="mt-3 flex justify-end">
                    <Button variant="ghost" size="sm" onClick={onClearFilters}>
                        Clear filters
                    </Button>
                </div>
            )}
        </Card>
    );
}
