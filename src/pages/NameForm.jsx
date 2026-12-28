import { useState } from 'react';
import { setGuestName } from '../device.js';
import { focusFirstError, useTitle } from '../hooks.js';
import { useTexts } from '../prefs.js';
import { spaced } from '../queue.js';
import { Agree, BrandBar, Button, LegalLinks, TextField } from '../components/ui.jsx';

// A shared link leads straight to a session, so new guests haven't given their name yet
export default function NameForm({ code, onDone }) {
    const t = useTexts();
    useTitle(t('joinTitle'));
    return (
        <div className="page">
            <BrandBar languages />
            <main className="form name">
                <div>
                    <h1>{t('whatName')}</h1>
                    <p className="lead">{t('joiningSession', { code: spaced(code) })}</p>
                </div>
                <NameQuestion button={t('join')} onDone={onDone}><Agree /></NameQuestion>
            </main>
            <footer className="footer"><LegalLinks /></footer>
        </div>
    );
}

export function NameQuestion({ button, onDone, children }) {
    const t = useTexts();
    const [name, setName] = useState('');
    const [missing, setMissing] = useState(false);

    const submit = (e) => {
        e.preventDefault();
        if (!name.trim()) {
            setMissing(true);
            return focusFirstError();
        }
        setGuestName(name.trim());
        onDone(name.trim());
    };

    return (
        <form className="field" style={{ gap: 24 }} onSubmit={submit} noValidate>
            <TextField label={t('yourName')} hint={t('nameHint')} error={missing && t('nameMissing')} value={name}
                maxLength={50} autoComplete="nickname"
                onChange={(e) => { setName(e.target.value); setMissing(false); }} />
            <div className="actions">
                <Button type="submit">{button}</Button>
                {children}
            </div>
        </form>
    );
}
