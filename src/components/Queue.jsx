import { useState } from 'react';
import { useTexts, usePrefs } from '../prefs.js';
import { useSlide } from '../hooks.js';
import { myPlace, nameSize, spaced, split } from '../queue.js';
import { clock } from '../texts.js';
import { Bars, Icon } from './Icon.jsx';
import { Mark } from './Logo.jsx';
import { Button, IconButton, LegalLinks, SettingsButton, Thumb, YouTubeLogo } from './ui.jsx';

export function Head({ code, title, onShare, children, afterTitle, beforeSettings }) {
    const t = useTexts();
    return (
        <header className="head">
            <Mark size={30} />
            <div className="name">
                <h1 className="one-line">{title ?? <span className="ghost-title" />}</h1>
                <div className="code phone-only">{t('code')} {spaced(code)}</div>
            </div>
            {afterTitle}
            <div className="code wide-only">{t('code')} <b>{spaced(code)}</b></div>
            <Button kind="quiet pill" onClick={onShare} disabled={!onShare}><Icon name="share" stroke={2} />{t('share')}</Button>
            {children}
            <IconButton className="filled phone-only" label={t('share')} onClick={onShare} disabled={!onShare}>
                <Icon name="share" stroke={2} />
            </IconButton>
            {beforeSettings}
            <SettingsButton />
        </header>
    );
}

export function Offline({ since }) {
    const t = useTexts();
    const { lang } = usePrefs();
    return (
        <div className="banner" role="status">
            <Icon name="offline" size={24} stroke={2} />
            <div><strong>{t('reconnecting')}</strong><br />{t('queueFrom', { time: clock(lang, since) })}</div>
        </div>
    );
}

export const Singer = ({ item }) => (
    <>
        <div key={item.id} className={`singer fresh${nameSize(item.username)}`}>{item.username}</div>
        <div className="song-title">{item.title}</div>
    </>
);

export const Nobody = ({ title, children }) => (
    <div className="nobody"><strong>{title}</strong>{children && <p>{children}</p>}</div>
);

// first: the number of the first row. tag: words above a song. children(item): what goes at the end of a row.
export function Rows({ items, first = 1, tag, live, children }) {
    const list = useSlide(items.map(item => item.id).join());
    return (
        <ol className="rows" ref={list} style={{ '--half': Math.ceil(items.length / 2) }}
            onPointerMove={live.touch} onPointerDown={live.touch} onKeyDown={live.touch} onFocus={live.touch}>
            {items.map((item, i) => {
                const label = tag?.(item, i);
                return (
                    <li key={item.id} data-id={item.id} className={`row ${item.mine && tag ? 'mine' : ''}`}>
                        <span className="n">{first + i}</span>
                        <Thumb url={item.video_url} />
                        <div className="song">
                            {label && <div className="tag phone-only">{label}</div>}
                            <div className="title">{item.title}</div>
                            <div className="who">{item.username}</div>
                        </div>
                        {label && <div className="tag wide-only">{label}</div>}
                        {children?.(item)}
                    </li>
                );
            })}
        </ol>
    );
}

export function SungRows({ items, children }) {
    return (
        <ol className="sung-rows">
            {items.map(item => (
                <li key={item.id} className="row sung">
                    <span className="n check" aria-hidden="true"><Icon name="check" size={18} stroke={2.6} /></span>
                    {!children && <Thumb url={item.video_url} />}
                    <div className="song">
                        <div className="title">{item.title}</div>
                        <div className="who">{item.username}</div>
                    </div>
                    {children?.(item)}
                </li>
            ))}
        </ol>
    );
}

export const AddBar = ({ offline, onAdd }) => {
    const t = useTexts();
    return (
        <div className="bar">
            <Button disabled={offline} onClick={onAdd}><Icon name="plus" size={22} stroke={2.6} />{t('addSong')}</Button>
            {offline && <p>{t('offlineAdd')}</p>}
        </div>
    );
};

export const Foot = ({ hostLogin }) => (
    <footer className="queue-foot"><YouTubeLogo /><LegalLinks hostLogin={hostLogin} /></footer>
);

