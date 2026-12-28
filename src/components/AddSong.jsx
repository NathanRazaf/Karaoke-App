import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { errorText } from '../errors.js';
import { useTitle } from '../hooks.js';
import { useTexts } from '../prefs.js';
import { length, looksLikeLink, split } from '../queue.js';
import { addItem, ApiError, getSuggestions, idFor, lookAtLink, searchVideos } from '../server.js';
import { NameQuestion } from '../pages/NameForm.jsx';
import { Icon, Spinner } from './Icon.jsx';
import { Alert, Button, Ghosts, IconButton, InlineError, Thumb, YouTubeLogo } from './ui.jsx';

const TYPING_PAUSE = 300;

export default function AddSong({ live, name, setName, onClose }) {
    const t = useTexts();
    const dialog = useRef(null);
    const field = useRef(null);
    const pending = useRef(null);
    const asked = useRef(0); // only the answer to the last question counts
    const [text, setText] = useState('');
    const [songs, setSongs] = useState([]); // suggestions
    // What YouTube said: {searching}, {results}, {looking}, {link: video} or {error}. Null while typing.
    const [found, setFound] = useState(null);
    const [picked, setPicked] = useState(null);
    const [adding, setAdding] = useState(false);
    const [addError, setAddError] = useState(null);
    const [added, setAdded] = useState(null); // {title, video_url, place}
    const [noSearch, setNoSearch] = useState(false); // today's searches are used up
    const { session } = live;
    const isLink = looksLikeLink(text);
    useTitle(t('addSong'));

    useLayoutEffect(() => {
        const element = dialog.current;
        element.showModal();
        field.current?.focus();
        return () => element.close();
    }, []);

    // Known songs, a moment after the typing stops. Never asks YouTube.
    useEffect(() => {
        if (!text.trim() || isLink) return;
        let stopped = false;
        const timer = setTimeout(() => {
            getSuggestions(text).then(({ data }) => stopped || setSongs(data), () => {});
        }, TYPING_PAUSE);
        return () => {
            stopped = true;
            clearTimeout(timer);
        };
    }, [text, isLink]);

    const ask = async (waiting, request) => {
        const question = ++asked.current;
        const show = (answer, choice = null) => {
            if (question !== asked.current) return;
            setFound(answer);
            setPicked(choice);
        };
        setAddError(null);
        show(waiting);
        try {
            const { data } = await request();
            if (Array.isArray(data)) show({ results: data });
            else show({ link: data }, data);
        } catch (error) {
            if (error.code === 'search_quota') setNoSearch(true);
            show({ error });
        }
    };

    const look = (link) => ask({ looking: true }, () => lookAtLink(session._id, link.trim()));
    const search = () => ask({ searching: true }, () => searchVideos(session._id, text.trim()));

    // Links are looked at after a pause, so typing one by hand doesn't show errors halfway
    const timer = useRef(null);
    const change = (value) => {
        clearTimeout(timer.current);
        asked.current++;
        setText(value);
        setFound(null);
        setPicked(null);
        setAddError(null);
        if (!value.trim()) setSongs([]);
        if (looksLikeLink(value)) timer.current = setTimeout(() => look(value), TYPING_PAUSE);
    };
    useEffect(() => () => clearTimeout(timer.current), []);

    const clear = () => {
        change('');
        field.current?.focus();
    };

    const paste = async () => {
        let copied = '';
        try {
            copied = await navigator.clipboard.readText();
        } catch { /* The browser said no: the person can paste into the empty field */ }
        change('');
        if (copied.trim()) {
            setText(copied.trim());
            if (looksLikeLink(copied)) look(copied);
            else ask({ looking: true }, () => Promise.reject(new ApiError('link_invalid')));
        }
        field.current?.focus();
    };

    const add = async () => {
        setAdding(true);
        setAddError(null);
        try {
            const content = [name, picked.video_url];
            const { data, session: newer } = await addItem(session._id, idFor(pending, content), ...content);
            pending.current = null;
            live.receive(newer);
            setAdded({ ...data, place: split(newer).waiting.findIndex(item => item.id === data.id) + 1 });
        } catch (error) {
            if (error.code === 'session_not_found') live.end();
            setAddError(error);
        } finally {
            setAdding(false);
        }
    };

    const again = () => {
        setAdded(null);
        change('');
        requestAnimationFrame(() => field.current?.focus());
    };

    return (
        <dialog ref={dialog} className="add" aria-label={t('addSong')}
            onCancel={(e) => { e.preventDefault(); onClose(); }}
            onClose={() => dialog.current?.open || onClose()}
            onClick={(e) => e.target === e.currentTarget && onClose()}>
            {added ? <Added song={added} onClose={onClose} onAgain={again} /> : !name ? (
                <>
                    <div className="add-head">
                        <IconButton label={t('backToQueue')} onClick={onClose}><Icon name="back" size={24} /></IconButton>
                    </div>
                    <main className="form name">
                        <h1>{t('whatName')}</h1>
                        <NameQuestion button={t('addSong')} onDone={(value) => {
                            setName(value);
                            requestAnimationFrame(() => field.current?.focus());
                        }} />
                    </main>
                </>
            ) : (
                <>
                    <div className="add-head">
                        <IconButton label={t('backToQueue')} onClick={onClose}><Icon name="back" size={24} /></IconButton>
                        <div className="add-field">
                            <input ref={field} className="input" type="text" aria-label={t('songField')}
                                placeholder={t('songField')} value={text} maxLength={500} autoComplete="off"
                                autoCorrect="off" enterKeyHint="done" onChange={(e) => change(e.target.value)}
                                aria-invalid={['link_invalid', 'video_not_found'].includes(found?.error?.code) || undefined} />
                            {text && (
                                <IconButton label={t('clear')} onClick={clear}><Icon name="close" size={18} /></IconButton>
                            )}
                        </div>
                    </div>
                    <div className="add-body">
                        <Found {...{ found, songs: text.trim() && !isLink ? songs : [], text, isLink, noSearch, picked }}
                            onPick={(video) => { setPicked(video); setAddError(null); }}
                            onSearch={search} onPaste={paste} onClear={clear} />
                    </div>
                    {picked && (
                        <div className="add-bar">
                            {addError && <InlineError>{errorText(t, addError, 'notAdded')}</InlineError>}
                            <Button busy={adding && t('adding')} onClick={add}>{t('addThis')}</Button>
                        </div>
                    )}
                </>
            )}
        </dialog>
    );
}

