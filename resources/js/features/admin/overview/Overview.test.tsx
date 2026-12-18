import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import AdminOverview from '@/pages/Admin/Overview';
import { type AdminOverviewData } from '@/features/admin/overview/types';

const { routerPost, replace, pageState } = vi.hoisted(() => ({
    routerPost: vi.fn(),
    replace: vi.fn(),
    pageState: { url: '/admin' },
}));

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ href, children, ...rest }: { href: string; children: ReactNode } & Record<string, unknown>) => (
        <a href={href} {...rest}>
            {children}
        </a>
    ),
    router: { post: routerPost, replace },
    usePage: () => ({
        url: pageState.url,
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

function jsonResponse(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function makeOverview(overrides: Partial<AdminOverviewData> = {}): AdminOverviewData {
    const trend = Array.from({ length: 14 }, (_, index) => ({
        date: new Date(Date.UTC(2026, 11, 22 + index)).toISOString().slice(0, 10),
        count: index === 0 ? 2 : index === 1 || index === 13 ? 1 : 0,
    }));
    return {
        metrics: {
            today_appointments: 2,
            upcoming_booked: 5,
            cancelled_last_7_days: 1,
            doctors: 5,
            patients: 2,
        },
        trend,
        today_schedule: [
            {
                id: 1,
                doctor_id: 1,
                doctor_name: 'Dr. Amina Okafor',
                patient_id: 1,
                patient_name: 'Alice Muthoni',
                appointment_date: '2026-12-22',
                start_time: '09:00',
                end_time: '09:30',
                status: 'booked',
            },
            {
                id: 2,
                doctor_id: 2,
                doctor_name: 'Dr. David Kamau',
                patient_id: 2,
                patient_name: 'Brian Otieno',
                appointment_date: '2026-12-22',
                start_time: '10:00',
                end_time: '10:30',
                status: 'booked',
            },
        ],
        today_date: '2026-12-22',
        clinic_tz: 'Africa/Nairobi',
        ...overrides,
    };
}

function mockFetch(handler: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response> | Response) {
    const fetchMock = vi.fn(handler);
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
}

function renderOverview() {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    render(
        <QueryClientProvider client={client}>
            <AdminOverview
                todayDate="2026-12-22"
                maxBookingDate="2027-01-21"
                maxBookingDays={30}
                clinicTz="Africa/Nairobi"
            />
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    routerPost.mockClear();
    replace.mockClear();
    pageState.url = '/admin';
});

describe('admin overview', () => {
    it('renders metrics, the 14-day trend, today schedule, quick actions, and shell navigation', async () => {
        const fetchMock = mockFetch(() => jsonResponse(makeOverview()));
        renderOverview();

        expect(screen.getByRole('heading', { name: 'Overview' })).toBeTruthy();
        expect(await screen.findByText("Today's schedule")).toBeTruthy();

        const metricsRegion = screen.getByRole('region', { name: 'Clinic metrics' });
        expect(within(metricsRegion).getByText("Today's appointments").parentElement?.textContent).toContain('2');
        expect(within(metricsRegion).getByText('Upcoming booked').parentElement?.textContent).toContain('5');
        expect(within(metricsRegion).getByText('Cancelled (last 7 days)').parentElement?.textContent).toContain('1');
        expect(within(metricsRegion).getByText('Doctors').parentElement?.textContent).toContain('5');
        expect(within(metricsRegion).getByText('Patients').parentElement?.textContent).toContain('2');

        expect(
            screen.getByRole('img', {
                name: 'Booked appointments over the next 14 days, Dec 22 to Jan 4',
            }),
        ).toBeTruthy();
        expect(screen.getByText(/14-day total: 4/)).toBeTruthy();
        expect(screen.getByText('Dec 22: 2 booked')).toBeTruthy();

        expect(screen.getByText('Alice Muthoni')).toBeTruthy();
        expect(screen.getByText('Dr. Amina Okafor')).toBeTruthy();
        expect(screen.getByText('09:00 – 09:30')).toBeTruthy();
        expect(screen.getByText('Brian Otieno')).toBeTruthy();
        expect(screen.getByText('Dr. David Kamau')).toBeTruthy();

        const bookLink = screen.getByRole('link', { name: 'Book appointment' });
        expect(bookLink.getAttribute('href')).toBe('/admin/appointments');
        const addDoctorLink = screen.getByRole('link', { name: 'Add doctor' });
        expect(addDoctorLink.getAttribute('href')).toBe('/admin/doctors');

        const nav = screen.getByRole('navigation', { name: 'Admin' });
        expect(within(nav).getByRole('link', { name: 'Overview' }).getAttribute('aria-current')).toBe('page');
        expect(within(nav).getByRole('link', { name: 'Appointments' }).getAttribute('href')).toBe(
            '/admin/appointments',
        );
        expect(within(nav).getByRole('link', { name: 'Doctors' }).getAttribute('href')).toBe('/admin/doctors');
        expect(within(nav).getByRole('link', { name: 'Users' }).getAttribute('href')).toBe('/admin/users');

        expect(fetchMock).toHaveBeenCalledWith(
            '/admin/data/overview',
            expect.objectContaining({ method: 'GET', credentials: 'same-origin' }),
        );
        const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
        expect(headers.get('Accept')).toBe('application/json');
    });

    it('toggles the mobile navigation from the menu button', async () => {
        mockFetch(() => jsonResponse(makeOverview()));
        const user = userEvent.setup();
        renderOverview();

        const menuButton = screen.getByRole('button', { name: 'Menu' });
        expect(menuButton.getAttribute('aria-expanded')).toBe('false');
        expect(menuButton.getAttribute('aria-controls')).toBe('admin-sidebar');

        await user.click(menuButton);
        expect(screen.getByRole('button', { name: 'Close' }).getAttribute('aria-expanded')).toBe('true');

        await user.click(screen.getByRole('button', { name: 'Close' }));
        expect(screen.getByRole('button', { name: 'Menu' }).getAttribute('aria-expanded')).toBe('false');
    });

    it('shows a loading state while the overview is pending', async () => {
        let resolveFetch!: (response: Response) => void;
        const pending = new Promise<Response>((resolve) => {
            resolveFetch = resolve;
        });
        mockFetch(() => pending);
        renderOverview();

        expect(screen.getByRole('status').textContent).toContain('Loading overview…');

        resolveFetch(jsonResponse(makeOverview()));
        expect(await screen.findByText("Today's schedule")).toBeTruthy();
        expect(screen.queryByRole('status')).toBeNull();
    });

    it('shows an error state and retries the overview query', async () => {
        let attempt = 0;
        const fetchMock = mockFetch(() => {
            attempt += 1;
            if (attempt === 1) {
                return jsonResponse(
                    { error: { code: 'INTERNAL_ERROR', message: 'Could not load overview data.' } },
                    500,
                );
            }
            return jsonResponse(makeOverview());
        });
        renderOverview();

        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toContain('Could not load overview data.');

        fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

        expect(await screen.findByText("Today's schedule")).toBeTruthy();
        await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('renders the empty schedule state on quiet days', async () => {
        mockFetch(() =>
            jsonResponse(
                makeOverview({
                    today_schedule: [],
                    metrics: {
                        today_appointments: 0,
                        upcoming_booked: 0,
                        cancelled_last_7_days: 0,
                        doctors: 5,
                        patients: 2,
                    },
                }),
            ),
        );
        renderOverview();

        expect(await screen.findByText('No appointments scheduled for today.')).toBeTruthy();
        expect(screen.getByRole('img', { name: /Booked appointments over the next 14 days/ })).toBeTruthy();
    });
});
