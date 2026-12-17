import { useId } from 'react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Field } from '@/components/ui/Field';
import { SearchInput } from '@/components/ui/SearchInput';
import { Select } from '@/components/ui/Input';
import { type UserRole } from '@/types/clinic';

interface AdminUsersFiltersProps {
    searchInput: string;
    setSearchInput: React.Dispatch<React.SetStateAction<string>>;
    roleFilter: UserRole | '';
    setRoleFilter: React.Dispatch<React.SetStateAction<UserRole | ''>>;
    onClearFilters: () => void;
    hasFilters: boolean;
}

export function AdminUsersFilters({
    searchInput,
    setSearchInput,
    roleFilter,
    setRoleFilter,
    onClearFilters,
    hasFilters,
}: AdminUsersFiltersProps) {
    const roleFilterId = useId();

    return (
        <Card className="p-4 sm:p-5">
            <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto] sm:items-end">
                <SearchInput
                    label="Search users"
                    value={searchInput}
                    onChange={setSearchInput}
                    placeholder="Search by name or email"
                />

                <Field label="Filter by role" htmlFor={roleFilterId}>
                    <Select
                        id={roleFilterId}
                        value={roleFilter}
                        onChange={(event) => setRoleFilter(event.target.value as UserRole | '')}
                    >
                        <option value="">All roles</option>
                        <option value="admin">Admin</option>
                        <option value="doctor">Doctor</option>
                        <option value="patient">Patient</option>
                    </Select>
                </Field>

                {hasFilters && (
                    <Button variant="secondary" onClick={onClearFilters}>
                        Clear filters
                    </Button>
                )}
            </div>
        </Card>
    );
}
