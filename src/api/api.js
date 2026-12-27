export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000/api';

// The free server sleeps when nobody uses it and needs about a minute to wake up
const SLOW_AFTER = 5_000;
const TIMEOUT = 75_000;
const RETRY_DELAY = 3_000;
const GIVE_UP_AFTER = 180_000;

export class ApiError extends Error {
    constructor(message, statusCode) {
        super(message);
        this.name = 'ApiError';
        this.statusCode = statusCode;
    }
}

// Lets <WakingNotice> know when something is waiting for the server
let waiting = 0;
const listeners = new Set();
const changeWaiting = (change) => {
    waiting += change;
    listeners.forEach(listener => listener());
};
export const isWaiting = () => waiting > 0;
export const onWaitingChange = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

// Whoever creates something picks its ID, so the server can tell a repeated request from a new one
const newId = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(12)), byte => byte.toString(16).padStart(2, '0')).join('');

// Keeps the ID in a ref, so pressing the button again after an error still counts as the same request.
// Changed content is a new request.
export function idFor(ref, content) {
    const key = JSON.stringify(content);
    if (ref.current?.key !== key) ref.current = { key, id: newId() };
    return ref.current.id;
}

// Returns null if the answer didn't come from our server: no connection, or Render's own "starting" page
async function tryOnce(url, options) {
    try {
        const response = await fetch(url, { ...options, signal: AbortSignal.timeout(TIMEOUT) });
        const isJson = response.headers.get('Content-Type')?.includes('json');
        if (!isJson && (response.ok || [502, 503, 504].includes(response.status))) return null;
        return { status: response.status, data: isJson ? await response.json() : {} };
    } catch {
        return null;
    }
}

// Repeats the request until the server answers. Only use it for requests that are safe to repeat:
// ones that read, that set a fixed value, or that create something with an ID from idFor().
export async function request(path, { method = 'GET', body, token, retry = true } = {}) {
    const options = {
        method,
        headers: {
            ...(body && { 'Content-Type': 'application/json' }),
            ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: body && JSON.stringify(body)
    };
    const started = Date.now();
    let shown = false;
    const showNotice = () => {
        if (!shown && retry) {
            shown = true;
            changeWaiting(1);
        }
    };
    const slowTimer = setTimeout(showNotice, SLOW_AFTER);

    try {
        for (;;) {
            const answer = await tryOnce(API_BASE_URL + path, options);
            if (answer?.data.success) return answer.data;
            if (answer) throw new ApiError(answer.data.error || `HTTP Error ${answer.status}`, answer.status);
            if (!retry || Date.now() - started > GIVE_UP_AFTER) {
                throw new ApiError("The server isn't responding. Please check your connection and try again.", 0);
            }
            showNotice();
            await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
        }
    } finally {
        clearTimeout(slowTimer);
        if (shown) changeWaiting(-1);
    }
}

// Called as soon as anyone opens the site, so the server is up by the time they need it. One silent try is
// enough to wake it, and nobody is waiting for the answer. Not /health: some ad blockers block that.
export const wakeServer = () => fetch(new URL('/', API_BASE_URL)).catch(() => {});
