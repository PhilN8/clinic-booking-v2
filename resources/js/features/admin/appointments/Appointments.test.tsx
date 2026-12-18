import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { ToastProvider } from '@/components/ui/Toast';
import AdminAppointments from '@/pages/Admin/Appointments';
import { type AdminAppointmentRow } from '@/features/admin/appointments/types';
import { type Doctor, type PaginatedResponse, type Patient } from '@/types/clinic';

const { routerPost } = vi.hoisted(() => ({
    routerPost: vi.fn(),
}));

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ href, children, ...rest }: { href: string; children: ReactNode } & Record<string, unknown>) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
    router: { post: routerPost },
    usePage: () => ({
        url: '/admin/appointments',
        props: {
            auth: {
                user: {
                    id: 1,
                    name: 'Clinic Admin',
                    email: 'admin@clinic.local',
                    role: 'admin',
                    doctor_id: null,
                    patient_id: null,
                },
            },
        },
    }),
}));

const sampleDoctors: Doctor[] = [
    { id: 1, name: 'Dr. Amina Okafor', start_working_hour: '08:00', end_working_hour: '17:00' },
    { id: 2, name: 'Dr. David Kamau', start_working_hour: '09:00', end_working_hour: '18:00' },
];

const samplePatients: Patient[] = [
    { id: 1, name: 'Alice Muthoni' },
    { id: 2, name: 'Brian Otieno' },
];

function requestUrl(input: RequestInfo | URL): string {
    return typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
}

