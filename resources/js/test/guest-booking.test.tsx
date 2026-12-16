import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ComponentProps, type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import DoctorPage from '@/pages/Clinic/Doctor';
import { type AuthUser, type Doctor, type Slot } from '@/types/clinic';

const { replace, pageState } = vi.hoisted(() => ({
    replace: vi.fn(),
    pageState: { user: null as AuthUser | null },
}));

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
    router: { replace },
    usePage: () => ({ url: '/doctors/1', props: { auth: { user: pageState.user } } }),
}));

const doctor: Doctor = {
    id: 1,
    name: 'Dr. Alice Nguyen',
    start_working_hour: '09:00',
    end_working_hour: '17:00',
};

const slots: Slot[] = [
    { start: '09:00', end: '09:30' },
    { start: '09:30', end: '10:00' },
];

function jsonResponse(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function availabilityResponse(available: Slot[] = slots) {
    return jsonResponse({ doctor_id: doctor.id, date: '2026-12-22', slots: available });
}

interface RequestRecord {
    url: string;
    method: string;
    headers: Headers;
    body: Record<string, unknown> | null;
}

type FetchHandler = (request: RequestRecord) => Promise<Response> | Response;

function mockFetch(handler: FetchHandler) {
    const requests: RequestRecord[] = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        const headers = new Headers(init?.headers);
        const request: RequestRecord = {
            url,
            method: init?.method ?? 'GET',
            headers,
            body: typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : null,
        };
        requests.push(request);
        return handler(request);
    });
    vi.stubGlobal('fetch', fetchMock);
    return { fetchMock, requests };
}

async function renderDoctor(props: Partial<ComponentProps<typeof DoctorPage>> = {}) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    render(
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
    return { client, user: userEvent.setup() };
}

beforeEach(() => {
    replace.mockClear();
    pageState.user = null;
});

