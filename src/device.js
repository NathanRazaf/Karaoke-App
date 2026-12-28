// What this browser remembers
import { randomHex } from './server.js';

const NAME = 'karaokeUsername';

// The site used to keep the name in a cookie
const nameCookie = () => document.cookie.split('; ').find(c => c.startsWith(`${NAME}=`))?.slice(NAME.length + 1);
export const guestName = () => localStorage.getItem(NAME) ?? nameCookie() ?? '';
export const setGuestName = (name) => localStorage.setItem(NAME, name);

// Marks the songs this browser added. Only sent to our own server, which never shows it to anyone.
export function guestId() {
    let id = localStorage.getItem('karaokitGuestId');
    if (!id) {
        id = randomHex(16);
        localStorage.setItem('karaokitGuestId', id);
    }
    return id;
}

// Wrong codes are limited per network, so the code is only used to get in. After that the session ID is used.
const idKey = (code) => `karaokeSessionId_${code}`;
const tokenKey = (code) => `karaokeAdminToken_${code}`;

export const sessionId = (code) => localStorage.getItem(idKey(code));
export const rememberSession = (code, id) => localStorage.setItem(idKey(code), id);
export const hostToken = (code) => localStorage.getItem(tokenKey(code));
export const rememberHost = (code, token) => localStorage.setItem(tokenKey(code), token);
export const forgetHost = (code) => localStorage.removeItem(tokenKey(code));
export function forgetSession(code) {
    localStorage.removeItem(idKey(code));
    forgetHost(code);
}
