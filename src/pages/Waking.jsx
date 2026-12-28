import { useEffect, useState } from 'react';
import { useWaiting } from '../hooks.js';
import { useTexts } from '../prefs.js';
import { BrandBar } from '../components/ui.jsx';

// Lies over the page that is waiting, which goes on by itself once the server answers
export default function Waking({ children }) {
    const t = useTexts();
    const waiting = useWaiting();
    const [shown, setShown] = useState(false);
    if (waiting && !shown) setShown(true);
    useEffect(() => {
        if (waiting || !shown) return;
        const timer = setTimeout(() => setShown(false), 300); // long enough to see the bar fill up
        return () => clearTimeout(timer);
    }, [waiting, shown]);

    return (
        <>
            <div inert={shown}>{children}</div>
            {shown && (
                <div className="overlay page">
                    <BrandBar />
                    <main className="message">
                        <div role="status"><h1>{t('waking')}</h1></div>
                        <p>{t('wakingHint')}</p>
                        <div className={`wake-bar ${waiting ? '' : 'done'}`} aria-hidden="true"><div /></div>
                    </main>
                    {/* A real page load, so whatever was waiting stops */}
                    <div className="actions"><a className="btn quiet" href="/">{t('backHome')}</a></div>
                </div>
            )}
        </>
    );
}
