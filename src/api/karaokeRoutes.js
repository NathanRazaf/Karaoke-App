import { request } from "./api.js";

export const getSessionByCode = (code) =>
    request(`/sessions/by-code/${code}`);

export const getSession = (id) =>
    request(`/sessions/${id}`);

// id comes from newId(), see request()
export const createSession = (id, title, admin_password, access_code = null) =>
    request('/sessions', { method: 'POST', body: { id, title, admin_password, ...(access_code && { access_code }) } });

export const loginAsAdmin = (id, password) =>
    request(`/sessions/${id}/login`, { method: 'POST', body: { password } });

export const updateSession = (id, title, token) =>
    request(`/sessions/${id}`, { method: 'PUT', body: { title }, token });

export const deleteSession = (id, token) =>
    request(`/sessions/${id}`, { method: 'DELETE', token });
