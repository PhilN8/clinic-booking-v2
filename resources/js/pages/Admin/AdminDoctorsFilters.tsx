import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SearchInput } from '@/components/ui/SearchInput';

interface AdminDoctorsFiltersProps {
    searchInput: string;
    setSearchInput: React.Dispatch<React.SetStateAction<string>>;
    onClearSearch: () => void;
    hasSearch: boolean;
}

export function AdminDoctorsFilters({
    searchInput,
    setSearchInput,
    onClearSearch,
    hasSearch,
}: AdminDoctorsFiltersProps) {
    return (
        <Card className="p-4 sm:p-5">
            <SearchInput
                label="Search doctors"
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Search by doctor name"
                className="max-w-md"
            />
            {hasSearch && (
                <div className="mt-3 flex justify-end">
                    <Button variant="ghost" size="sm" onClick={onClearSearch}>
                        Clear search
                    </Button>
                </div>
            )}
        </Card>
    );
}
