import { useState } from 'react';

// Finds a link even inside shared text such as "Watch this: https://youtu.be/..."
function findLink(text) {
    return text.match(/\S*youtu(?:\.be|be\.com)\/\S+/i)?.[0]
        ?? (/^\s*https?:\/\//i.test(text) ? text.trim() : null);
}

function AddSongForm({ show, onClose, onSubmit, newItem, setNewItem }) {
    const [submitting, setSubmitting] = useState(false);

    if (!show) return null;

    const link = findLink(newItem.title);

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
