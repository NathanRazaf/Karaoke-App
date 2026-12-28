import { guestId } from './device.js';

// Without a setting, the site's own address is used: "npm run dev" passes /api on to the local server
const API = new URL(import.meta.env.VITE_API_BASE_URL || '/api', window.location.href).href;

// The free server sleeps when nobody uses it and needs about a minute to wake up
const SLOW_AFTER = 5_000;
const RETRY_DELAY = 3_000;
const PATIENT = { timeout: 75_000, giveUpAfter: 180_000 };
const QUICK = { timeout: 20_000, giveUpAfter: 20_000 }; // for buttons on a page that already works

// code: what went wrong, see errorText() in errors.js. wait: seconds until it's worth trying again.
// tries: more than 1 if an earlier try may have worked, although its answer got lost.
export class ApiError extends Error {
    constructor(code, status = 0, wait = 0, tries = 1) {
        super(code);
        this.name = 'ApiError';
        this.code = code;
        this.status = status;
        this.wait = wait;
        this.tries = tries;
    }
}

// Lets the "Waking up the server" screen know when something is waiting for the server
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

// crypto.randomUUID() doesn't exist on http pages, such as a phone opening this computer's address
export const randomHex = (bytes) =>
    Array.from(crypto.getRandomValues(new Uint8Array(bytes)), byte => byte.toString(16).padStart(2, '0')).join('');

// Whoever creates something picks its ID, so the server can tell a repeated request from a new one.
// Keeps the ID in a ref, so pressing the button again after an error still counts as the same request.
// Changed content is a new request.
export function idFor(ref, content) {
    const key = JSON.stringify(content);
    if (ref.current?.key !== key) ref.current = { key, id: randomHex(12) };
    return ref.current.id;
}

// Returns null if the answer didn't come from our server: no connection, or Render's own "starting" page
async function tryOnce(url, options, timeout) {
    try {
        const response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) });
        const isJson = response.headers.get('Content-Type')?.includes('json');
        if (!isJson && (response.ok || [500, 502, 503, 504].includes(response.status))) return null;
        return { status: response.status, data: isJson ? await response.json() : {} };
    } catch {
        return null;
    }
}

// Repeats the request until the server answers. Only use it for requests that are safe to repeat:
// ones that read, that set a fixed value, or that create something with an ID from idFor().
// patient: nothing else to look at yet, so wait for a sleeping server and say so.
export async function request(path, { method = 'GET', body, token, retry = true, patient = false, keepalive } = {}) {
    const { timeout, giveUpAfter } = patient ? PATIENT : QUICK;
    const options = {
        method,
        keepalive,
        headers: {
            'X-Guest-Id': guestId(),
            ...(body && { 'Content-Type': 'application/json' }),
            ...(token && { 'Authorization': `Bearer ${token}` })
        },
        body: body && JSON.stringify(body)
    };
    const started = Date.now();
    let shown = false;
    const showWaking = () => {
        if (!shown && patient) {
            shown = true;
            changeWaiting(1);
        }
    };
    const slowTimer = setTimeout(showWaking, SLOW_AFTER);

    try {
        for (let tries = 1; ; tries++) {
            const answer = await tryOnce(API + path, options, timeout);
            if (answer?.data.success) return answer.data;
            if (answer) throw new ApiError(answer.data.code ?? 'server_error', answer.status, answer.data.retry_after, tries);
            if (!retry || Date.now() - started > giveUpAfter) throw new ApiError('no_answer');
            options.keepalive = false; // in case this browser refuses it
            await new Promise(resolve => setTimeout(resolve, RETRY_DELAY));
        }
    } finally {
        clearTimeout(slowTimer);
        if (shown) changeWaiting(-1);
    }
}

// Called as soon as anyone opens the site, so the server is up by the time they need it. One silent try is
// enough to wake it, and nobody is waiting for the answer. Not /health: some ad blockers block that.
export const wakeServer = () => fetch(new URL('/', API)).catch(() => {});

// Sessions
export const getSessionByCode = (code) =>
    request(`/sessions/by-code/${code}`, { patient: true });

export const getSession = (id) =>
    request(`/sessions/${id}`, { patient: true });

// For the update every 5 seconds: the next one comes soon anyway
export const pollSession = (id) =>
    request(`/sessions/${id}`, { retry: false });

// id comes from idFor(), see request()
export const createSession = (id, title, admin_password, access_code) =>
    request('/sessions', {
        method: 'POST',
        patient: true,
        body: { id, title, admin_password, ...(access_code && { access_code }) }
    });

export const loginAsAdmin = (id, password) =>
    request(`/sessions/${id}/login`, { method: 'POST', body: { password } });

export const updateSession = (id, title, token) =>
    request(`/sessions/${id}`, { method: 'PUT', body: { title }, token });

export const deleteSession = (id, token) =>
    request(`/sessions/${id}`, { method: 'DELETE', token });

// Songs
const item = (sessionId, itemId) => `/sessions/${sessionId}/items/${itemId}`;

export const getSuggestions = (text) =>
    request(`/songs/suggestions?q=${encodeURIComponent(text)}`, { retry: false });

export const searchVideos = (sessionId, text) =>
    request(`/sessions/${sessionId}/search?q=${encodeURIComponent(text)}`);

export const lookAtLink = (sessionId, link) =>
    request(`/sessions/${sessionId}/video?url=${encodeURIComponent(link)}`);

// id comes from idFor(), see request()
export const addItem = (sessionId, id, username, video_url) =>
    request(`/sessions/${sessionId}/items`, { method: 'POST', body: { id, username, video_url } });

// These set a fixed value rather than toggling it, so repeating them changes nothing
export const setSung = (sessionId, itemId, is_completed, token) =>
    request(item(sessionId, itemId), { method: 'PUT', body: { is_completed }, token });

// keepalive: arrives even if the page is closed or hidden behind the video right away
export const playItem = (sessionId, itemId, token) =>
    request(`${item(sessionId, itemId)}/now-singing`, { method: 'PUT', token, keepalive: true });

export const cancelPlay = (sessionId, itemId, token) =>
    request(`${item(sessionId, itemId)}/now-singing`, { method: 'DELETE', token });

export const removeItem = (sessionId, itemId, token) =>
    request(item(sessionId, itemId), { method: 'DELETE', token });

export const undoRemove = (sessionId, itemId, token) =>
    request(`${item(sessionId, itemId)}/undo-remove`, { method: 'POST', token });
