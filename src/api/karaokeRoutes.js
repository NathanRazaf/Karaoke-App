import {API_BASE_URL, adminHeaders, handleApiResponse} from "./api.js";

export async function getSessionByCode(code) {
    const response = await fetch(`${API_BASE_URL}/sessions/by-code/${code}`, {
        method: 'GET',
        headers: {
            'Content-Type': 'application/json'
        }
    });

    return handleApiResponse(response);
}

export async function getSession(id) {
    const response = await fetch(`${API_BASE_URL}/sessions/${id}`);

    return handleApiResponse(response);
}

export async function createSession(title, admin_password, access_code = null) {
    const response = await fetch(`${API_BASE_URL}/sessions`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            title,
            admin_password,
            ...(access_code && { access_code })
        })
    });

    return handleApiResponse(response);
}

export async function loginAsAdmin(id, password) {
    const response = await fetch(`${API_BASE_URL}/sessions/${id}/login`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({password})
    });

    return handleApiResponse(response);
}

export async function updateSession(id, title, token) {
    const response = await fetch(`${API_BASE_URL}/sessions/${id}`, {
        method: 'PUT',
        headers: adminHeaders(token),
        body: JSON.stringify({title})
    });

    return handleApiResponse(response);
}

export async function deleteSession(id, token) {
    const response = await fetch(`${API_BASE_URL}/sessions/${id}`, {
        method: 'DELETE',
        headers: adminHeaders(token)
    });

    return handleApiResponse(response);
}