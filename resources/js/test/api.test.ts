import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

import { ApiError, api } from '@/lib/api';

function jsonResponse(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
    });
}

beforeEach(() => {
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
});

describe('api client', () => {
    it('sends JSON headers, serialized body, and the XSRF token on writes', async () => {
        document.cookie = 'XSRF-TOKEN=token%20value; path=/';
        const fetchMock = vi.fn(() => Promise.resolve(jsonResponse({ id: 7 }, 201)));
        vi.stubGlobal('fetch', fetchMock);

        const result = await api<{ id: number }>('/appointments', {
            method: 'POST',
            body: { doctor_id: 1 },
        });

        expect(result).toEqual({ id: 7 });
        const [path, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
        expect(path).toBe('/appointments');
        expect(init.method).toBe('POST');
        expect(init.body).toBe('{"doctor_id":1}');
        const headers = new Headers(init.headers);
        expect(headers.get('Accept')).toBe('application/json');
        expect(headers.get('Content-Type')).toBe('application/json');
        expect(headers.get('X-XSRF-TOKEN')).toBe('token value');
    });

    it('normalizes validation failures to field errors', async () => {
        document.cookie = 'XSRF-TOKEN=token; path=/';
        vi.stubGlobal(
            'fetch',
            vi.fn(() =>
                Promise.resolve(
                    jsonResponse(
                        {
                            message: 'The patient name field is required.',
                            errors: {
                                patient_name: ['The patient name field is required.'],
                                patient_email: ['The patient email field must be a valid email address.'],
                            },
                        },
                        422,
                    ),
                ),
            ),
        );

        const error = await api('/appointments', { method: 'POST', body: {} }).catch((err: unknown) => err);

        expect(error).toBeInstanceOf(ApiError);
        const apiError = error as ApiError;
        expect(apiError.status).toBe(422);
        expect(apiError.code).toBe('VALIDATION_ERROR');
        expect(apiError.message).toBe('The patient name field is required.');
        expect(apiError.fieldErrors).toEqual({
            patient_name: 'The patient name field is required.',
            patient_email: 'The patient email field must be a valid email address.',
        });
    });

    it('normalizes structured API error envelopes', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(() =>
                Promise.resolve(
                    jsonResponse(
                        {
                            error: {
                                code: 'SLOT_TAKEN',
                                message: 'slot is already booked',
                                details: { start_time: '09:00' },
                            },
                        },
                        422,
                    ),
                ),
            ),
        );

        const error = await api('/appointments', { method: 'POST', body: {} }).catch((err: unknown) => err);

        expect(error).toBeInstanceOf(ApiError);
        const apiError = error as ApiError;
        expect(apiError.status).toBe(422);
        expect(apiError.code).toBe('SLOT_TAKEN');
        expect(apiError.message).toBe('slot is already booked');
        expect(apiError.details).toEqual({ start_time: '09:00' });
    });

    it('wraps network failures in a normalized API error', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
        );

        const error = await api('/doctors/1/availability?date=2026-12-22').catch((err: unknown) => err);

        expect(error).toBeInstanceOf(ApiError);
        const apiError = error as ApiError;
        expect(apiError.status).toBe(0);
        expect(apiError.code).toBe('NETWORK_ERROR');
    });
});
