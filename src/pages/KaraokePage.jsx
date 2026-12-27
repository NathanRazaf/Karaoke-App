import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router';
import KaraokeItem from '../components/KaraokePage/KaraokeItem.jsx';
import { getSession, getSessionByCode, loginAsAdmin } from "../api/karaokeRoutes.js";
import { createKaraokeItem, deleteKaraokeItem, updateKaraokeItem } from "../api/karaokeItemRoutes.js";
import { ApiError, newId } from "../api/api.js";
import SessionHeader from "../components/KaraokePage/SessionHeader.jsx";
import AddSongForm from "../components/KaraokePage/AddSongForm.jsx";
import AdminControls from "../components/KaraokePage/AdminControls.jsx";
import cookieUtils from "../utils/cookieUtils.js";



// Alert component for non-critical errors
function ErrorAlert({ message, onDismiss }) {
    if (!message) return null;

    return (
        <div className="alert alert-warning alert-dismissible fade show" role="alert">
            <i className="bi bi-exclamation-triangle me-2"></i>
            {message}
            <button type="button" className="btn-close" onClick={onDismiss}></button>
        </div>
    );
}

// A shared link leads straight here, so new guests haven't given their name yet
function NameForm({ onSubmit }) {
    const [name, setName] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        if (name.trim()) onSubmit(name.trim());
    };

    return (
        <div className="min-vh-100 d-flex align-items-center justify-content-center px-3">
            <form className="card shadow w-100" style={{ maxWidth: '400px' }} onSubmit={handleSubmit}>
                <div className="card-body p-4">
                    <h1 className="h3 mb-3">🎤 You're invited to sing!</h1>
                    <label className="form-label" htmlFor="guestName">What's your name?</label>
                    <input
                        type="text"
                        className="form-control form-control-lg"
                        id="guestName"
                        autoComplete="nickname"
                        autoFocus
                        maxLength={50}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />
                    <div className="form-text mb-3">Shown next to the songs you add</div>
                    <button type="submit" className="btn btn-primary btn-lg w-100" disabled={!name.trim()}>
                        Join session
                    </button>
                </div>
            </form>
        </div>
    );
}

