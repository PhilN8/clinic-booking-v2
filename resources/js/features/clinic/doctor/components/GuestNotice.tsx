import { Link } from '@inertiajs/react';

import { type AuthUser } from '@/types/clinic';

interface GuestNoticeProps {
    maxBookingDays: number;
    authUser: AuthUser | null;
}

export function GuestNotice({ maxBookingDays, authUser }: GuestNoticeProps) {
    return (
        <div className="mb-6 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700">
            Guest bookings can be made up to {maxBookingDays} days ahead. Provide an email address to receive
            appointment confirmations.{' '}
            {!authUser && (
                <>
                    Patient accounts can book up to 30 days ahead and manage appointments online.{' '}
                    <Link
                        href="/register"
                        className="rounded-sm font-medium text-sky-700 hover:text-sky-800 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                    >
                        Register
                    </Link>{' '}
                    or{' '}
                    <Link
                        href="/login"
                        className="rounded-sm font-medium text-sky-700 hover:text-sky-800 focus-visible:ring-2 focus-visible:ring-sky-200 focus-visible:outline-none"
                    >
                        log in
                    </Link>
                    .
                </>
            )}
        </div>
    );
}
