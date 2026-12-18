import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Pagination } from '@/components/ui/Pagination';
import { Table, TableBody, TableHead, TableRow, Td, Th } from '@/components/ui/Table';
import { type PaginationMeta } from '@/types/clinic';
import { type AdminAppointmentRow } from '../types';

const appointmentTableColumns: { key: string; label: string; className?: string }[] = [
    { key: 'date', label: 'Date & time' },
    { key: 'patient', label: 'Patient' },
    { key: 'doctor', label: 'Doctor' },
    { key: 'status', label: 'Status' },
    { key: 'actions', label: 'Actions', className: 'text-right' },
];

export function AppointmentsTable({
    rows,
    meta,
    onReschedule,
    onCancel,
    onPageChange,
    onPerPageChange,
}: {
    rows: AdminAppointmentRow[];
    meta?: PaginationMeta;
    onReschedule: (row: AdminAppointmentRow) => void;
    onCancel: (row: AdminAppointmentRow) => void;
    onPageChange: (page: number) => void;
    onPerPageChange: (perPage: number) => void;
}) {
    return (
        <Card className="overflow-hidden">
            <Table>
                <TableHead>
                    <tr>
                        {appointmentTableColumns.map((column) => (
                            <Th key={column.key} className={column.className}>
                                {column.label}
                            </Th>
                        ))}
                    </tr>
                </TableHead>
                <TableBody>
                    {rows.map((row) => (
                        <TableRow key={row.id}>
                            <Td className="whitespace-nowrap tabular-nums">
                                <div className="font-medium text-slate-900">{row.appointment_date}</div>
                                <div className="text-xs text-slate-500">
                                    {row.start_time} – {row.end_time}
                                </div>
                            </Td>
                            <Td className="font-medium text-slate-900">{row.patient_name}</Td>
                            <Td>{row.doctor_name}</Td>
                            <Td>
                                <div className="flex flex-col items-start gap-1">
                                    <Badge variant={row.status === 'booked' ? 'sky' : 'red'}>
                                        {row.status === 'booked' ? 'Booked' : 'Cancelled'}
                                    </Badge>
                                    {row.cancellation_reason && (
                                        <span className="text-xs text-slate-500">{row.cancellation_reason}</span>
                                    )}
                                </div>
                            </Td>
                            <Td className="text-right whitespace-nowrap">
                                {row.status === 'booked' ? (
                                    <div className="inline-flex items-center gap-2">
                                        <Button variant="secondary" size="sm" onClick={() => onReschedule(row)}>
                                            Reschedule
                                        </Button>
                                        <Button variant="ghost" size="sm" onClick={() => onCancel(row)}>
                                            Cancel
                                        </Button>
                                    </div>
                                ) : (
                                    <span className="text-xs text-slate-400">—</span>
                                )}
                            </Td>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
            {meta && <Pagination meta={meta} onPageChange={onPageChange} onPerPageChange={onPerPageChange} />}
        </Card>
    );
}
