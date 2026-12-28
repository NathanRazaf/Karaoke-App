import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { guestName } from '../device.js';
import { errorText } from '../errors.js';
import { useTitle } from '../hooks.js';
import { useTexts } from '../prefs.js';
import { useSession } from '../useSession.js';
import { BrandBar, Button, Ghosts } from '../components/ui.jsx';
import { Spinner } from '../components/Icon.jsx';
import AddSong from '../components/AddSong.jsx';
import GuestQueue, { Head } from '../components/Queue.jsx';
import HostQueue from '../components/HostQueue.jsx';
import Share from '../components/Share.jsx';
import { Toast } from '../components/Toast.jsx';
import HostLogin from './HostLogin.jsx';
import NameForm from './NameForm.jsx';

export default function Session() {
    const { code } = useParams();
    return <OneSession key={code} code={code} />;
}

function OneSession({ code }) {
    const t = useTexts();
    const navigate = useNavigate();
    const location = useLocation();
    const { view } = useParams();
    const live = useSession(code);
    const { session, failed, cameBack, token } = live;
    const [name, setName] = useState(guestName);
    const [toast, setToast] = useState(null); // {text, action, onAction}
    const home = `/access-karaoke/${code}`;
    useTitle(session?.title);

    const [seen, setSeen] = useState(0);
    if (cameBack !== seen) {
        setSeen(cameBack);
        setToast({ text: t('backOnline') });
    }

    // The other screens lie on top of the queue in the browser's history, so Back closes them
    const open = (screen, state) => navigate(`${home}/${screen}`, { state: { ...state, fromQueue: true } });
    const close = () => location.state?.fromQueue ? navigate(-1) : navigate(home, { replace: true });

    // Runs a host's button. Returns the server's answer, or the error after telling the host about it.
    const act = async (request, sayError = (error) => errorText(t, error)) => {
        try {
            const answer = await request(session._id, token);
            if (answer.session) live.receive(answer.session);
            return answer;
        } catch (error) {
            if (error.code === 'login_required') {
                live.logOut();
                navigate(`${home}/host`, { replace: true, state: { expired: true } });
            } else if (error.code === 'session_not_found') live.end();
            else {
                const text = sayError(error);
                if (text) setToast({ text, wrong: true });
                live.refresh();
            }
            return error;
        }
    };

    if (failed === 'ended') return <Ended />;
    if (failed) return <Failed error={failed} onTryAgain={live.tryAgain} />;
    if (!session) return <Loading code={code} />;
    if (view === 'host') {
        if (token) return <Navigate to={home} replace />;
        return <HostLogin session={session} expired={location.state?.expired} onBack={close} onLogin={live.logIn} />;
    }
    if (!token && !name) return <NameForm code={code} onDone={setName} />;
    if (view === 'share') {
        return <Share session={session} host={Boolean(token)} created={location.state?.created} onClose={close} />;
    }

    return (
        <>
            {token
                ? <HostQueue live={live} act={act} open={open} setToast={setToast} />
                : <GuestQueue live={live} open={open} />}
            {view === 'add' && (
                <AddSong live={live} name={name} setName={setName} onClose={close} />
            )}
            {toast && <Toast key={toast.text} {...toast} onClose={() => setToast(null)} />}
        </>
    );
}

function Loading({ code }) {
    const t = useTexts();
    return (
        <div className="page" aria-busy="true">
            <Head code={code} />
            <main>
                <div className="ghost card">
                    <div><i style={{ width: '40%' }} /><i style={{ width: '80%' }} /><i style={{ width: '64%' }} /></div><i />
                </div>
                <div className="loading-line" role="status"><Spinner />{t('loading')}</div>
                <Ghosts rows={6} />
            </main>
        </div>
    );
}

function Ended() {
    const t = useTexts();
    useTitle(t('ended'));
    return (
        <div className="page">
            <BrandBar />
            <main className="message"><h1>{t('ended')}</h1><p>{t('endedHint')}</p></main>
            <div className="actions">
                <Link className="btn" to="/">{t('joinAnother')}</Link>
                <Link className="btn quiet" to="/create-karaoke">{t('createTitle')}</Link>
            </div>
        </div>
    );
}

function Failed({ error, onTryAgain }) {
    const t = useTexts();
    const text = errorText(t, error);
    useEffect(() => document.querySelector('.message h1')?.focus(), []);
    return (
        <div className="page">
            <BrandBar />
            <main className="message"><h1 role="alert" tabIndex={-1}>{text}</h1></main>
            <div className="actions">
                <Button onClick={onTryAgain}>{t('tryAgain')}</Button>
                <Link className="btn quiet" to="/">{t('backHome')}</Link>
            </div>
        </div>
    );
}
