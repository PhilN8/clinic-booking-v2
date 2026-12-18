import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { ToastProvider } from '@/components/ui/Toast';
import AdminDoctors from '@/pages/Admin/Doctors';
import { type Doctor, type PaginatedResponse } from '@/types/clinic';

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
        url: '/admin/doctors',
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

function requestUrl(input: RequestInfo | URL): string {
    return typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
}

function jsonResponse(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

function makeDoctor(overrides: Partial<Doctor> = {}): Doctor {
    return {
        id: 1,
        user_id: 2,
        name: 'Dr. Amina Okafor',
        start_working_hour: '08:00',
        end_working_hour: '17:00',
        ...overrides,
    };
}

function makeDoctorsResponse(
    rows: Doctor[],
    overrides: Partial<PaginatedResponse<Doctor>['meta']> = {},
): PaginatedResponse<Doctor> {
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

function renderDoctors() {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    render(
        <QueryClientProvider client={client}>
            <ToastProvider>
                <AdminDoctors
                    todayDate="2026-12-22"
                    maxBookingDate="2027-01-21"
                    maxBookingDays={30}
                    clinicTz="Africa/Nairobi"
                />
            </ToastProvider>
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    routerPost.mockClear();
});

describe('admin doctors page', () => {
    it('loads doctors, supports search, and handles error retry', async () => {
        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce(
                jsonResponse({ error: { code: 'SERVER_ERROR', message: 'Doctors unavailable' } }, 500),
            )
            .mockImplementation(async () => jsonResponse(makeDoctorsResponse([makeDoctor()])));
        vi.stubGlobal('fetch', fetchMock);

        const user = userEvent.setup();
        renderDoctors();

        await waitFor(() => {
            expect(screen.getByRole('alert').textContent).toContain('Doctors unavailable');
        });

        await user.click(screen.getByRole('button', { name: 'Retry' }));
        await waitFor(() => {
            expect(screen.getByText('Dr. Amina Okafor')).toBeTruthy();
        });

        await user.type(screen.getByLabelText('Search doctors'), 'Amina');
        await waitFor(() => {
            const urls = (fetchMock.mock.calls as unknown[][]).map((call) => String(call[0]));
            expect(urls.some((url) => url.includes('q=Amina'))).toBe(true);
        });
    });

    it('validates working hours and creates/edits doctors with toast feedback', async () => {
        const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = requestUrl(input);
            if (url.startsWith('/admin/data/doctors') && (!init?.method || init.method === 'GET')) {
                return jsonResponse(makeDoctorsResponse([makeDoctor()]));
            }
            if (url === '/admin/data/doctors' && init?.method === 'POST') {
                return jsonResponse(
                    makeDoctor({
                        id: 9,
                        name: 'Dr. Wanjiku Njoroge',
                        start_working_hour: '08:30',
                        end_working_hour: '16:30',
                    }),
                    201,
                );
            }
            if (url === '/admin/data/doctors/1' && init?.method === 'PATCH') {
                return jsonResponse(
                    makeDoctor({
                        id: 1,
                        name: 'Dr. Amina Updated',
                        start_working_hour: '09:00',
                        end_working_hour: '16:00',
                    }),
                );
            }
            return jsonResponse({}, 404);
        });
        vi.stubGlobal('fetch', fetchMock);

        const user = userEvent.setup();
        renderDoctors();

        await waitFor(() => {
            expect(screen.getByText('Dr. Amina Okafor')).toBeTruthy();
        });

        await user.click(screen.getByRole('button', { name: 'Add doctor' }));
        await user.type(screen.getByLabelText('Name'), 'Dr. Wanjiku Njoroge');
        await user.type(screen.getByLabelText('Email'), 'wanjiku@clinic.local');
        const startInput = screen.getByLabelText('Start working hour');
        await user.clear(startInput);
        await user.type(startInput, '08:15');
        await user.click(screen.getByRole('button', { name: 'Create doctor' }));

        expect(screen.getByText('Working hours must align to 30-minute boundaries.')).toBeTruthy();

        await user.clear(startInput);
        await user.type(startInput, '08:30');
        const endInput = screen.getByLabelText('End working hour');
        await user.clear(endInput);
        await user.type(endInput, '16:30');
        await user.click(screen.getByRole('button', { name: 'Create doctor' }));

        await waitFor(() => {
            expect(screen.getByRole('status').textContent).toContain('Doctor Dr. Wanjiku Njoroge created.');
        });

        await user.click(screen.getByRole('button', { name: 'Edit' }));
        const editName = screen.getByLabelText('Name');
        await user.clear(editName);
        await user.type(editName, 'Dr. Amina Updated');
        await user.click(screen.getByRole('button', { name: 'Save changes' }));

        await waitFor(() => {
            expect(screen.getByText('Doctor Dr. Amina Updated updated.')).toBeTruthy();
        });
    });
});
