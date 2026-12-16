import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { type ComponentProps, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import DoctorPage from '@/pages/Clinic/Doctor';
import { type Doctor } from '@/types/clinic';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
    router: { replace },
    usePage: () => ({ url: '/doctors/1', props: { auth: { user: null } } }),
    useForm: () => ({
        data: {},
        errors: {},
        processing: false,
        setData: vi.fn(),
        transform: vi.fn(),
        post: vi.fn(),
    }),
}));

const doctor: Doctor = {
    id: 1,
    name: 'Dr. Alice Nguyen',
    start_working_hour: '09:00',
    end_working_hour: '17:00',
};

type FetchHandler = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> | Response;

function mockFetch(handler: FetchHandler) {
    const fetchMock = vi.fn(handler);
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
}

function jsonResponse(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function availability(slots: { start: string; end: string }[], date = '2026-12-22') {
    return jsonResponse({ doctor_id: doctor.id, date, slots });
}

function renderDoctor(props: Partial<ComponentProps<typeof DoctorPage>> = {}) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    return render(
        <QueryClientProvider client={client}>
            <DoctorPage
                doctor={doctor}
                date="2026-12-22"
                todayDate="2026-12-16"
                maxBookingDays={7}
                maxBookingDate="2026-12-23"
                clinicTz="Africa/Nairobi"
                {...props}
            />
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    replace.mockClear();
});

describe('doctor availability', () => {
    it('loads availability for the initial date and renders the fetched slots', async () => {
        const fetchMock = mockFetch(() =>
            availability([
                { start: '09:00', end: '09:30' },
                { start: '09:30', end: '10:00' },
            ]),
        );
        renderDoctor();

        expect(screen.getByRole('heading', { name: 'Available Slots for 2026-12-22' })).toBeTruthy();
        expect(await screen.findByRole('button', { name: '09:00 – 09:30' })).toBeTruthy();
        expect(screen.getByRole('button', { name: '09:30 – 10:00' })).toBeTruthy();

        expect(fetchMock).toHaveBeenCalledWith(
            '/doctors/1/availability?date=2026-12-22',
            expect.objectContaining({ method: 'GET', credentials: 'same-origin' }),
        );
        const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
        expect(headers.get('Accept')).toBe('application/json');
        expect(replace).not.toHaveBeenCalled();
    });

    it('shows a loading state while availability is pending', async () => {
        let resolveFetch!: (response: Response) => void;
        const pending = new Promise<Response>((resolve) => {
            resolveFetch = resolve;
        });
        mockFetch(() => pending);
        renderDoctor();

        expect(screen.getByRole('status').textContent).toContain('Loading availability…');

        resolveFetch(availability([{ start: '09:00', end: '09:30' }]));
        expect(await screen.findByRole('button', { name: /09:00/ })).toBeTruthy();
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('refetches on date change and keeps ?date= in sync without leaving the page', async () => {
        const fetchMock = mockFetch((input) => {
            const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
            if (url.includes('date=2026-12-23')) {
                return availability([{ start: '10:00', end: '10:30' }], '2026-12-23');
            }
            return availability([{ start: '09:00', end: '09:30' }]);
        });
        renderDoctor();

        expect(await screen.findByRole('button', { name: /09:00/ })).toBeTruthy();

        fireEvent.change(screen.getByLabelText('Appointment Date'), { target: { value: '2026-12-23' } });

        await waitFor(() => {
            expect(replace).toHaveBeenCalledWith({
                url: '/doctors/1?date=2026-12-23',
                preserveState: true,
                preserveScroll: true,
            });
        });
        expect(screen.getByRole('heading', { name: 'Available Slots for 2026-12-23' })).toBeTruthy();
        expect(await screen.findByRole('button', { name: /10:00/ })).toBeTruthy();
        expect(screen.queryByRole('button', { name: /09:00/ })).toBeNull();
        expect(fetchMock).toHaveBeenCalledWith(
            '/doctors/1/availability?date=2026-12-23',
            expect.objectContaining({ method: 'GET' }),
        );
    });

    it('shows an empty state when the selected date has no open slots', async () => {
        mockFetch(() => availability([]));
        renderDoctor();

        expect(await screen.findByText(/No open slots are available for this date/)).toBeTruthy();
        expect(screen.queryByRole('button', { name: /09:00/ })).toBeNull();
    });

    it('shows a structured error and retries availability on demand', async () => {
        let attempt = 0;
        const fetchMock = mockFetch(() => {
            attempt += 1;
            if (attempt === 1) {
                return jsonResponse(
                    {
                        error: {
                            code: 'BOOKING_WINDOW_EXCEEDED',
                            message: 'appointments may be booked up to 7 days in advance',
                        },
                    },
                    422,
                );
            }
            return availability([{ start: '11:00', end: '11:30' }]);
        });
        renderDoctor();

        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toContain('appointments may be booked up to 7 days in advance');

        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

        expect(await screen.findByRole('button', { name: /11:00/ })).toBeTruthy();
        expect(fetchMock).toHaveBeenCalledTimes(2);
        expect(screen.queryByRole('alert')).toBeNull();
    });
});
