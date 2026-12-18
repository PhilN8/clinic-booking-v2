import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { ToastProvider } from '@/components/ui/Toast';
import AdminUsers from '@/pages/Admin/Users';
import { type ManagedUser } from '@/features/admin/users/types';
import { type PaginatedResponse } from '@/types/clinic';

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
        url: '/admin/users',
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

function makeUser(overrides: Partial<ManagedUser> = {}): ManagedUser {
    return {
        id: 1,
        name: 'Clinic Admin',
        email: 'admin@clinic.local',
        role: 'admin',
        ...overrides,
    };
}

function makeUsersResponse(
    rows: ManagedUser[],
    overrides: Partial<PaginatedResponse<ManagedUser>['meta']> = {},
): PaginatedResponse<ManagedUser> {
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

function renderUsers() {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });
    render(
        <QueryClientProvider client={client}>
            <ToastProvider>
                <AdminUsers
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

describe('admin users page', () => {
    it('shows error and retries, then searches, filters roles, paginates, and clears filters', async () => {
        const admin = makeUser();
        const alice = makeUser({ id: 7, name: 'Alice Muthoni', email: 'patient@clinic.local', role: 'patient' });

        const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            if (init?.method && init.method !== 'GET') {
                return jsonResponse({}, 404);
            }
            const url = requestUrl(input);
            if (url.includes('role=doctor')) {
                return jsonResponse(makeUsersResponse([]));
            }
            if (url.includes('page=2')) {
                return jsonResponse(
                    makeUsersResponse([alice], {
                        current_page: 2,
                        per_page: 10,
                        total: 12,
                        last_page: 2,
                    }),
                );
            }
            return jsonResponse(
                makeUsersResponse([admin, alice], {
                    current_page: 1,
                    per_page: 10,
                    total: 12,
                    last_page: 2,
                }),
            );
        });
        fetchMock.mockResolvedValueOnce(
            jsonResponse({ error: { code: 'SERVER_ERROR', message: 'Users unavailable' } }, 500),
        );
        vi.stubGlobal('fetch', fetchMock);

        const user = userEvent.setup();
        renderUsers();

        await waitFor(() => {
            expect(screen.getByRole('alert').textContent).toContain('Users unavailable');
        });

        await user.click(screen.getByRole('button', { name: 'Retry' }));
        await waitFor(() => {
            expect(screen.getByText('Alice Muthoni')).toBeTruthy();
        });

        expect(screen.getByRole('table').textContent).toContain('patient@clinic.local');

        await user.click(screen.getByRole('button', { name: 'Next' }));
        await waitFor(() => {
            const urls = (fetchMock.mock.calls as unknown[][]).map((call) => requestUrl(call[0] as RequestInfo | URL));
            expect(urls.some((url) => url.includes('page=2'))).toBe(true);
        });

        await user.type(screen.getByLabelText('Search users'), 'alice');
        await waitFor(() => {
            const urls = (fetchMock.mock.calls as unknown[][]).map((call) => requestUrl(call[0] as RequestInfo | URL));
            expect(urls.some((url) => url.includes('q=alice'))).toBe(true);
        });

        await user.selectOptions(screen.getByLabelText('Filter by role'), 'doctor');
        await waitFor(() => {
            const urls = (fetchMock.mock.calls as unknown[][]).map((call) => requestUrl(call[0] as RequestInfo | URL));
            expect(urls.some((url) => url.includes('role=doctor'))).toBe(true);
        });

        await waitFor(() => {
            expect(screen.getByText('No users found')).toBeTruthy();
        });

        await user.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]);
        await waitFor(() => {
            expect(screen.getByText('Alice Muthoni')).toBeTruthy();
        });

        await waitFor(() => {
            const lastUrl = requestUrl(fetchMock.mock.calls.at(-1)?.[0] as RequestInfo | URL);
            expect(lastUrl).not.toContain('q=');
            expect(lastUrl).not.toContain('role=');
            expect(lastUrl).toContain('page=1');
        });
        expect(screen.getByText('Alice Muthoni')).toBeTruthy();
    });

    it('changes a user role with pending, success, and refresh feedback', async () => {
        let alice = makeUser({ id: 7, name: 'Alice Muthoni', email: 'patient@clinic.local', role: 'patient' });
        let resolvePatch: ((response: Response) => void) | undefined;
        const patchPromise = new Promise<Response>((resolve) => {
            resolvePatch = resolve;
        });

        const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = requestUrl(input);
            if (url === '/admin/data/users/7/role' && init?.method === 'PATCH') {
                try {
                    return await patchPromise;
                } finally {
                    alice = { ...alice, role: 'doctor' };
                }
            }
            return jsonResponse(makeUsersResponse([alice]));
        });
        vi.stubGlobal('fetch', fetchMock);

        const user = userEvent.setup();
        renderUsers();

        await waitFor(() => {
            expect(screen.getByText('Alice Muthoni')).toBeTruthy();
        });

        await user.click(screen.getByRole('button', { name: 'Change role' }));

        const saveButton = screen.getByRole('button', { name: 'Save role' }) as HTMLButtonElement;
        expect(saveButton.disabled).toBe(true);

        await user.selectOptions(screen.getByLabelText('New role'), 'doctor');
        expect(saveButton.disabled).toBe(false);

        const getCallsBeforeSave = fetchMock.mock.calls.length;
        await user.click(saveButton);

        await waitFor(() => {
            expect(screen.getByRole('button', { name: 'Saving…' })).toBeTruthy();
        });
        expect((screen.getByRole('button', { name: 'Saving…' }) as HTMLButtonElement).disabled).toBe(true);

        const patchCall = (fetchMock.mock.calls as unknown[][]).find(
            (call) => requestUrl(call[0] as RequestInfo | URL) === '/admin/data/users/7/role',
        );
        expect(patchCall?.[1]).toMatchObject({ method: 'PATCH', body: JSON.stringify({ role: 'doctor' }) });

        resolvePatch?.(
            jsonResponse(makeUser({ id: 7, name: 'Alice Muthoni', email: 'patient@clinic.local', role: 'doctor' })),
        );

        await waitFor(() => {
            expect(screen.getByRole('status').textContent).toContain('Role updated: Alice Muthoni is now Doctor.');
        });

        await waitFor(() => {
            expect(fetchMock.mock.calls.length).toBeGreaterThan(getCallsBeforeSave + 1);
        });
        await waitFor(() => {
            expect(within(screen.getByRole('table')).getByText('Doctor')).toBeTruthy();
        });
        expect(screen.queryByRole('button', { name: 'Save role' })).toBeNull();
    });

    it('shows error feedback when a role change fails', async () => {
        const alice = makeUser({ id: 7, name: 'Alice Muthoni', email: 'patient@clinic.local', role: 'patient' });

        const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
            const url = requestUrl(input);
            if (url === '/admin/data/users/7/role' && init?.method === 'PATCH') {
                return jsonResponse(
                    { error: { code: 'INVALID_ROLE', message: 'role must be admin, doctor, or patient' } },
                    422,
                );
            }
            return jsonResponse(makeUsersResponse([alice]));
        });
        vi.stubGlobal('fetch', fetchMock);

        const user = userEvent.setup();
        renderUsers();

        await waitFor(() => {
            expect(screen.getByText('Alice Muthoni')).toBeTruthy();
        });

        await user.click(screen.getByRole('button', { name: 'Change role' }));
        await user.selectOptions(screen.getByLabelText('New role'), 'admin');
        await user.click(screen.getByRole('button', { name: 'Save role' }));

        await waitFor(() => {
            const alerts = screen.getAllByRole('alert');
            expect(alerts.some((alert) => alert.textContent?.includes('role must be admin, doctor, or patient'))).toBe(
                true,
            );
        });

        expect(screen.getByRole('button', { name: 'Save role' })).toBeTruthy();
        expect(within(screen.getByRole('table')).getByText('Patient')).toBeTruthy();
    });
});
