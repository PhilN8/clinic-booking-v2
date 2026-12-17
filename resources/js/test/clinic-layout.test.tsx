import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import ClinicLayout from '@/layouts/ClinicLayout';
import { type AuthUser } from '@/types/clinic';

const { routerPost, pageState } = vi.hoisted(() => ({
    routerPost: vi.fn(),
    pageState: {
        url: '/',
        props: { auth: { user: null as AuthUser | null } },
        flash: {} as Record<string, unknown>,
    },
}));

vi.mock('@inertiajs/react', () => ({
    Link: ({
        href,
        children,
        onClick,
        ...rest
    }: { href: string; children: ReactNode; onClick?: () => void } & Record<string, unknown>) => (
        <a href={href} onClick={onClick} {...rest}>
            {children}
        </a>
    ),
    router: { post: routerPost },
    usePage: () => pageState,
}));

const patient: AuthUser = {
    id: 7,
    name: 'Alice Muthoni',
    email: 'patient@clinic.local',
    role: 'patient',
    doctor_id: null,
    patient_id: 1,
};

beforeEach(() => {
    routerPost.mockClear();
    pageState.url = '/';
    pageState.props = { auth: { user: null } };
    pageState.flash = {};
});

describe('ClinicLayout', () => {
    it('renders flash messages, marks the active link, and toggles mobile navigation', async () => {
        pageState.url = '/my/appointments?tab=upcoming';
        pageState.props = { auth: { user: patient } };
        pageState.flash = { success: 'Appointment cancelled.', error: 'Could not reschedule.' };

        const user = userEvent.setup();
        render(
            <ClinicLayout clinicTz="Africa/Nairobi">
                <p>Page content</p>
            </ClinicLayout>,
        );

        expect(screen.getByText('Page content')).toBeTruthy();
        expect(screen.getByRole('status').textContent).toContain('Appointment cancelled.');
        expect(screen.getByRole('alert').textContent).toContain('Could not reschedule.');

        const primaryNav = screen.getByRole('navigation', { name: 'Primary navigation' });
        expect(within(primaryNav).getByRole('link', { name: 'My appointments' }).getAttribute('aria-current')).toBe(
            'page',
        );
        expect(within(primaryNav).getByRole('link', { name: 'Home' }).getAttribute('aria-current')).toBeNull();

        expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).toBeNull();
        const toggle = screen.getByRole('button', { name: 'Open navigation' });
        expect(toggle.getAttribute('aria-expanded')).toBe('false');

        await user.click(toggle);
        expect(screen.getByRole('button', { name: 'Close navigation' }).getAttribute('aria-expanded')).toBe('true');

        const mobileNav = screen.getByRole('navigation', { name: 'Mobile navigation' });
        expect(within(mobileNav).getByRole('link', { name: 'Doctors' })).toBeTruthy();

        await user.keyboard('{Escape}');
        expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).toBeNull();

        await user.click(screen.getByRole('button', { name: 'Open navigation' }));
        const reopenedNav = screen.getByRole('navigation', { name: 'Mobile navigation' });
        await user.click(within(reopenedNav).getByRole('link', { name: 'Home' }));
        expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).toBeNull();

        const logoutButtons = screen.getAllByRole('button', { name: 'Log out' });
        await user.click(logoutButtons[0]);
        expect(routerPost).toHaveBeenCalledWith('/logout');
    });

    it('shows guest auth actions and highlights the current section', () => {
        pageState.url = '/doctors?q=amina';

        render(
            <ClinicLayout>
                <p>Doctors page</p>
            </ClinicLayout>,
        );

        const primaryNav = screen.getByRole('navigation', { name: 'Primary navigation' });
        expect(within(primaryNav).getByRole('link', { name: 'Doctors' }).getAttribute('aria-current')).toBe('page');
        expect(within(primaryNav).queryByRole('link', { name: 'My appointments' })).toBeNull();

        expect(screen.getByRole('link', { name: 'Log in' }).getAttribute('href')).toBe('/login');
        expect(screen.getByRole('link', { name: 'Register' }).getAttribute('href')).toBe('/register');
        expect(screen.queryByRole('button', { name: 'Log out' })).toBeNull();
    });
});
