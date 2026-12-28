import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { guestName, rememberSession, setGuestName } from '../device.js';
import { errorText, minutes } from '../errors.js';
import { focusFirstError, useCountdown, useTitle } from '../hooks.js';
import { useTexts } from '../prefs.js';
import { getSessionByCode } from '../server.js';
import { Agree, Alert, BrandBar, Button, CodeField, InlineError, LegalLinks, TextField } from '../components/ui.jsx';

export default function Home() {
    const t = useTexts();
    const navigate = useNavigate();
    const [name, setName] = useState(guestName);
    const [code, setCode] = useState('');
    const [errors, setErrors] = useState({}); // {name, code, other}: texts.js keys, or an error for "other"
    const [busy, setBusy] = useState(false);
    const [locked, lock] = useCountdown();
    useTitle('');

    const join = async (e) => {
        e.preventDefault();
        if (busy || locked) return;
        const found = {
            ...(!name.trim() && { name: 'nameMissing' }),
            ...(code.length < 6 && { code: 'codeIncomplete' })
        };
        setErrors(found);
        if (Object.keys(found).length) return focusFirstError();

        setGuestName(name.trim());
        setBusy(true);
        try {
            const { data } = await getSessionByCode(code);
            rememberSession(code, data._id);
            navigate(`/access-karaoke/${code}`);
        } catch (error) {
            if (error.code === 'too_many_wrong_codes') lock(error.wait);
            else if (error.status === 404) {
                setErrors({ code: 'codeUnknown' });
                focusFirstError();
            } else setErrors({ other: error });
            setBusy(false);
        }
    };

    return (
        <div className="page">
            <BrandBar languages />
            <main className="form">
                <h1>{t('joinTitle')}</h1>
                <form className="field" style={{ gap: 20 }} onSubmit={join} noValidate>
                    <TextField label={t('yourName')} hint={t('nameHint')} error={errors.name && t(errors.name)}
                        value={name} maxLength={50} autoComplete="nickname"
                        onChange={(e) => { setName(e.target.value); setErrors({ ...errors, name: null }); }} />
                    <CodeField label={t('codeLabel')} error={errors.code && t(errors.code)} value={code}
                        onChange={(value) => { setCode(value); setErrors({ ...errors, code: null }); }}>
                        {locked > 0 && (
                            <Alert title={t('tooManyCodes')}>{t('tryInMinutes', { n: minutes(locked) })}</Alert>
                        )}
                    </CodeField>
                    <div className="actions">
                        {errors.other && <InlineError>{errorText(t, errors.other)}</InlineError>}
                        <Button type="submit" busy={busy && t('joining')} disabled={locked > 0}>{t('join')}</Button>
                        <Agree />
                    </div>
                </form>
                <section className="host-invite">
                    <h2>{t('hosting')}</h2>
                    <Link className="btn quiet" to="/create-karaoke">{t('createTitle')}</Link>
                </section>
            </main>
            <footer className="footer"><LegalLinks hostLogin="/host" /></footer>
        </div>
    );
}
