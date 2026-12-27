import { request } from "./api.js";

export const getKaraokeItems = (sessionId) =>
    request(`/sessions/${sessionId}/items`);

export const getKaraokeItem = (sessionId, itemId) =>
    request(`/sessions/${sessionId}/items/${itemId}`);

// id comes from newId(), see request()
export const createKaraokeItem = (sessionId, id, username, song) =>
    request(`/sessions/${sessionId}/items`, { method: 'POST', body: { id, username, ...song } });

export const getSongSuggestions = (text) =>
    request(`/songs/suggestions?q=${encodeURIComponent(text)}`, { retry: false });

// Sets the given fields rather than toggling them, so repeating it changes nothing
export const updateKaraokeItem = (sessionId, itemId, fields, token) =>
    request(`/sessions/${sessionId}/items/${itemId}`, { method: 'PUT', body: fields, token });

export const deleteKaraokeItem = (sessionId, itemId, token) =>
    request(`/sessions/${sessionId}/items/${itemId}`, { method: 'DELETE', token });
