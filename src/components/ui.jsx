import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { setPrefs, usePrefs, useTexts } from '../prefs.js';
import { stillness } from '../hooks.js';
import { AlertIcon, Icon, SettingsIcon, Spinner } from './Icon.jsx';
import { Wordmark } from './Logo.jsx';
import youtubeOnDark from '../assets/developed-with-youtube-sentence-case-light.png';
import youtubeOnLight from '../assets/developed-with-youtube-sentence-case-dark.png';

export function Button({ kind = '', busy, onClick, children, ...props }) {
    // Not "disabled" while busy: the button would lose the focus
    return (
        <button type="button" {...props} className={`btn ${kind}`} aria-disabled={busy ? true : undefined}
            onClick={busy ? (e) => e.preventDefault() : onClick}>
            {busy ? <><Spinner size={22} />{busy}</> : children}
        </button>
    );
}

export const IconButton = ({ label, className = '', children, ...props }) => (
    <button type="button" {...props} className={`icon-btn ${className}`} aria-label={label}>{children}</button>
);

export const InlineError = ({ children }) => (
    <div className="inline-error" role="alert"><AlertIcon size={20} /><span>{children}</span></div>
);

export const Alert = ({ title, children }) => (
    <div className="alert" role="alert"><AlertIcon /><div><strong>{title}</strong>{children && <span>{children}</span>}</div></div>
);

// What a field says about itself: its error, or else its hint
const Below = ({ id, error, hint }) => (error || hint) && (
    <div id={`${id}-hint`} className="hint">{error ? <InlineError>{error}</InlineError> : hint}</div>
);

export function TextField({ label, hint, error, ref, ...props }) {
    const id = useId();
    return (
        <div className="field">
            <label className="label" htmlFor={id}>{label}</label>
            <input type="text" {...props} ref={ref} id={id} className="input" aria-invalid={error ? true : undefined}
                aria-describedby={`${id}-hint`} />
            <Below id={id} error={error} hint={hint} />
        </div>
    );
}

export function PasswordField({ label, error, children, ...props }) {
    const t = useTexts();
    const id = useId();
    const [shown, setShown] = useState(false);
    return (
        <div className="field">
            <label className="label" htmlFor={id}>{label}</label>
            <div className="password">
                <input {...props} id={id} type={shown ? 'text' : 'password'} className="input" maxLength={50}
                    aria-invalid={error ? true : undefined} aria-describedby={`${id}-hint`} />
                <button type="button" aria-controls={id} onClick={() => setShown(!shown)}>{t(shown ? 'hide' : 'show')}</button>
            </div>
            <Below id={id} error={error} />
            {children}
        </div>
    );
}

// One real input, so typing, pasting and the phone keyboard work as usual. It is invisible and lies over the
// six boxes. The digit at the cursor is always selected, so typing replaces it.
export function CodeField({ label, hint, error, value, onChange, children, ...props }) {
    const id = useId();
    const input = useRef(null);
    const deleted = useRef(false);
    const [at, setAt] = useState(null); // the box with the cursor, null without focus

    const go = (box) => {
        const start = Math.max(0, Math.min(box, input.current.value.length));
        input.current.setSelectionRange(start, start + 1);
        setAt(start);
    };
    const digits = (text) => text.replace(/\D/g, '').slice(0, 6);

    const handleChange = (e) => {
        deleted.current = e.target.value.length < value.length;
        onChange(digits(e.target.value));
        setAt(e.target.selectionStart);
    };
    const handleSelect = (e) => {
        const { selectionStart: start, selectionEnd: end } = e.target;
        // After deleting a digit, the next one typed should take its place
        if (start === end && start < value.length && !deleted.current) go(start);
        else setAt(start);
        deleted.current = false;
    };
    const handleKey = (e) => {
        const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (step && !e.shiftKey) {
            e.preventDefault();
            go(e.target.selectionStart + step);
        }
    };
    const handleClick = (e) => {
        const { left, width } = e.target.getBoundingClientRect();
        go(Math.floor((e.clientX - left) / width * 6));
    };
    const handlePaste = (e) => {
        const pasted = digits(e.clipboardData.getData('text'));
        if (pasted.length < 6) return;
        e.preventDefault();
        onChange(pasted);
    };

    return (
        <div className="field">
            <label className="label" htmlFor={id}>{label}</label>
            <div className={`code-field ${error ? 'wrong' : ''}`}>
                {[0, 1, 2, 3, 4, 5].map(i => (
                    <span key={i} aria-hidden="true" className={at !== null && i === Math.min(at, 5) ? 'current' : undefined}>
                        {value[i]}
                    </span>
                ))}
                <input {...props} ref={input} id={id} type="text" inputMode="numeric" autoComplete="off"
                    value={value} onChange={handleChange} onSelect={handleSelect} onKeyDown={handleKey}
                    onClick={handleClick} onPaste={handlePaste}
                    onFocus={(e) => setAt(e.target.selectionStart)} onBlur={() => setAt(null)}
                    aria-invalid={error ? true : undefined} aria-describedby={`${id}-hint`} />
            </div>
            <Below id={id} error={error} hint={hint} />
            {children}
        </div>
    );
}

function Switch({ label, value, options, onChange }) {
    return (
        <div className="switch" role="group" aria-label={label}>
            {options.map(([option, text, props]) => (
                <button key={option} type="button" {...props} aria-pressed={option === value} onClick={() => onChange(option)}>
                    {text}
                </button>
            ))}
        </div>
    );
}