describe('guest booking flow', () => {
    it('moves from slot to details to review, confirms, and refreshes availability', async () => {
        let booked = false;
        const { requests } = mockFetch((request) => {
            if (request.method === 'GET') {
                return availabilityResponse(booked ? [slots[1]] : slots);
            }
            booked = true;
            return jsonResponse(
                {
                    id: 42,
                    doctor_id: 1,
                    patient_id: 7,
                    appointment_date: '2026-12-22',
                    start_time: '09:00',
                    end_time: '09:30',
                    status: 'booked',
                    cancellation_reason: null,
                    cancelled_at: null,
                    created_at: '2026-12-16T10:00:00Z',
                    rescheduled_from_id: null,
                },
                201,
            );
        });
        const { user } = await renderDoctor();

        await user.click(await screen.findByRole('button', { name: '09:00 – 09:30' }));
        expect(screen.getByRole('heading', { name: 'Your details' })).toBeTruthy();

        await user.type(screen.getByLabelText('Your Full Name'), 'Samuel Kiprop');
        await user.type(screen.getByLabelText('Email address'), 'samuel@example.com');
        await user.click(screen.getByRole('button', { name: 'Continue to review' }));

        expect(screen.getByRole('heading', { name: 'Review & confirm' })).toBeTruthy();
        expect(screen.getAllByText('Samuel Kiprop').length).toBeGreaterThan(0);
        expect(screen.getAllByText('samuel@example.com').length).toBeGreaterThan(0);
        expect(screen.getAllByText('09:00 – 09:30').length).toBeGreaterThan(0);

        await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

        expect(await screen.findByRole('heading', { name: 'Booking confirmed' })).toBeTruthy();
        expect(screen.getAllByText('Dr. Alice Nguyen').length).toBeGreaterThan(0);
        expect(screen.getAllByText('Samuel Kiprop').length).toBeGreaterThan(0);
        expect(screen.getByRole('button', { name: 'Book another' })).toBeTruthy();

        const post = requests.find((request) => request.method === 'POST');
        expect(post?.url).toBe('/appointments');
        expect(post?.headers.get('Accept')).toBe('application/json');
        expect(post?.headers.get('Content-Type')).toBe('application/json');
        expect(post?.body).toEqual({
            doctor_id: 1,
            appointment_date: '2026-12-22',
            start_time: '09:00',
            patient_name: 'Samuel Kiprop',
            patient_email: 'samuel@example.com',
        });

        await waitFor(() => {
            expect(screen.queryByRole('button', { name: '09:00 – 09:30' })).toBeNull();
        });
        expect(requests.filter((request) => request.method === 'GET').length).toBeGreaterThanOrEqual(2);

        await user.click(screen.getByRole('button', { name: 'Book another' }));
        expect(screen.getByRole('heading', { name: 'Available Slots for 2026-12-22' })).toBeTruthy();
        expect(screen.getByRole('button', { name: '09:30 – 10:00' })).toBeTruthy();
        expect(screen.queryByRole('heading', { name: 'Booking confirmed' })).toBeNull();
    });

    it('validates name, contact, and email inline before showing the review step', async () => {
        mockFetch(() => availabilityResponse());
        const { user } = await renderDoctor();

        await user.click(await screen.findByRole('button', { name: '09:00 – 09:30' }));
        await user.click(screen.getByRole('button', { name: 'Continue to review' }));

        expect(screen.getByRole('heading', { name: 'Your details' })).toBeTruthy();
        expect(screen.getByText('Enter your full name.')).toBeTruthy();
        expect(screen.getByText('Provide an email address or a phone number (at least one).')).toBeTruthy();

        await user.type(screen.getByLabelText('Your Full Name'), 'Samuel Kiprop');
        await user.type(screen.getByLabelText('Email address'), 'not-an-email');
        await user.click(screen.getByRole('button', { name: 'Continue to review' }));

        expect(screen.getByText('Enter a valid email address.')).toBeTruthy();
        expect(screen.getByRole('heading', { name: 'Your details' })).toBeTruthy();
        expect(screen.queryByRole('heading', { name: 'Review & confirm' })).toBeNull();
    });

    it('accepts a phone number as the only contact method', async () => {
        const { requests } = mockFetch((request) => {
            if (request.method === 'GET') return availabilityResponse();
            return jsonResponse(
                {
                    id: 43,
                    doctor_id: 1,
                    patient_id: 8,
                    appointment_date: '2026-12-22',
                    start_time: '09:00',
                    end_time: '09:30',
                    status: 'booked',
                    cancellation_reason: null,
                    cancelled_at: null,
                    created_at: '2026-12-16T10:00:00Z',
                    rescheduled_from_id: null,
                },
                201,
            );
        });
        const { user } = await renderDoctor();

        await user.click(await screen.findByRole('button', { name: '09:00 – 09:30' }));
        await user.type(screen.getByLabelText('Your Full Name'), 'Phone Guest');
        await user.type(screen.getByLabelText('Phone number'), '0712345678');
        await user.click(screen.getByRole('button', { name: 'Continue to review' }));

        expect(screen.getByRole('heading', { name: 'Review & confirm' })).toBeTruthy();
        expect(screen.getAllByText('Not provided')).toHaveLength(1);

        await user.click(screen.getByRole('button', { name: 'Confirm booking' }));
        expect(await screen.findByRole('heading', { name: 'Booking confirmed' })).toBeTruthy();

        const post = requests.find((request) => request.method === 'POST');
        expect(post?.body).toEqual({
            doctor_id: 1,
            appointment_date: '2026-12-22',
            start_time: '09:00',
            patient_name: 'Phone Guest',
            patient_phone: '0712345678',
        });
    });

    it('prevents duplicate submissions while a booking request is pending', async () => {
        let resolvePost!: (response: Response) => void;
        const pendingPost = new Promise<Response>((resolve) => {
            resolvePost = resolve;
        });
        const { fetchMock } = mockFetch((request) => {
            if (request.method === 'GET') return availabilityResponse();
            return pendingPost;
        });
        const { user } = await renderDoctor();

        await user.click(await screen.findByRole('button', { name: '09:00 – 09:30' }));
        await user.type(screen.getByLabelText('Your Full Name'), 'Pending Guest');
        await user.type(screen.getByLabelText('Phone number'), '0712345678');
        await user.click(screen.getByRole('button', { name: 'Continue to review' }));
        await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

        const pendingButton = screen.getByRole('button', { name: 'Booking…' }) as HTMLButtonElement;
        expect(pendingButton.disabled).toBe(true);
        expect(screen.getByRole('button', { name: 'Edit details' }).hasAttribute('disabled')).toBe(true);
        await user.click(pendingButton);

        const postCalls = fetchMock.mock.calls.filter((call) => {
            const init = call[1] as RequestInit | undefined;
            return init?.method === 'POST';
        });
        expect(postCalls).toHaveLength(1);

        resolvePost(
            jsonResponse(
                {
                    id: 44,
                    doctor_id: 1,
                    patient_id: 9,
                    appointment_date: '2026-12-22',
                    start_time: '09:00',
                    end_time: '09:30',
                    status: 'booked',
                    cancellation_reason: null,
                    cancelled_at: null,
                    created_at: '2026-12-16T10:00:00Z',
                    rescheduled_from_id: null,
                },
                201,
            ),
        );
        expect(await screen.findByRole('heading', { name: 'Booking confirmed' })).toBeTruthy();
    });

    it('maps server validation errors back to the details step without losing input', async () => {
        mockFetch((request) => {
            if (request.method === 'GET') return availabilityResponse();
            return jsonResponse(
                {
                    message: 'The patient email has already been taken.',
                    errors: {
                        patient_email: ['The patient email has already been taken.'],
                    },
                },
                422,
            );
        });
        const { user } = await renderDoctor();

        await user.click(await screen.findByRole('button', { name: '09:00 – 09:30' }));
        await user.type(screen.getByLabelText('Your Full Name'), 'Server Error Guest');
        await user.type(screen.getByLabelText('Email address'), 'taken@example.com');
        await user.click(screen.getByRole('button', { name: 'Continue to review' }));
        await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

        expect(await screen.findByRole('heading', { name: 'Your details' })).toBeTruthy();
        expect(screen.getByText('The patient email has already been taken.')).toBeTruthy();
        expect((screen.getByLabelText('Your Full Name') as HTMLInputElement).value).toBe('Server Error Guest');
        expect((screen.getByLabelText('Email address') as HTMLInputElement).value).toBe('taken@example.com');
    });

    it('shows a visible message when the server rejects the slot', async () => {
        mockFetch((request) => {
            if (request.method === 'GET') return availabilityResponse();
            return jsonResponse(
                {
                    error: {
                        code: 'SLOT_TAKEN',
                        message: 'That appointment slot has already been booked.',
                        details: { appointment_date: '2026-12-22', start_time: '09:00' },
                    },
                },
                409,
            );
        });
        const { user } = await renderDoctor();

        await user.click(await screen.findByRole('button', { name: '09:00 – 09:30' }));
        await user.type(screen.getByLabelText('Your Full Name'), 'Conflict Guest');
        await user.type(screen.getByLabelText('Phone number'), '0712345678');
        await user.click(screen.getByRole('button', { name: 'Continue to review' }));
        await user.click(screen.getByRole('button', { name: 'Confirm booking' }));

        const alert = await screen.findByRole('alert');
        expect(alert.textContent).toContain('That appointment slot has already been booked.');
        expect(screen.getByRole('heading', { name: 'Review & confirm' })).toBeTruthy();
    });
});

