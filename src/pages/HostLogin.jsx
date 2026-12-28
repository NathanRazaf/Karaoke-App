import { useState } from 'react';
import { useNavigate } from 'react-router';
import { rememberHost, rememberSession } from '../device.js';
import { errorText, minutes } from '../errors.js';
import { focusFirstError, useCountdown, useTitle } from '../hooks.js';
import { useTexts } from '../prefs.js';
import { spaced } from '../queue.js';
import { getSessionByCode, loginAsAdmin } from '../server.js';
import { Alert, BackBar, Button, CodeField, InlineError, PasswordField } from '../components/ui.jsx';
import { Mark } from '../components/Logo.jsx';

// From Home it needs the code and the password. From a session ("session" is given) only the password.
export default function HostLogin({ session, expired, onBack, onLogin }) {
    const t = useTexts();
    const navigate = useNavigate();
    const [code, setCode] = useState('');
    const [password, setPassword] = useState('');
    const [errors, setErrors] = useState(expired ? { other: { code: 'login_required' } } : {});
    const [busy, setBusy] = useState(false);
    const [locked, lock] = useCountdown();
    useTitle(t('hostLogin'));

    const logIn = async (e) => {
        e.preventDefault();
        if (busy || locked) return;
        const found = {
            ...(!session && code.length < 6 && { code: 'codeIncomplete' }),
            ...(!password.trim() && { password: 'passwordEmpty' })
        };
        setErrors(found);
        if (Object.keys(found).length) return focusFirstError();

        setBusy(true);
        try {
            const target = session ?? (await getSessionByCode(code)).data;
            const { data } = await loginAsAdmin(target._id, password.trim());
            rememberSession(target.access_code, target._id);
            rememberHost(target.access_code, data.token);
            if (onLogin) onLogin(data.token);
            else navigate(`/access-karaoke/${target.access_code}`, { replace: true });
        } catch (error) {
            if (error.status === 429) lock(error.wait);
            else if (error.code === 'wrong_password') setErrors({ password: 'wrongPassword' });
            else if (error.code === 'session_not_found' && !session) setErrors({ code: 'codeUnknown' });
            else setErrors({ other: error });
            focusFirstError();
            setBusy(false);
        }
    };

    return (
        <div className="page">
            <BackBar title={t('hostLogin')} to="/" onBack={onBack} />
            <main className="form login">
                <p className="lead">{t(session ? 'enterPassword' : 'secondDevice')}</p>
                {session && (
                    <div className="session-card">
                        <Mark size={32} />
                        <div>
                            <strong>{session.title}</strong>
                            <span className="hint">{t('code')} {spaced(session.access_code)}</span>
                        </div>
                    </div>
                )}
                <form className="field" style={{ gap: 24 }} onSubmit={logIn} noValidate>
                    {!session && (
                        <CodeField label={t('codeLabel')} error={errors.code && t(errors.code)} value={code}
                            onChange={(value) => { setCode(value); setErrors({ ...errors, code: null }); }} />
                    )}
                    <PasswordField label={t('hostPassword')} error={errors.password && t(errors.password)} value={password}
                        autoComplete="current-password"
                        onChange={(e) => { setPassword(e.target.value); setErrors({ ...errors, password: null }); }}>
                        {locked > 0 && (
                            <Alert title={t('tooManyAttempts')}>
                                {locked < 120 ? t('waitSeconds', { n: locked }) : t('tryInMinutes', { n: minutes(locked) })}
                            </Alert>
                        )}
                    </PasswordField>
                    {errors.other && <InlineError>{errorText(t, errors.other)}</InlineError>}
                    <Button type="submit" busy={busy && t('loggingIn')} disabled={locked > 0}>{t('logIn')}</Button>
                </form>
            </main>
        </div>
    );
}