function jsonResponse(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function makeAppointmentsResponse(
    rows: AdminAppointmentRow[],
    overrides: Partial<PaginatedResponse<AdminAppointmentRow>['meta']> = {},
): PaginatedResponse<AdminAppointmentRow> {
    return {
        data: rows,
        meta: {
            current_page: 1,
            per_page: 10,
            total: rows.length,
            last_page: 1,
            ...overrides,
        },
    };
}

function makeRow(overrides: Partial<AdminAppointmentRow> = {}): AdminAppointmentRow {
    return {
        id: 1,
        doctor_id: 1,
        doctor_name: 'Dr. Amina Okafor',
        patient_id: 1,
        patient_name: 'Alice Muthoni',
        appointment_date: '2026-12-31',
        start_time: '11:00',
        end_time: '11:30',
        status: 'booked',
        cancellation_reason: null,
        cancelled_at: null,
        created_at: '2026-12-22T08:00:00Z',
        rescheduled_from_id: null,
        ...overrides,
    };
}

function renderAppointments() {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    render(
        <QueryClientProvider client={client}>
            <ToastProvider>
                <AdminAppointments
                    todayDate="2026-12-22"
                    maxBookingDate="2027-01-21"
                    maxBookingDays={30}
                    clinicTz="Africa/Nairobi"
                    doctors={sampleDoctors}
                    patients={samplePatients}
                />
            </ToastProvider>
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    routerPost.mockClear();
});

describe('admin appointments table', () => {
    it('shows loading state and then renders appointment rows with enriched names', async () => {
        let resolveFetch!: (res: Response) => void;
        const fetchMock = vi.fn(
            () =>
                new Promise<Response>((resolve) => {
                    resolveFetch = resolve;
                }),
        );
        vi.stubGlobal('fetch', fetchMock);

        renderAppointments();
        expect(screen.getByText(/loading appointments/i)).toBeTruthy();

        resolveFetch(
            jsonResponse(
                makeAppointmentsResponse([
                    makeRow(),
                    makeRow({
                        id: 2,
                        doctor_id: 2,
                        doctor_name: 'Dr. David Kamau',
                        patient_id: 2,
                        patient_name: 'Brian Otieno',
                        appointment_date: '2026-12-23',
                        start_time: '09:00',
                        end_time: '09:30',
                        status: 'cancelled',
                        cancellation_reason: 'Patient requested',
                    }),
                ]),
            ),
        );

        await waitFor(() => {
            expect(screen.getByText('Alice Muthoni')).toBeTruthy();
        });
        expect(screen.getByText('Brian Otieno')).toBeTruthy();
        expect(screen.getByText('Patient requested')).toBeTruthy();
        expect(fetchMock).toHaveBeenCalledWith(
            '/admin/data/appointments?page=1&per_page=10',
            expect.objectContaining({ method: 'GET' }),
        );
    });

    it('issues expected query parameters for search, filters, page size, and pagination', async () => {
        const fetchMock = vi.fn(() =>
            Promise.resolve(
                jsonResponse(
                    makeAppointmentsResponse([makeRow()], {
                        current_page: 1,
                        per_page: 10,
                        total: 12,
                        last_page: 2,
                    }),
                ),
            ),
        );
        vi.stubGlobal('fetch', fetchMock);

        const user = userEvent.setup();
        renderAppointments();

        await waitFor(() => {
            expect(screen.getByText('Alice Muthoni')).toBeTruthy();
        });

        await user.click(screen.getByRole('button', { name: 'Next' }));
        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledWith(
                '/admin/data/appointments?page=2&per_page=10',
                expect.objectContaining({ method: 'GET' }),
            );
        });

        await user.selectOptions(screen.getByLabelText('Rows per page'), '25');
        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledWith(
                '/admin/data/appointments?page=1&per_page=25',
                expect.objectContaining({ method: 'GET' }),
            );
        });

        await user.selectOptions(screen.getByLabelText('Status'), 'cancelled');
        await user.selectOptions(screen.getByLabelText('Doctor'), '2');
        await user.type(screen.getByLabelText('Search'), 'Brian');

        await waitFor(() => {
            const urls = (fetchMock.mock.calls as unknown[][]).map((call) => String(call[0]));
            expect(
                urls.some(
                    (url) =>
                        url.includes('q=Brian') &&
                        url.includes('status=cancelled') &&
                        url.includes('doctor_id=2') &&
                        url.includes('page=1') &&
                        url.includes('per_page=25'),
                ),
            ).toBe(true);
        });
    });

    it('renders empty state with clear-filters recovery and error state with retry', async () => {
        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce(
                jsonResponse({ error: { code: 'SERVER_ERROR', message: 'Database unavailable' } }, 500),
            )
            .mockResolvedValueOnce(jsonResponse(makeAppointmentsResponse([])));
        vi.stubGlobal('fetch', fetchMock);

        const user = userEvent.setup();
        renderAppointments();

        await waitFor(() => {
            expect(screen.getByRole('alert').textContent).toContain('Database unavailable');
        });

        await user.click(screen.getByRole('button', { name: 'Retry' }));
        await waitFor(() => {
            expect(screen.getByText('No appointments found')).toBeTruthy();
        });
    });

    it('books an appointment through the modal using availability slots and shows a toast', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = requestUrl(input);
            if (url.startsWith('/admin/data/appointments') && (!init?.method || init.method === 'GET')) {
                return jsonResponse(makeAppointmentsResponse([makeRow()]));
            }
            if (url.startsWith('/doctors/1/availability')) {
                return jsonResponse({
                    doctor_id: 1,
                    date: '2026-12-22',
                    slots: [{ start: '14:00', end: '14:30' }],
                });
            }
            if (url === '/admin/data/appointments' && init?.method === 'POST') {
                return jsonResponse(
                    {
                        id: 99,
                        doctor_id: 1,
                        patient_id: 1,
                        appointment_date: '2026-12-22',
                        start_time: '14:00',
                        end_time: '14:30',
                        status: 'booked',
                    },
                    201,
                );
            }
            return jsonResponse({}, 404);
        });
        vi.stubGlobal('fetch', fetchMock);

        const user = userEvent.setup();
        renderAppointments();

        await waitFor(() => {
            expect(screen.getByText('Alice Muthoni')).toBeTruthy();
        });

        await user.click(screen.getByRole('button', { name: 'Book appointment' }));
        const slotSelect = await screen.findByLabelText('Time slot');
        await user.selectOptions(slotSelect, '14:00');
        await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

        await waitFor(() => {
            expect(screen.getByRole('status').textContent).toContain('Appointment booked for 2026-12-22 at 14:00.');
        });
        expect(screen.queryByRole('button', { name: 'Confirm booking' })).toBeNull();
    });

    it('reschedules and cancels appointments with toast feedback', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = requestUrl(input);
            if (url.startsWith('/admin/data/appointments') && (!init?.method || init.method === 'GET')) {
                return jsonResponse(makeAppointmentsResponse([makeRow()]));
            }
            if (url.startsWith('/doctors/1/availability')) {
                return jsonResponse({
                    doctor_id: 1,
                    date: '2026-12-31',
                    slots: [{ start: '15:00', end: '15:30' }],
                });
            }
            if (url === '/admin/data/appointments/1/reschedule' && init?.method === 'PATCH') {
                return jsonResponse({
                    id: 2,
                    doctor_id: 1,
                    patient_id: 1,
                    appointment_date: '2026-12-31',
                    start_time: '15:00',
                    end_time: '15:30',
                    status: 'booked',
                });
            }
            if (url === '/admin/data/appointments/1/cancel' && init?.method === 'PATCH') {
                return jsonResponse(
                    {
                        error: { code: 'CONFLICT', message: 'Already cancelled' },
                    },
                    409,
                );
            }
            return jsonResponse({}, 404);
        });
        vi.stubGlobal('fetch', fetchMock);

        const user = userEvent.setup();
        renderAppointments();

        await waitFor(() => {
            expect(screen.getByText('Alice Muthoni')).toBeTruthy();
        });

        await user.click(screen.getByRole('button', { name: 'Reschedule' }));
        const slotSelect = await screen.findByLabelText('Time slot');
        await user.selectOptions(slotSelect, '15:00');
        await user.click(screen.getByRole('button', { name: 'Confirm reschedule' }));

        await waitFor(() => {
            expect(screen.getByRole('status').textContent).toContain('Appointment rescheduled to 2026-12-31 at 15:00.');
        });

        await user.click(screen.getByRole('button', { name: 'Cancel' }));
        await user.type(screen.getByLabelText('Reason (optional)'), 'Doctor sick');
        await user.click(screen.getByRole('button', { name: 'Cancel appointment' }));

        await waitFor(() => {
            const alerts = screen.getAllByRole('alert');
            expect(alerts.some((el) => el.textContent?.includes('Already cancelled'))).toBe(true);
        });
    });
});