// Everything between the field and the button
function Found({ found, songs, text, isLink, noSearch, picked, onPick, onSearch, onPaste, onClear }) {
    const t = useTexts();
    const pasteButton = (kind) => (
        <Button kind={kind} onClick={onPaste}><Icon name="paste" size={22} stroke={2} />{t('pasteLink')}</Button>
    );
    const byTitle = <Button kind="quiet" onClick={onClear}>{t('searchByTitle')}</Button>;
    const known = songs.length > 0 && (
        <Options title={t('addedBefore')} videos={songs} picked={picked} onPick={onPick} />
    );

    if (found?.searching || found?.looking) {
        return (
            <>
                <div className="add-title">
                    <h2 role="status"><Spinner />{t(found.searching ? 'searchingYoutube' : 'searching')}</h2>
                </div>
                <Ghosts rows={found.searching ? 5 : 1} />
            </>
        );
    }
    if (found?.link) return <Options title={t('videoFromLink')} videos={[found.link]} picked={picked} onPick={onPick} />;
    if (found?.results?.length) return <Options title={t('pickVideo')} videos={found.results} picked={picked} onPick={onPick} />;
    if (found?.results) {
        return (
            <div className="add-block">
                <div className="none" role="status"><strong>{t('noVideo')}</strong><p>{t('noVideoHint')}</p></div>
                {pasteButton('quiet')}
            </div>
        );
    }

    const wrong = found?.error?.code;
    if (wrong === 'link_invalid' || wrong === 'video_not_found') {
        const text = wrong === 'link_invalid' ? 'notALink' : 'privateVideo';
        return (
            <div className="add-block">
                <Alert title={t(text)}>{t(`${text}Hint`)}</Alert>
                {pasteButton('')}
                {byTitle}
            </div>
        );
    }
    if (wrong === 'search_quota' || (noSearch && !isLink && text.trim())) {
        return (
            <>
                <div className="add-block">
                    <Alert title={t('searchesUsedUp')}>{t('searchesUsedUpHint')}</Alert>
                    {pasteButton('')}
                </div>
                <div style={{ height: 16, flex: 'none' }} />
                {known}
            </>
        );
    }
    if (wrong) {
        return (
            <>
                <div className="add-block">
                    <Alert title={errorText(t, found.error)} />
                    {wrong === 'too_many_searches' && pasteButton('')}
                    {isLink ? byTitle : wrong !== 'too_many_searches' && (
                        <Button kind="quiet" onClick={onSearch}>{t('tryAgain')}</Button>
                    )}
                </div>
                {known}
            </>
        );
    }
    if (isLink) return null;
    if (!text.trim()) return <div className="add-block">{pasteButton('quiet')}</div>;
    return (
        <>
            {known}
            <div className="more">
                {known && <span>{t('notInList')}</span>}
                <Button kind="quiet" onClick={onSearch}><Icon name="search" />{t('searchYoutube')}</Button>
                {!known && <YouTubeLogo small />}
            </div>
        </>
    );
}

function Options({ title, videos, picked, onPick }) {
    return (
        <>
            <div className="add-title"><h2>{title}</h2><YouTubeLogo small /></div>
            <div className="options" role="radiogroup" aria-label={title}>
                {videos.map(video => (
                    <label key={video.video_url} className="option">
                        <Thumb url={video.video_url} />
                        <span>
                            <span className="title">{video.title}</span>
                            <span className="meta one-line">
                                {[video.channel, video.duration && length(video.duration)].filter(Boolean).join(' · ')}
                            </span>
                        </span>
                        <span className="dot" aria-hidden="true"><Icon name="check" size={16} stroke={3} /></span>
                        <input type="radio" name="video" checked={picked?.video_url === video.video_url}
                            onChange={() => onPick(video)} aria-label={video.title} />
                    </label>
                ))}
            </div>
        </>
    );
}

function Added({ song, onClose, onAgain }) {
    const t = useTexts();
    const heading = useRef(null);
    useEffect(() => heading.current.focus(), []);
    return (
        <>
            <main className="added">
                <span className="check"><Icon name="check" size={34} stroke={3} /></span>
                <h1 ref={heading} tabIndex={-1}>{song.place > 1 ? t('added', { nth: song.place }) : t('addedNext')}</h1>
                <div className="song"><Thumb url={song.video_url} /><span>{song.title}</span></div>
                <p className="lead">{t('placeMoves')}</p>
            </main>
            <div className="actions">
                <Button onClick={onClose}>{t('backToQueue')}</Button>
                <Button kind="quiet" onClick={onAgain}>{t('addAnother')}</Button>
            </div>
        </>
    );
}