export default function Queue({ live, open }) {
    return <GuestQueue live={live} open={open} />;
}

function GuestQueue({ live, open }) {
    const t = useTexts();
    const { session, staleSince } = live;
    const [showSung, setShowSung] = useState(false);
    const { now, waiting, sung } = split(session);
    const mine = myPlace(session);
    const offline = Boolean(staleSince);
    const code = session.access_code;
    const add = () => open('add');
    const hostLogin = `/access-karaoke/${code}/host`;
    const addButton = <Button disabled={offline} onClick={add}><Icon name="plus" size={24} stroke={2.6} />{t('addSong')}</Button>;
    const head = (
        <Head code={code} title={session.title} onShare={() => open('share')}>
            {!mine && session.items.length > 0 && (
                <Button kind="quiet pill" disabled={offline} onClick={add}><Icon name="plus" stroke={2.4} />{t('addSong')}</Button>
            )}
        </Head>
    );

    if (!session.items.length) {
        return (
            <div className={`page queue-page guest ${offline ? 'has-note' : ''}`}>
                {head}
                {offline && <Offline since={staleSince} />}
                <main className="empty">
                    <Mark size={72} />
                    <h2 className="display">{t('noSongs')}</h2>
                    <p>{t('noSongsHint')}</p>
                    <div className="empty-add">{addButton}</div>
                </main>
                <footer className="queue-foot"><LegalLinks hostLogin={hostLogin} /></footer>
                <AddBar offline={offline} onAdd={add} />
            </div>
        );
    }

    const sungButton = (kind) => sung.length > 0 && (
        <Button kind={`plain pill sung-toggle ${kind}`} aria-expanded={showSung} onClick={() => setShowSung(!showSung)}>
            <Icon name="down" size={18} />{t(showSung ? 'hideSung' : 'showSung', { n: sung.length })}
        </Button>
    );

    return (
        <div className={`page queue-page guest ${offline ? 'has-note' : ''}`}>
            {head}
            {offline && <Offline since={staleSince} />}
            <main>
                <div className="stage">
                    <section className="card now" aria-label={t('nowSinging')}>
                        {now ? (
                            <>
                                <div>
                                    <h2 className="kind live"><Bars />{t('nowSinging')}</h2>
                                    <div className="middle"><Singer item={now} /></div>
                                </div>
                                <Thumb url={now.video_url} large />
                            </>
                        ) : <Nobody title={t(!waiting.length ? 'allSung' : sung.length ? 'nobody' : 'nobodyYet')} />}
                    </section>
                    {mine ? <Place mine={mine}>{addButton}</Place> : waiting.length > 0 && (
                        <section className="card next" aria-label={t('nextUp')}>
                            <h2 className="kind"><span className="chip">1</span>{t('nextUp')}</h2>
                            <div className="middle"><Singer item={waiting[0]} /></div>
                        </section>
                    )}
                </div>
                <div className="queue-head">
                    <h2>{t('queue')}</h2><span>{t('songs', { n: waiting.length })}</span>{sungButton('wide-only')}
                </div>
                {showSung && <div className="wide-only sung-inline"><SungRows items={sung} /></div>}
                <Rows items={waiting} live={live} tag={(item, i) =>
                    i === 0 ? t(item.mine ? 'youreNext' : 'nextUp') : item.mine && t('youAre', { nth: i + 1 })} />
                {sungButton('phone-only')}
                {showSung && <div className="phone-only"><SungRows items={sung} /></div>}
            </main>
            <Foot hostLogin={hostLogin} />
            <AddBar offline={offline} onAdd={add} />
        </div>
    );
}

function Place({ mine: { singing, place, also }, children }) {
    const t = useTexts();
    const title = t(singing ? 'yourTurn' : place === 1 ? 'getReady' : 'youAre', { nth: place });
    return (
        <section className="card place">
            <strong className={title.length > 14 ? 'long' : ''} aria-live="polite">{title}</strong>
            {(place > 1 || also) && (
                <p>{place > 1 && t('before', { n: place - 1 })} {also && t('alsoSing', { nth: also })}</p>
            )}
            {children}
        </section>
    );
}
