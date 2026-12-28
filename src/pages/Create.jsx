import { useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { rememberHost, rememberSession } from '../device.js';
import { errorText } from '../errors.js';
import { focusFirstError, useTitle } from '../hooks.js';
import { useTexts } from '../prefs.js';
import { createSession, idFor } from '../server.js';
import { Agree, BackBar, Button, CodeField, InlineError, TextField } from '../components/ui.jsx';

export default function Create() {
    const t = useTexts();
    const navigate = useNavigate();
    const [title, setTitle] = useState('');
    const [password, setPassword] = useState('');
    const [code, setCode] = useState('');
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);
    const pending = useRef(null);
    useTitle(t('createTitle'));

    const change = (field, set) => (value) => {
        set(value);
        setErrors({ ...errors, [field]: null });
    };

    const create = async (e) => {
        e.preventDefault();
        if (busy) return;
        const [name, secret] = [title.trim(), password.trim()];
        const found = {
            ...(!name && { title: 'titleMissing' }),
            ...(!secret && { password: 'passwordMissing' }),
            ...(code && code.length < 6 && { code: 'codeIncomplete' })
        };
        setErrors(found);
        if (Object.keys(found).length) return focusFirstError();

        setBusy(true);
        try {
            const { data } = await createSession(idFor(pending, [name, secret, code]), name, secret, code);
            rememberSession(data.access_code, data._id);
            if (data.admin_token) rememberHost(data.access_code, data.admin_token);
            navigate(`/access-karaoke/${data.access_code}/share`, { replace: true, state: { created: true } });
        } catch (error) {
            const key = { code_too_easy: 'codeEasy', code_taken: 'codeTaken' }[error.code];
            setErrors(key ? { code: key } : { other: error });
            if (key) focusFirstError();
            setBusy(false);
        }
    };

    return (
        <div className="page">
            <BackBar title={t('createTitle')} to="/" />
            <main className="form create">
                <form className="field" style={{ gap: 22, flex: 1 }} onSubmit={create} noValidate>
                    <TextField label={t('sessionTitle')} error={errors.title && t(errors.title)} value={title} maxLength={100}
                        autoComplete="off" onChange={(e) => change('title', setTitle)(e.target.value)} />
                    <TextField label={t('hostPassword')} hint={t('passwordHint')} error={errors.password && t(errors.password)}
                        type="password" placeholder={t('choosePassword')} autoComplete="new-password" maxLength={50}
                        value={password} onChange={(e) => change('password', setPassword)(e.target.value)} />
                    <CodeField label={<>{t('ownCode')} <span>{t('optional')}</span></>} hint={t('ownCodeHint')}
                        error={errors.code && t(errors.code)} value={code} onChange={change('code', setCode)} />
                    <div className="actions">
                        {errors.other && <InlineError>{errorText(t, errors.other)}</InlineError>}
                        <Button type="submit" busy={busy && t('creating')}>{t('create')}</Button>
                        <Agree />
                        <p className="hint">{t('closesAfter')}</p>
                    </div>
                </form>
            </main>
        </div>
    );
}
