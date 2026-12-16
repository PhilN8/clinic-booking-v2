export type FieldErrors = Record<string, string>;

export class ApiError extends Error {
    readonly status: number;
    readonly code: string;
    readonly fieldErrors: FieldErrors;
    readonly details?: Record<string, unknown>;

    constructor(
        status: number,
        code: string,
        message: string,
        options: { fieldErrors?: FieldErrors; details?: Record<string, unknown> } = {},
    ) {
        super(message);
        this.name = 'ApiError';
        this.status = status;
        this.code = code;
        this.fieldErrors = options.fieldErrors ?? {};
        this.details = options.details;
    }
}

export interface ApiRequestOptions {
    method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
    body?: unknown;
    signal?: AbortSignal;
    headers?: HeadersInit;
}

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readCookie(name: string): string | null {
    if (typeof document === 'undefined') {
        return null;
    }

    const prefix = `${name}=`;
    const entry = document.cookie.split('; ').find((part) => part.startsWith(prefix));
    return entry ? decodeURIComponent(entry.slice(prefix.length)) : null;
}

function normalizeFieldErrors(errors: unknown): FieldErrors {
    if (!isObject(errors)) {
        return {};
    }

    const fieldErrors: FieldErrors = {};
    for (const [field, value] of Object.entries(errors)) {
        if (typeof value === 'string') {
            fieldErrors[field] = value;
        } else if (Array.isArray(value) && typeof value[0] === 'string') {
            fieldErrors[field] = value[0];
        }
    }
    return fieldErrors;
}

function normalizeError(status: number, payload: unknown, fallbackMessage: string): ApiError {
    if (isObject(payload)) {
        const envelope = payload.error;
        if (isObject(envelope)) {
            const code = typeof envelope.code === 'string' ? envelope.code : 'HTTP_ERROR';
            const message = typeof envelope.message === 'string' ? envelope.message : fallbackMessage;
            const details = isObject(envelope.details) ? envelope.details : undefined;
            return new ApiError(status, code, message, {
                details,
                fieldErrors: normalizeFieldErrors(payload.errors),
            });
        }

        const message = typeof payload.message === 'string' ? payload.message : fallbackMessage;
        const fieldErrors = normalizeFieldErrors(payload.errors);
        const code = Object.keys(fieldErrors).length > 0 ? 'VALIDATION_ERROR' : 'HTTP_ERROR';
        return new ApiError(status, code, message, { fieldErrors });
    }

    return new ApiError(status, 'HTTP_ERROR', fallbackMessage);
}

async function parsePayload(response: Response): Promise<unknown> {
    if (response.status === 204) {
        return undefined;
    }

    const contentType = response.headers.get('Content-Type') ?? '';
    if (contentType.includes('application/json')) {
        try {
            return await response.json();
        } catch {
            return undefined;
        }
    }

    const text = await response.text();
    if (!text) {
        return undefined;
    }
    try {
        return JSON.parse(text);
    } catch {
        return undefined;
    }
}

export async function api<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
    const { method = 'GET', body, signal, headers } = options;

    const requestHeaders = new Headers(headers);
    requestHeaders.set('Accept', 'application/json');
    if (body !== undefined) {
        requestHeaders.set('Content-Type', 'application/json');
    }
    if (method !== 'GET') {
        const csrfToken = readCookie('XSRF-TOKEN');
        if (csrfToken) {
            requestHeaders.set('X-XSRF-TOKEN', csrfToken);
        }
    }

    let response: Response;
    try {
        response = await fetch(path, {
            method,
            headers: requestHeaders,
            credentials: 'same-origin',
            body: body === undefined ? undefined : JSON.stringify(body),
            signal,
        });
    } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
            throw error;
        }
        throw new ApiError(0, 'NETWORK_ERROR', 'Unable to reach the server. Check your connection and try again.');
    }

    const payload = await parsePayload(response);
    if (!response.ok) {
        throw normalizeError(response.status, payload, `Request failed with status ${response.status}.`);
    }

    return payload as T;
}
