import { useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { useTexts } from '../prefs.js';
import { spaced } from '../queue.js';
import { Button, IconButton } from './ui.jsx';
import { Icon } from './Icon.jsx';

const linkTo = (code) => `${window.location.origin}/access-karaoke/${code}`;

// Drawn here in the browser: no other service sees the link
export function QrCode({ code }) {
    const t = useTexts();
    const [size, path] = useMemo(() => {
        const qr = qrcode(0, 'M');
        qr.addData(linkTo(code));
        qr.make();
        const count = qr.getModuleCount();
        let path = '';
        for (let y = 0; y < count; y++) {
            for (let x = 0; x < count; x++) if (qr.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
        }
        return [count, path];
    }, [code]);
    return (
        <div className="qr">
            <svg viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" role="img" aria-label={t('qrLabel')}>
                <path d={path} fill="#0a0f0e" />
            </svg>
        </div>
    );
}

async function copy(text) {
    // Browsers only offer the clipboard on https pages
    if (navigator.clipboard) return navigator.clipboard.writeText(text);
    const field = document.createElement('textarea');
    field.value = text;
    document.body.append(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    if (!copied) throw new Error('not copied');
}

function CopyLink({ code }) {
    const t = useTexts();
    const [state, setState] = useState(null); // 'copying' | 'copied' | 'failed'
    const link = linkTo(code);
    const handleCopy = async () => {
        setState('copying');
        try {
            await copy(link);
            setState('copied');
            setTimeout(() => setState(null), 4000);
        } catch {
            setState('failed');
        }
    };
    // Refused by the browser: show the link, so it can be copied by hand
    if (state === 'failed') return <input className="input" readOnly value={link} aria-label={t('copyLink')} autoFocus onFocus={(e) => e.target.select()} />;
    return (
        <Button busy={state === 'copying' && t('copying')} onClick={handleCopy}>
            <Icon name={state === 'copied' ? 'check' : 'link'} size={22} stroke={state === 'copied' ? 2.6 : 2.2} />
            <span aria-live="polite">{t(state === 'copied' ? 'linkCopied' : 'copyLink')}</span>
        </Button>
    );
}

export default function Share({ session, host, created, onClose }) {
    const t = useTexts();
    const code = session.access_code;
    const heading = t(created ? 'ready' : 'invite');
    return (
        <div className="page share-page">
            <header className="top">
                <h1>{heading}</h1>
                <IconButton label={t('close')} onClick={onClose}><Icon name="close" size={24} /></IconButton>
            </header>
            <main className="share">
                <QrCode code={code} />
                <div className="side">
                    <h1>{heading}</h1>
                    <p>{host ? t('youHost', { title: session.title }) : session.title}</p>
                    <div className="where">{t('scan', { address: window.location.host })}</div>
                    <div className="big-code">{spaced(code)}</div>
                    <div className="what">{session.title}</div>
                    <div className="buttons">
                        <CopyLink code={code} />
                        <Button kind="quiet" onClick={onClose}>{t(created ? 'goToQueue' : 'backToQueue')}</Button>
                    </div>
                </div>
            </main>
        </div>
    );
}