export function LanguageSwitch({ short }) {
    const t = useTexts();
    const { lang } = usePrefs();
    return <Switch label={t('language')} value={lang} onChange={(value) => setPrefs({ lang: value })} options={[
        ['en', short ? 'EN' : 'English', { lang: 'en', 'aria-label': short && 'EN, English' }],
        ['fr', short ? 'FR' : 'Français', { lang: 'fr', 'aria-label': short && 'FR, Français' }],
    ]} />;
}

// A sheet from the bottom on phones, a dialog on wider screens ("popover": a small one under its button).
// children gets close(), which plays the closing motion first.
export function Popup({ label, kind = '', bare, onClose, children }) {
    const t = useTexts();
    const dialog = useRef(null);
    const [closing, setClosing] = useState(false);

    useLayoutEffect(() => {
        const element = dialog.current;
        element.showModal();
        element.querySelector('[data-focus]')?.focus();
        return () => element.close(); // gives the focus back
    }, []);

    const close = () => {
        setClosing(true);
        setTimeout(onClose, stillness() ? 0 : 160);
    };

    return (
        <dialog ref={dialog} className={`sheet ${kind} ${closing ? 'closing' : ''}`} aria-label={label}
            onCancel={(e) => { e.preventDefault(); close(); }}
            onClose={() => dialog.current?.open || onClose()}
            onClick={(e) => e.target === e.currentTarget && close()}>
            <div className="sheet-body">
                {!bare && (
                    <div className="sheet-head">
                        <h2>{label}</h2>
                        <IconButton label={t('close')} onClick={close}><Icon name="close" size={24} /></IconButton>
                    </div>
                )}
                {children(close)}
            </div>
        </dialog>
    );
}

export function SettingsButton() {
    const t = useTexts();
    const { theme } = usePrefs();
    const [open, setOpen] = useState(false);
    return (
        <>
            <IconButton label={t('settings')} aria-haspopup="dialog" onClick={() => setOpen(true)}><SettingsIcon /></IconButton>
            {open && (
                <Popup label={t('settings')} kind="popover" onClose={() => setOpen(false)}>
                    {() => (
                        <div className="prefs">
                            <div className="field">
                                <span className="label">{t('theme')}</span>
                                <Switch label={t('theme')} value={theme} onChange={(value) => setPrefs({ theme: value })}
                                    options={['light', 'dark', 'system'].map(value => [value, t(value)])} />
                                <div className="hint">{t('systemHint')}</div>
                            </div>
                            <div className="field">
                                <span className="label">{t('language')}</span>
                                <LanguageSwitch />
                            </div>
                        </div>
                    )}
                </Popup>
            )}
        </>
    );
}

export const BrandBar = ({ languages }) => (
    <header className="top">
        <Link to="/" style={{ color: 'inherit', display: 'flex' }}><Wordmark /></Link>
        {languages && <LanguageSwitch short />}
        <SettingsButton />
    </header>
);

export function BackBar({ title, to, onBack, wide }) {
    const t = useTexts();
    const arrow = <Icon name="back" size={24} />;
    return (
        <header className={`top with-back ${wide ? 'wide' : ''}`}>
            {onBack
                ? <IconButton label={t('back')} onClick={onBack} style={{ marginLeft: 0 }}>{arrow}</IconButton>
                : <Link className="icon-btn" to={to} aria-label={t('back')}>{arrow}</Link>}
            <h1>{title}</h1>
        </header>
    );
}

// A text with links in it: {terms} becomes parts.terms
export const Rich = ({ text, parts }) =>
    text.split(/\{(\w+)\}/).map((piece, i) => i % 2 ? <span key={i}>{parts[piece]}</span> : piece);

export function Agree() {
    const t = useTexts();
    return (
        <p className="hint">
            <Rich text={t('agree')} parts={{
                terms: <Link to="/terms">{t('terms')}</Link>,
                privacyPolicy: <Link to="/privacy">{t('privacyPolicy')}</Link>
            }} />
        </p>
    );
}

// hostLogin: where that link goes, if it should be there
export function LegalLinks({ hostLogin }) {
    const t = useTexts();
    return (
        <nav aria-label={t('legal')}>
            <Link to="/privacy">{t('privacy')}</Link>
            <Link to="/terms">{t('terms')}</Link>
            <a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">{t('youtubeTerms')}</a>
            {hostLogin && <Link to={hostLogin}>{t('hostLogin')}</Link>}
        </nav>
    );
}

// The official files, unmodified: https://developers.google.com/youtube/terms/branding-guidelines
export const YouTubeLogo = ({ small }) => (
    <a className={`youtube ${small ? 'small' : ''}`} href="https://www.youtube.com/" target="_blank" rel="noopener">
        <img className="on-light" src={youtubeOnLight} alt="Developed with YouTube" />
        <img className="on-dark" src={youtubeOnDark} alt="Developed with YouTube" />
    </a>
);

export function Thumb({ url, large }) {
    const id = new URL(url).searchParams.get('v');
    return (
        <span className={`thumb ${large ? 'large' : ''}`} aria-hidden="true">
            <img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" loading="lazy"
                onError={(e) => { e.target.hidden = true; }} />
        </span>
    );
}

const Ghost = ({ widths }) => (
    <div className="ghost"><i /><div><i style={{ width: widths[0] }} /><i style={{ width: widths[1] }} /></div></div>
);
export const Ghosts = ({ rows }) =>
    [['90%', '40%'], ['76%', '52%'], ['84%', '34%'], ['68%', '46%'], ['80%', '38%'], ['90%', '40%']].slice(0, rows)
        .map((widths, i) => <Ghost key={i} widths={widths} />);