function KaraokePage() {
    const { code } = useParams();
    const navigate = useNavigate();
    const [username, setUsername] = useState(() => cookieUtils.get('karaokeUsername'));
    const [karaokeSession, setKaraokeSession] = useState(null);
    const [loading, setLoading] = useState(true);
    const [criticalError, setCriticalError] = useState(null);
    const [alertMessage, setAlertMessage] = useState('');
    const [showAddForm, setShowAddForm] = useState(false);
    const sessionIdKey = `karaokeSessionId_${code}`;
    const tokenKey = `karaokeAdminToken_${code}`;
    const [adminToken, setAdminToken] = useState(() => localStorage.getItem(tokenKey));
    const isAdmin = Boolean(adminToken);
    const [showAdminLogin, setShowAdminLogin] = useState(false);
    const [adminPassword, setAdminPassword] = useState('');
    const [adminError, setAdminError] = useState('');
    const [showCompletedSongs, setShowCompletedSongs] = useState(false);
    const [newItem, setNewItem] = useState({ title: '', artist: '' });
    const pendingSong = useRef(null);

    // Wrong codes are limited per network, so the code is only used to get in.
    // After that the session ID is used, including when the page is reloaded.
    const loadSession = async (silentUpdate) => {
        const knownId = localStorage.getItem(sessionIdKey);
        if (knownId) {
            try {
                return await getSession(knownId);
            } catch (err) {
                if (silentUpdate || err.statusCode !== 404) throw err;
                localStorage.removeItem(sessionIdKey); // an older session that had the same code
            }
        }
        const response = await getSessionByCode(code);
        localStorage.setItem(sessionIdKey, response.data._id);
        return response;
    };

    // Fetch session data
    const fetchData = async (silentUpdate = false) => {
        try {
            const response = await loadSession(silentUpdate);
            if (!response.data) {
                setCriticalError('Karaoke session not found');
                return;
            }
            setKaraokeSession(prevSession => {
                if (!prevSession || JSON.stringify(prevSession) !== JSON.stringify(response.data)) {
                    return response.data;
                }
                return prevSession;
            });
        } catch (err) {
            if (silentUpdate && err.statusCode === 404) {
                setCriticalError('This karaoke session has ended');
            } else if (!silentUpdate) {
                setCriticalError(err instanceof ApiError ? err.message : 'An unexpected error occurred');
            }
        } finally {
            if (!silentUpdate) setLoading(false);
        }
    };

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- state is only set after the fetch resolves
        if (code && username) fetchData();
    }, [code, username]);

    const polling = Boolean(karaokeSession) && !criticalError;
    useEffect(() => {
        if (!polling) return;
        // The next one starts after the last one finished, so they can't pile up on a sleeping server
        let timer;
        let stopped = false;
        const refresh = async () => {
            await fetchData(true);
            if (!stopped) timer = setTimeout(refresh, 5000);
        };
        timer = setTimeout(refresh, 5000);
        return () => {
            stopped = true;
            clearTimeout(timer);
        };
    }, [code, polling]);

    // Handlers
    const handleAdminLogout = () => {
        localStorage.removeItem(tokenKey);
        setAdminToken(null);
    };

    const showActionError = (err, fallback) => {
        console.log(err);
        if (err instanceof ApiError && err.statusCode === 401) {
            handleAdminLogout();
            setAlertMessage('Your admin login has expired. Please log in again.');
        } else {
            // These explain what the user can do about it
            const explained = err instanceof ApiError && [0, 400, 404, 429, 503].includes(err.statusCode);
            setAlertMessage(explained ? err.message : fallback);
        }
    };

    const handleAdminLogin = async (e) => {
        e.preventDefault();
        if (!adminPassword.trim()) {
            setAdminError('Please enter the admin password');
            return;
        }
        try {
            const { data } = await loginAsAdmin(karaokeSession._id, adminPassword.trim());
            localStorage.setItem(tokenKey, data.token);
            setAdminToken(data.token);
            setShowAdminLogin(false);
            setAdminError('');
            setAdminPassword('');
        } catch (err) {
            setAdminError(err instanceof ApiError ? err.message : 'Login failed. Please try again.');
        }
    };

    const handleAddItem = async (song) => {
        setAlertMessage('');
        // Pressing the button again after an error is still the same song, unless it was changed
        const key = JSON.stringify(song);
        if (pendingSong.current?.key !== key) pendingSong.current = { key, id: newId() };
        try {
            await createKaraokeItem(
                karaokeSession._id,
                pendingSong.current.id,
                username || 'Anonymous',
                song
            );
            pendingSong.current = null;
            setLoading(true);
            await fetchData();
            setNewItem({ title: '', artist: '' });
            setShowAddForm(false);
        } catch (err) {
            showActionError(err, 'Failed to add song. Please try again.');
        }
    };

    const handleToggleComplete = async (itemId, isCompleted) => {
        if (!isAdmin) return;
        try {
            await updateKaraokeItem(karaokeSession._id, itemId, { is_completed: isCompleted }, adminToken);
            setKaraokeSession(prev => ({
                ...prev,
                items: prev.items.map(item =>
                    item.id === itemId ? { ...item, is_completed: isCompleted } : item
                )
            }));
        } catch (err) {
            showActionError(err, 'Failed to update song status. Please try again.');
        }
    };

    const handleDeleteItem = async (itemId) => {
        if (!isAdmin) return;
        try {
            await deleteKaraokeItem(karaokeSession._id, itemId, adminToken).catch(err => {
                if (err.statusCode !== 404) throw err; // 404: already gone, for example after a retry
            });
            setKaraokeSession(prev => ({
                ...prev,
                items: prev.items.filter(item => item.id !== itemId)
            }));
        } catch (err) {
            showActionError(err, 'Failed to delete song. Please try again.');
        }
    };

    if (!username) {
        return <NameForm onSubmit={(name) => {
            cookieUtils.set('karaokeUsername', name);
            setUsername(name);
        }} />;
    }

    if (loading) {
        return (
            <div className="min-vh-100 d-flex align-items-center justify-content-center">
                <div className="spinner-border text-primary" role="status">
                    <span className="visually-hidden">Loading...</span>
                </div>
            </div>
        );
    }

    if (criticalError) {
        return (
            <div className="min-vh-100 d-flex flex-column align-items-center justify-content-center">
                <div className="alert alert-danger text-center">
                    <h4>Error</h4>
                    <p>{criticalError}</p>
                    <button className="btn btn-primary" onClick={() => navigate('/')}>
                        Back to Home
                    </button>
                </div>
            </div>
        );
    }

    const { items = [] } = karaokeSession || {};
    const completedCount = items.filter(item => item.is_completed).length;
    const filteredItems = showCompletedSongs ? items : items.filter(item => !item.is_completed);

    // Find the next song to play (first incomplete song)
    const nextSongIndex = items.findIndex(item => !item.is_completed);

    return (
        <div className="min-vh-100 py-4">
            <div className="container">
                <div className="row mb-3">
                    <div className="col">
                        <button className="btn btn-outline-secondary" onClick={() => navigate('/')}>
                            <i className="bi bi-house me-2"></i>Back to Home
                        </button>
                    </div>
                </div>

                <div className="row mb-4">
                    <div className="col">
                        <SessionHeader session={karaokeSession} code={code} username={username} navigate={navigate} />
                        <div className="mt-3">
                            <div className="d-flex justify-content-between align-items-center">
                                <div className="d-flex gap-2">
                                    <button className="btn btn-primary" onClick={() => setShowAddForm(!showAddForm)}>
                                        <i className="bi bi-plus-circle me-2"></i>Add Song
                                    </button>
                                </div>
                                <AdminControls isAdmin={isAdmin} onLogout={handleAdminLogout} setShowAdminLogin={setShowAdminLogin} />
                            </div>
                        </div>
                    </div>
                </div>

                <ErrorAlert message={alertMessage} onDismiss={() => setAlertMessage('')} />

                {showAdminLogin && (
                    <div className="row mb-4">
                        <div className="col">
                            <div className="card border-warning">
                                <div className="card-body">
                                    <h5 className="card-title text-warning">
                                        <i className="bi bi-key me-2"></i>Admin Login
                                    </h5>
                                    <form onSubmit={handleAdminLogin}>
                                        <div className="row align-items-end">
                                            <div className="col-md-8 mb-3">
                                                <input
                                                    type="password"
                                                    className="form-control"
                                                    value={adminPassword}
                                                    onChange={(e) => setAdminPassword(e.target.value)}
                                                    placeholder="Enter admin password"
                                                    required
                                                />
                                            </div>
                                            <div className="col-md-4 mb-3">
                                                <div className="d-flex gap-2">
                                                    <button type="submit" className="btn btn-warning flex-fill">Login</button>
                                                    <button type="button" className="btn btn-secondary" onClick={() => {
                                                        setShowAdminLogin(false);
                                                        setAdminError('');
                                                        setAdminPassword('');
                                                    }}>Cancel</button>
                                                </div>
                                            </div>
                                        </div>
                                        {adminError && <div className="alert alert-danger">{adminError}</div>}
                                    </form>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                <AddSongForm
                    show={showAddForm}
                    onClose={() => setShowAddForm(false)}
                    onSubmit={handleAddItem}
                    newItem={newItem}
                    setNewItem={setNewItem}
                />

                <div className="row">
                    <div className="col">
                        <div className="d-flex justify-content-between align-items-center mb-3">
                            <h3 className="mb-0">
                                <i className="bi bi-music-note-list me-2"></i>Song Queue
                            </h3>
                            {completedCount > 0 && (
                                <button
                                    className={`btn ${showCompletedSongs ? 'btn-success' : 'btn-outline-success'}`}
                                    onClick={() => setShowCompletedSongs(!showCompletedSongs)}
                                >
                                    <i className={`bi ${showCompletedSongs ? 'bi-eye-slash' : 'bi-eye'} me-2`}></i>
                                    {showCompletedSongs ? 'Hide' : 'Show'} Completed ({completedCount})
                                </button>
                            )}
                        </div>

                        {filteredItems.length === 0 && items.length > 0 && !showCompletedSongs ? (
                            <div className="card">
                                <div className="card-body text-center py-5">
                                    <i className="bi bi-check-circle display-1 text-success mb-3"></i>
                                    <h5 className="text-muted">All songs completed!</h5>
                                    <button className="btn btn-outline-success" onClick={() => setShowCompletedSongs(true)}>
                                        View Completed Songs
                                    </button>
                                </div>
                            </div>
                        ) : items.length === 0 ? (
                            <div className="card">
                                <div className="card-body text-center py-5">
                                    <i className="bi bi-music-note-beamed display-1 text-muted mb-3"></i>
                                    <h5 className="text-muted">No songs in the queue yet</h5>
                                    <p className="text-muted">Be the first to add a song!</p>
                                </div>
                            </div>
                        ) : (
                            filteredItems.map((item) => {
                                const originalIndex = items.findIndex(originalItem => originalItem.id === item.id);
                                const isNextToPlay = originalIndex === nextSongIndex && !item.is_completed;

                                return (
                                    <KaraokeItem
                                        key={item.id}
                                        item={item}
                                        currentUsername={username || 'Anonymous'}
                                        isAdmin={isAdmin}
                                        isNextToPlay={isNextToPlay}
                                        onToggleComplete={() => handleToggleComplete(item.id, !item.is_completed)}
                                        onDelete={() => handleDeleteItem(item.id)}
                                    />
                                );
                            })
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default KaraokePage;