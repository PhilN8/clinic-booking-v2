import { ApiError } from '@/lib/api';

export function validateWorkingHoursClient(start: string, end: string): { start?: string; end?: string } {
    const hhmm = /^([01]\d|2[0-3]):([0-5]\d)$/;
    const errors: { start?: string; end?: string } = {};

    const startMatch = hhmm.exec(start.trim());
    const endMatch = hhmm.exec(end.trim());
    if (!startMatch) {
        errors.start = 'Use 24-hour HH:MM format (e.g. 08:00).';
    } else if (Number(startMatch[2]) % 30 !== 0) {
        errors.start = 'Working hours must align to 30-minute boundaries.';
    }

    if (!endMatch) {
        errors.end = 'Use 24-hour HH:MM format (e.g. 17:00).';
    } else if (Number(endMatch[2]) % 30 !== 0) {
        errors.end = 'Working hours must align to 30-minute boundaries.';
    }

    if (startMatch && endMatch && !errors.start && !errors.end) {
        const startMins = Number(startMatch[1]) * 60 + Number(startMatch[2]);
        const endMins = Number(endMatch[1]) * 60 + Number(endMatch[2]);
        if (endMins <= startMins) {
            errors.end = 'End working hour must be after start working hour.';
        }
    }

    return errors;
}

export function mapDoctorApiError(
    error: unknown,
    fallback: string,
): {
    formError: string;
    fieldErrors: Record<string, string>;
} {
    if (!(error instanceof ApiError)) {
        return { formError: fallback, fieldErrors: {} };
    }
    const fieldErrors: Record<string, string> = { ...error.fieldErrors };
    if (error.code === 'INVALID_WORKING_HOURS') {
        if (error.message.includes('start_working_hour')) {
            fieldErrors.start_working_hour = error.message;
        } else {
            fieldErrors.end_working_hour = error.message;
        }
    } else if (error.code === 'USER_EMAIL_TAKEN' || error.code === 'INVALID_ROLE') {
        fieldErrors.email = error.message;
    } else if (error.code === 'INVALID_REQUEST') {
        if (error.message.includes('name')) {
            fieldErrors.name = error.message;
        } else if (error.message.includes('email')) {
            fieldErrors.email = error.message;
        }
    }
    return { formError: error.message, fieldErrors };
}
