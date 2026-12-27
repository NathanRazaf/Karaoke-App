import { useEffect, useState } from 'react';
import { getSongSuggestions } from '../../api/karaokeItemRoutes.js';

// Finds a link even inside shared text such as "Watch this: https://youtu.be/..."
function findLink(text) {
    return text.match(/\S*youtu(?:\.be|be\.com)\/\S+/i)?.[0]
        ?? (/^\s*https?:\/\//i.test(text) ? text.trim() : null);
}

function AddSongForm({ show, onClose, onSubmit, newItem, setNewItem }) {
    const [submitting, setSubmitting] = useState(false);
    const [suggestions, setSuggestions] = useState([]);

    const link = findLink(newItem.title);
    const query = show && !link ? `${newItem.title} ${newItem.artist}`.trim() : '';
    const canSuggest = query.length >= 2;

    // Looks in our own database only; YouTube is searched on submit
    useEffect(() => {
        if (!canSuggest) return;
        let stale = false;
        const timer = setTimeout(async () => {
            const found = await getSongSuggestions(query).then(r => r.data, () => []);
            if (!stale) setSuggestions(found);
        }, 300);
        return () => {
            stale = true;
            clearTimeout(timer);
        };
    }, [canSuggest, query]);

    if (!show) return null;

    const addSong = async (song) => {
        setSubmitting(true);
        await onSubmit(song);
        setSubmitting(false);
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        addSong(link ? { video_url: link } : newItem);
    };

    return (
        <div className="row mb-4">
            <div className="col">
                <div className="card">
                    <div className="card-body">
                        <h5 className="card-title">Add New Song</h5>
                        <form onSubmit={handleSubmit}>
                            <div className="row">
                                <div className="col-md-6 mb-3">
                                    <label className="form-label" htmlFor="songTitle">Song title or YouTube link</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        id="songTitle"
                                        value={newItem.title}
                                        onChange={(e) => setNewItem(prev => ({ ...prev, title: e.target.value }))}
                                        placeholder="Enter song title or paste a YouTube link"
                                        required
                                    />
                                </div>
                                <div className="col-md-6 mb-3">
                                    <label className="form-label" htmlFor="songArtist">Artist</label>
                                    <input
                                        type="text"
                                        className="form-control"
                                        id="songArtist"
                                        disabled={Boolean(link)}
                                        value={newItem.artist}
                                        onChange={(e) => setNewItem(prev => ({ ...prev, artist: e.target.value }))}
                                        placeholder="Enter artist (optional)"
                                    />
                                </div>
                            </div>
                            {canSuggest && suggestions.length > 0 && (
                                <div className="mb-3">
                                    <div className="form-label" id="suggestionsLabel">Songs we already know (tap to add)</div>
                                    <div className="list-group" role="group" aria-labelledby="suggestionsLabel">
                                        {suggestions.map(song => (
                                            <button
                                                key={song.video_url}
                                                type="button"
                                                className="list-group-item list-group-item-action"
                                                disabled={submitting}
                                                onClick={() => addSong({ video_url: song.video_url })}
                                            >
                                                <i className="bi bi-music-note me-2"></i>{song.title}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                            <div className="d-flex gap-2">
                                <button type="submit" className="btn btn-success" disabled={submitting}>Add Song</button>
                                <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}

export default AddSongForm;
