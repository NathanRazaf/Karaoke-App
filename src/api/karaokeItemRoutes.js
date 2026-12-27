import {API_BASE_URL, adminHeaders, handleApiResponse} from "./api.js";

export async function getKaraokeItems(sessionId) {
    const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}/items`, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json'
        }
    });

    return handleApiResponse(response);
}

export async function createKaraokeItem(sessionId, username, song) {
    const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}/items`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({username, ...song})
    });

    return handleApiResponse(response);
}

export async function getSongSuggestions(text) {
    const response = await fetch(`${API_BASE_URL}/songs/suggestions?q=${encodeURIComponent(text)}`);

    return handleApiResponse(response);
}

export async function getKaraokeItem(sessionId, itemId) {
    const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}/items/${itemId}`, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json'
        }
    });

    return handleApiResponse(response);
}

export async function updateKaraokeItem(sessionId, itemId, username, video_url, title, token) {
    const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}/items/${itemId}`, {
        method: 'PUT',
        headers: adminHeaders(token),
        body: JSON.stringify({username, video_url, title})
    });

    return handleApiResponse(response);
}

export async function deleteKaraokeItem(sessionId, itemId, token) {
    const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}/items/${itemId}`, {
        method: 'DELETE',
        headers: adminHeaders(token)
    });

    return handleApiResponse(response);
}

export async function toggleKaraokeItemCompletion(sessionId, itemId, token) {
    const response = await fetch(`${API_BASE_URL}/sessions/${sessionId}/items/${itemId}/toggle`, {
        method: 'PATCH',
        headers: adminHeaders(token)
    });

    return handleApiResponse(response);
}