describe('signed-in patient booking', () => {
    it('books under the account identity without guest fields', async () => {
        pageState.user = {
            id: 2,
            name: 'Alice Muthoni',
            email: 'patient@clinic.local',
            role: 'patient',
            doctor_id: null,
            patient_id: 1,
        };
        const { requests } = mockFetch((request) => {
            if (request.method === 'GET') return availabilityResponse();
            return jsonResponse(
                {
                    id: 50,
                    doctor_id: 1,
                    patient_id: 1,
                    appointment_date: '2026-12-22',
                    start_time: '09:30',
                    end_time: '10:00',
                    status: 'booked',
                    cancellation_reason: null,
                    cancelled_at: null,
                    created_at: '2026-12-16T10:00:00Z',
                    rescheduled_from_id: null,
                },
                201,
            );
        });
        const { user } = await renderDoctor();

        await user.click(await screen.findByRole('button', { name: '09:30 – 10:00' }));

        expect(screen.getByRole('heading', { name: 'Review & confirm' })).toBeTruthy();
        expect(screen.getByText('Booking under your account')).toBeTruthy();
        expect(screen.getByText('Alice Muthoni · patient@clinic.local')).toBeTruthy();
        expect(screen.queryByLabelText('Your Full Name')).toBeNull();

        await user.click(screen.getByRole('button', { name: 'Confirm booking' }));
        expect(await screen.findByRole('heading', { name: 'Booking confirmed' })).toBeTruthy();
        expect(screen.getAllByText('Alice Muthoni').length).toBeGreaterThan(0);

        const post = requests.find((request) => request.method === 'POST');
        expect(post?.body).toEqual({
            doctor_id: 1,
            appointment_date: '2026-12-22',
            start_time: '09:30',
        });
    });
});
