import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import Index from '@/pages/Clinic/Index';
import { type Doctor } from '@/types/clinic';

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));

let currentUrl = '/doctors';

vi.mock('@inertiajs/react', () => ({
    Head: () => null,
    Link: ({ href, children }: { href: string; children: ReactNode }) => <a href={href}>{children}</a>,
    router: { replace },
    usePage: () => ({ url: currentUrl, props: { auth: { user: null } }, flash: {} }),
}));

const doctors: Doctor[] = [
    { id: 1, name: 'Dr. Alice Nguyen', start_working_hour: '09:00', end_working_hour: '17:00' },
    { id: 2, name: 'Dr. Bob Carter', start_working_hour: '08:00', end_working_hour: '16:00' },
    { id: 3, name: 'Dr. Carmen Ortiz', start_working_hour: '10:00', end_working_hour: '18:00' },
];

function renderIndex(props: Partial<Parameters<typeof Index>[0]> = {}) {
    return render(<Index doctors={doctors} todayDate="2026-12-16" clinicTz="UTC" {...props} />);
}

beforeEach(() => {
    replace.mockClear();
    currentUrl = '/doctors';
});

describe('doctor directory', () => {
    it('lists every doctor when there is no search query', () => {
        renderIndex();

        expect(screen.getByRole('heading', { name: 'Clinic Doctors' })).toBeTruthy();
        expect(screen.getByText('Dr. Alice Nguyen')).toBeTruthy();
        expect(screen.getByText('Dr. Bob Carter')).toBeTruthy();
        expect(screen.getByText('Dr. Carmen Ortiz')).toBeTruthy();
        expect(screen.getByText('3 doctors available.')).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Clear search query' })).toBeNull();
    });

    it('filters doctors instantly by name as the visitor types', async () => {
        const user = userEvent.setup();
        renderIndex();

        await user.type(screen.getByLabelText('Search doctors'), 'alice');

        expect(screen.getByText('Dr. Alice Nguyen')).toBeTruthy();
        expect(screen.queryByText('Dr. Bob Carter')).toBeNull();
        expect(screen.queryByText('Dr. Carmen Ortiz')).toBeNull();
        expect(screen.getByText(/1 of 3 doctors match/)).toBeTruthy();
    });

    it('syncs the search query to the URL with Inertia replace semantics', async () => {
        const user = userEvent.setup();
        renderIndex();

        await user.type(screen.getByLabelText('Search doctors'), 'Alice');

        await waitFor(() => {
            expect(replace).toHaveBeenCalledWith({
                url: '/doctors?q=Alice',
                preserveState: true,
                preserveScroll: true,
            });
        });
    });

    it('encodes special characters in the synced URL', async () => {
        const user = userEvent.setup();
        renderIndex();

        await user.type(screen.getByLabelText('Search doctors'), 'a&b');

        await waitFor(() => {
            expect(replace).toHaveBeenCalledWith({
                url: '/doctors?q=a%26b',
                preserveState: true,
                preserveScroll: true,
            });
        });
    });

    it('restores the search from the ?q= query string on load', () => {
        currentUrl = '/doctors?q=carter';

        renderIndex();

        expect((screen.getByLabelText('Search doctors') as HTMLInputElement).value).toBe('carter');
        expect(screen.getByText('Dr. Bob Carter')).toBeTruthy();
        expect(screen.queryByText('Dr. Alice Nguyen')).toBeNull();
        expect(replace).not.toHaveBeenCalled();
    });

    it('clears the filter and URL from the inline clear button', async () => {
        const user = userEvent.setup();
        renderIndex();

        await user.type(screen.getByLabelText('Search doctors'), 'alice');
        await waitFor(() => {
            expect(replace).toHaveBeenCalledWith({
                url: '/doctors?q=alice',
                preserveState: true,
                preserveScroll: true,
            });
        });
        await user.click(screen.getByRole('button', { name: 'Clear search query' }));

        expect((screen.getByLabelText('Search doctors') as HTMLInputElement).value).toBe('');
        expect(screen.getByText('Dr. Bob Carter')).toBeTruthy();
        expect(screen.getByText('Dr. Carmen Ortiz')).toBeTruthy();
        await waitFor(() => {
            expect(replace).toHaveBeenCalledWith({
                url: '/doctors',
                preserveState: true,
                preserveScroll: true,
            });
        });
    });

    it('shows an empty state with a clear-search action when nothing matches', async () => {
        const user = userEvent.setup();
        renderIndex();

        await user.type(screen.getByLabelText('Search doctors'), 'zzz');

        expect(screen.getByRole('heading', { name: /No doctors match/ })).toBeTruthy();
        expect(screen.getByText(/Try a different name/)).toBeTruthy();

        await user.click(screen.getByRole('button', { name: 'Clear search' }));

        expect(screen.getByText('Dr. Alice Nguyen')).toBeTruthy();
        expect(screen.getByText('Dr. Bob Carter')).toBeTruthy();
        expect(screen.getByText('Dr. Carmen Ortiz')).toBeTruthy();
    });

    it('explains when the clinic has no doctors at all', () => {
        renderIndex({ doctors: [] });

        expect(screen.getByRole('heading', { name: 'No doctors are available yet' })).toBeTruthy();
        expect(screen.queryByLabelText('Search doctors')).toBeTruthy();
    });
});
