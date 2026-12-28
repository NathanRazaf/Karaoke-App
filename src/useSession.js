import { useCallback, useEffect, useRef, useState } from 'react';
import { forgetHost, forgetSession, hostToken, rememberSession, sessionId } from './device.js';
import { getSession, getSessionByCode, pollSession } from './server.js';

const POLL = 5_000;
const POLL_OFFLINE = 3_000;
const SLOW = 5_000;
const CALM = 3_000; // someone using the list right now shouldn't see it move under their finger

// Wrong codes are limited per network, so the code is only used to get in
async function firstLoad(code) {
    const knownId = sessionId(code);
    if (knownId) {
        try {
            return await getSession(knownId);
        } catch (error) {
            if (error.status !== 404) throw error;
            forgetSession(code); // an older session that had the same code
        }
    }
    const answer = await getSessionByCode(code);
    rememberSession(code, answer.data._id);
    return answer;
}

// The session of this page, kept up to date
export function useSession(code) {
    const [session, setSession] = useState(null);
    const [failed, setFailed] = useState(null); // 'ended', or why it couldn't be loaded
    const [staleSince, setStaleSince] = useState(null); // no connection: the time of the queue on screen
    const [cameBack, setCameBack] = useState(0); // how many times the connection came back
    const [token, setToken] = useState(() => hostToken(code));
    const [attempt, setAttempt] = useState(0);
    const version = useRef(0);
    const lastGood = useRef(null);
    const stale = useRef(false);
    const touched = useRef(0);
    const pollNow = useRef(() => {});

    const receive = useCallback((data) => {
        version.current++;
        lastGood.current = new Date();
        // The server sends seconds left, because this device's clock may be wrong
        setSession({ ...data, startsAt: data.starting && Date.now() + data.starting.seconds * 1000 });
        if (stale.current) setCameBack(n => n + 1);
        stale.current = false;
        setStaleSince(null);
    }, []);

    const end = useCallback(() => {
        forgetSession(code);
        setFailed('ended');
    }, [code]);

    useEffect(() => {
        let stopped = false;
        firstLoad(code).then(
            ({ data }) => stopped || receive(data),
            (error) => {
                if (stopped) return;
                if (['session_not_found', 'code_invalid'].includes(error.code)) end();
                else setFailed(error);
            });
        return () => { stopped = true; };
    }, [code, attempt, receive, end]);

    const id = session?._id;
    useEffect(() => {
        if (!id || failed) return;
        let timer;
        let stopped = false;
        let busy = false;

        const lost = () => {
            stale.current = true;
            setStaleSince(lastGood.current);
        };
        // The next one starts after the last one finished, so they can't pile up on a sleeping server
        const poll = async () => {
            clearTimeout(timer);
            if (busy || stopped) return;
            busy = true;
            const before = version.current;
            const slow = setTimeout(lost, SLOW);
            try {
                const { data } = await pollSession(id);
                clearTimeout(slow);
                for (let wait; !stopped && (wait = touched.current + CALM - Date.now()) > 0;) {
                    await new Promise(resolve => setTimeout(resolve, wait));
                }
                // Not if a button was pressed meanwhile: its answer is newer
                if (!stopped && version.current === before) receive(data);
            } catch (error) {
                clearTimeout(slow);
                if (stopped) return;
                if (error.code === 'session_not_found') return end();
                if (error.status !== 429) lost();
            } finally {
                busy = false;
                if (!stopped) timer = setTimeout(poll, stale.current ? POLL_OFFLINE : POLL);
            }
        };
        timer = setTimeout(poll, POLL);
        pollNow.current = poll;

        const seen = () => document.visibilityState === 'visible' && poll();
        document.addEventListener('visibilitychange', seen);
        window.addEventListener('online', poll);
        return () => {
            stopped = true;
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', seen);
            window.removeEventListener('online', poll);
        };
    }, [id, failed, receive, end]);

    const startsAt = session?.startsAt;
    useEffect(() => {
        if (!startsAt) return;
        const timer = setTimeout(() => pollNow.current(), startsAt - Date.now() + 100);
        return () => clearTimeout(timer);
    }, [startsAt]);

    return {
        session, failed, staleSince, cameBack, token, receive, end,
        refresh: () => pollNow.current(),
        touch: () => { touched.current = Date.now(); },
        logIn: setToken,
        logOut: () => { forgetHost(code); setToken(null); },
        tryAgain: () => { setFailed(null); setAttempt(n => n + 1); },
    };
}
