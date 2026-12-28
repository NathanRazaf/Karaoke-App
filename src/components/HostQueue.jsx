import { useEffect, useRef, useState } from 'react';
import { errorText } from '../errors.js';
import { focusFirstError } from '../hooks.js';
import { useTexts } from '../prefs.js';
import { spaced, split } from '../queue.js';
import { cancelPlay, deleteSession, playItem, removeItem, setSung, undoRemove, updateSession } from '../server.js';
import { Bars, Icon, PlayIcon } from './Icon.jsx';
import { AddBar, Foot, Head, Nobody, Offline, Rows, Singer, SungRows } from './Queue.jsx';
import { QrCode } from './Share.jsx';
import { Alert, Button, IconButton, Popup, TextField } from './ui.jsx';

const COUNTDOWN = 5; // seconds, as on the server

export default function HostQueue({ live, act, open, setToast }) {
    const t = useTexts();
    const { session, staleSince } = live;
    const { now, waiting, sung } = split(session);
    const [popup, setPopup] = useState(null); // 'menu' | 'rename' | 'end' | 'sung'
    const [working, setWorking] = useState([]); // the songs with a request on its way
    const [blocked, setBlocked] = useState(null); // the song whose video the browser didn't open
    const heading = useRef(null);

    const offline = Boolean(staleSince);
    const next = waiting.find(item => item.id === session.starting?.id) ?? waiting[0];
    const rest = waiting.filter(item => item !== next);
    const busy = (item) => offline || working.includes(item.id);

    // One request per song at a time, so a double click counts once
    const change = async (item, request, sayError) => {
        if (busy(item)) return {};
        setWorking(ids => [...ids, item.id]);
        const answer = await act((id, token) => request(id, item.id, token), sayError);
        setWorking(ids => ids.filter(id => id !== item.id));
        return answer;
    };

    const start = () => {
        setBlocked(null);
        // Another host was faster: the queue shows it, no need for words
        const quiet = ['already_starting', 'already_sung'];
        change(next, playItem, (error) => quiet.includes(error.code) ? '' : errorText(t, error));
    };
    // window.open() comes first, right in the click: browsers block it any later. "noopener" would make it
    // return null, as if it had been blocked. Without the opener, the video's page can't touch this one, but this
    // page can't close the video either: Cancel leaves that tab open.
    const play = () => {
        if (busy(next)) return;
        const opened = window.open(next.video_url, '_blank');
        if (!opened) return setBlocked(next.id);
        opened.opener = null;
        start();
    };

    const remove = async (item) => {
        const missing = (error) => error.code === 'item_not_found';
        const answer = await change(item, removeItem, (error) =>
            !missing(error) ? t('notRemoved') : error.tries > 1 ? '' : t('alreadyRemoved'));
        // Missing on a second try: the first one worked, only its answer got lost
        if (!answer.session && !(missing(answer) && answer.tries > 1)) return;
        setToast({
            text: t('removed', { title: item.title }), action: t('undo'),
            onAction: () => act((id, token) => undoRemove(id, item.id, token))
        });
        // The pressed button is gone
        if (document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
    };

    const add = () => open('add');
    const share = () => open('share');
    const restore = async (item) => {
        const answer = await change(item, (id, itemId, token) => setSung(id, itemId, false, token));
        if (answer instanceof Error || sung.length === 1) setPopup(null); // the error's message is under the dialog
    };
    const doneProps = now && {
        disabled: busy(now), onClick: () => change(now, (id, itemId, token) => setSung(id, itemId, true, token)),
        children: <><Icon name="check" stroke={2.4} />{t('done')}</>
    };
    const sungButton = (kind) => sung.length > 0 && (
        <Button kind={`plain pill sung-toggle ${kind}`} aria-haspopup="dialog" onClick={() => setPopup('sung')}>
            <Icon name="down" size={18} />{t('showSung', { n: sung.length })}
        </Button>
    );

    return (
        <div className={`page queue-page host ${offline ? 'has-note' : ''}`}>
            <Head code={session.access_code} title={session.title} onShare={share}
                afterTitle={
                    <IconButton className="soft wide-only" label={t('rename')} disabled={offline} onClick={() => setPopup('rename')}>
                        <Icon name="pencil" size={18} stroke={2} />
                    </IconButton>
                }
                beforeSettings={
                    <IconButton className="phone-only" label={t('session')} aria-haspopup="dialog" onClick={() => setPopup('menu')}>
                        <Icon name="dots" size={22} />
                    </IconButton>
                }>
                <Button kind="quiet pill" disabled={offline} onClick={add}><Icon name="plus" stroke={2.4} />{t('addSong')}</Button>
                <Button kind="quiet pill" aria-haspopup="dialog" onClick={() => setPopup('menu')}>
                    {t('session')}<Icon name="down" size={18} />
                </Button>
            </Head>
            {offline && <Offline since={staleSince} />}
            <main>
                <div className="stage">
                    <Card label={t('nowSinging')} state={now?.id}>
                        {now ? (
                            <>
                                <h2 className="kind live">
                                    <Bars />{t('nowSinging')}<Button kind="quiet pill phone-only" {...doneProps} />
                                </h2>
                                <Singer item={now} />
                                <div className="controls wide-only"><Button kind="quiet done" {...doneProps} /></div>
                            </>
                        ) : waiting.length ? (
                            <Nobody title={t(sung.length ? 'nobody' : 'nobodyYet')}>
                                {t(sung.length ? 'nobodyHint' : 'nobodyYetHint')}
                            </Nobody>
                        ) : sung.length ? (
                            <Nobody title={t('allSung')}>{t('allSungHint', { n: sung.length })}</Nobody>
                        ) : <Nobody title={t('nobodyYet')} />}
                    </Card>
                    <Card label={t('nextUp')} state={!next || session.starting ? 'starting' : blocked}>
                        {next ? (
                            <>
                                <h2 className="kind">
                                    <span className="chip">1</span>{t('nextUp')}
                                    {!session.starting && (
                                        <Button kind="plain pill" aria-label={t('removeSong', { title: next.title })}
                                            disabled={busy(next)} onClick={() => remove(next)}>
                                            <Icon name="trash" size={18} stroke={2} />{t('remove')}
                                        </Button>
                                    )}
                                </h2>
                                <Singer item={next} />
                                {session.starting ? (
                                    <Countdown key={next.id} startsAt={session.startsAt} disabled={busy(next)} onCancel={() => change(next, cancelPlay)} />
                                ) : blocked === next.id ? (
                                    <div className="blocked">
                                        <Alert title={t('blocked')}>{t('blockedHint')}</Alert>
                                        <div className="buttons">
                                            <a className="btn" href={next.video_url} target="_blank" rel="noopener" onClick={start}>
                                                <Icon name="external" size={22} />{t('openVideo')}
                                            </a>
                                            <Button kind="quiet" onClick={() => setBlocked(null)}>{t('cancel')}</Button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="controls">
                                        <Button kind="play" disabled={busy(next)} onClick={play}><PlayIcon />{t('play')}</Button>
                                        <span className="hint">{t('playHint')}</span>
                                    </div>
                                )}
                            </>
                        ) : (
                            <>
                                <Nobody title={t('queueEmpty')}>{t('queueEmptyHint')}</Nobody>
                                <div className="share-buttons wide-only">
                                    <Button disabled={offline} onClick={add}><Icon name="plus" size={22} stroke={2.6} />{t('addSong')}</Button>
                                    <Button kind="quiet" onClick={share}><Icon name="share" size={22} stroke={2} />{t('share')}</Button>
                                </div>
                            </>
                        )}
                    </Card>
                </div>
                <div className="queue-head">
                    <h2 ref={heading} tabIndex={-1}>{t('queue')}</h2><span>{t('songs', { n: waiting.length })}</span>
                    {sungButton('wide-only')}
                </div>
                {!waiting.length && (
                    <div className="scan">
                        <QrCode code={session.access_code} />
                        <div><p>{t('scanToAdd')}</p><div className="big-code">{spaced(session.access_code)}</div></div>
                    </div>
                )}
                <Rows items={rest} first={2} live={live}>
                    {(item) => (
                        <IconButton className="soft" label={t('removeSong', { title: item.title })} disabled={busy(item)}
                            onClick={() => remove(item)}>
                            <Icon name="trash" stroke={2} />
                        </IconButton>
                    )}
                </Rows>
                {sungButton('phone-only')}
            </main>
            <Foot />
            <AddBar offline={offline} onAdd={add} />

            {popup === 'menu' && (
                <Popup key="menu" label={t('session')} kind="popover of-session" onClose={() => setPopup(null)}>
                    {() => (
                        <div className="menu">
                            <button type="button" disabled={offline} onClick={() => setPopup('rename')}><Icon name="pencil" />{t('rename')}</button>
                            <button type="button" onClick={live.logOut}><Icon name="leave" />{t('leaveHost')}</button>
                            <button type="button" className="danger" disabled={offline} onClick={() => setPopup('end')}><Icon name="close" />{t('end')}</button>
                        </div>
                    )}
                </Popup>
            )}
            {popup === 'rename' && (
                <Popup key="rename" label={t('rename')} onClose={() => setPopup(null)}>
                    {(close) => <Rename live={live} act={act} onClose={close} />}
                </Popup>
            )}
            {popup === 'end' && (
                <Popup key="end" label={t('endQuestion')} bare onClose={() => setPopup(null)}>
                    {(close) => <End live={live} act={act} onClose={close} />}
                </Popup>
            )}
            {popup === 'sung' && (
                <Popup key="sung" label={t('sungSongs')} kind="wide" onClose={() => setPopup(null)}>
                    {() => (
                        <>
                            <p className="hint">{t('restoreHint')}</p>
                            <div className="sung-list">
                                <SungRows items={sung}>
                                    {(item) => (
                                        <Button kind="quiet pill restore" aria-label={t('restoreSong', { title: item.title })}
                                            disabled={busy(item)} onClick={() => restore(item)}>
                                            <Icon name="restore" size={18} />{t('restore')}
                                        </Button>
                                    )}
                                </SungRows>
                            </div>
                        </>
                    )}
                </Popup>
            )}
        </div>
    );
}

// Its buttons come and go. When the pressed one disappears, the card takes the focus: not another button, or a
// second Enter would press that one.
function Card({ label, state, children }) {
    const card = useRef(null);
    const focused = useRef(false);
    useEffect(() => {
        if (focused.current && document.activeElement === document.body) card.current.focus({ preventScroll: true });
    }, [state]);
    return (
        <section className="card" ref={card} tabIndex={-1} aria-label={label} onFocus={() => { focused.current = true; }}
            onBlur={(e) => { if (e.relatedTarget) focused.current = false; }}>
            {children}
        </section>
    );
}

// Only shows the time. The server starts the song, even if this page is hidden or closed.
function Countdown({ startsAt, disabled, onCancel }) {
    const t = useTexts();
    const [left, setLeft] = useState(() => startsAt - Date.now());
    const [elapsed] = useState(() => COUNTDOWN * 1000 - left);
    useEffect(() => {
        const timer = setInterval(() => setLeft(startsAt - Date.now()), 200);
        return () => clearInterval(timer);
    }, [startsAt]);
    const n = Math.min(COUNTDOWN, Math.max(0, Math.ceil(left / 1000)));
    return (
        <div className="countdown">
            <div className="ring" role="timer">
                <svg viewBox="0 0 88 88" fill="none" strokeWidth="8" aria-hidden="true">
                    <circle cx="44" cy="44" r="39" />
                    <circle className="left" cx="44" cy="44" r="39" pathLength={COUNTDOWN} strokeDashoffset={COUNTDOWN - n}
                        style={{ animationDelay: `${-elapsed}ms` }} />
                </svg>
                <span>{n}</span>
            </div>
            <div className="text"><strong role="status">{t('videoOpened')}</strong><br /><span>{t('movesIn', { n })}</span></div>
            <Button kind="quiet" disabled={disabled || !n} onClick={onCancel}>{t('cancel')}</Button>
        </div>
    );
}

function Rename({ live, act, onClose }) {
    const t = useTexts();
    const [title, setTitle] = useState(live.session.title);
    const [error, setError] = useState(null);
    const [busy, setBusy] = useState(false);

    const save = async (e) => {
        e.preventDefault();
        if (busy) return;
        const wrong = (text) => {
            setError(text);
            focusFirstError();
        };
        if (!title.trim()) return wrong(t('titleMissing'));
        setBusy(true);
        const answer = await act((id, token) => updateSession(id, title.trim(), token), (error) => { wrong(errorText(t, error)); });
        setBusy(false);
        if (answer instanceof Error) return;
        live.receive(answer.data);
        onClose();
    };

    return (
        <form onSubmit={save} noValidate>
            <TextField label={t('sessionTitle')} data-focus error={error} value={title} maxLength={100} autoComplete="off"
                onChange={(e) => { setTitle(e.target.value); setError(null); }} />
            <div className="buttons">
                <Button type="submit" busy={busy && t('save')}>{t('save')}</Button>
                <Button kind="quiet" onClick={onClose}>{t('cancel')}</Button>
            </div>
        </form>
    );
}

function End({ live, act, onClose }) {
    const t = useTexts();
    const [busy, setBusy] = useState(false);
    const end = async () => {
        setBusy(true);
        const answer = await act(deleteSession);
        if (answer instanceof Error) onClose(); // the message is under the dialog
        else live.end();
    };
    return (
        <>
            <h2 className="question">{t('endQuestion')}</h2>
            <p>{t('endHint')}</p>
            <div className="buttons">
                <Button kind="danger" busy={busy && t('ending')} onClick={end}>{t('end')}</Button>
                <Button kind="quiet" data-focus onClick={onClose}>{t('keep')}</Button>
            </div>
        </>
    );
}
