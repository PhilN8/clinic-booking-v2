import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TableBody, TableHead, TableRow, Td, Th } from '@/components/ui/Table';
import { type Doctor, type PaginationMeta } from '@/types/clinic';

const doctorTableColumns: { key: string; label: string; className?: string }[] = [
    { key: 'name', label: 'Name' },
    { key: 'hours', label: 'Working hours' },
    { key: 'account', label: 'Account' },
    { key: 'actions', label: 'Actions', className: 'text-right' },
];

export function DoctorsTable({
    rows,
    meta,
    onEdit,
    onPageChange,
    onPerPageChange,
}: {
    rows: Doctor[];
    meta?: PaginationMeta;
    onEdit: (doctor: Doctor) => void;
    onPageChange: (page: number) => void;
    onPerPageChange: (perPage: number) => void;
}) {
    return (
        <Card className="overflow-hidden">
            <Table>
                <TableHead>
                    <tr>
                        {doctorTableColumns.map((column) => (
                            <Th key={column.key} className={column.className}>
                                {column.label}
                            </Th>
                        ))}
                    </tr>
                </TableHead>
                <TableBody>
                    {rows.map((doctor) => (
                        <TableRow key={doctor.id}>
                            <Td className="font-medium text-slate-900">{doctor.name}</Td>
                            <Td className="tabular-nums">
                                {doctor.start_working_hour} – {doctor.end_working_hour}
                            </Td>
                            <Td>
                                <Badge variant={doctor.user_id ? 'sky' : 'neutral'}>
                                    {doctor.user_id ? 'Linked' : 'Profile only'}
                                </Badge>
                            </Td>
                            <Td className="text-right">
                                <Button variant="secondary" size="sm" onClick={() => onEdit(doctor)}>
                                    Edit
                                </Button>
                            </Td>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            {meta && <Pagination meta={meta} onPageChange={onPageChange} onPerPageChange={onPerPageChange} />}
        </Card>
    );
}
