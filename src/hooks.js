import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { isWaiting, onWaitingChange } from './server.js';

export const stillness = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function useTitle(title) {
    useEffect(() => {
        document.title = title ? `${title} · KaraoKit` : 'KaraoKit';
    }, [title]);
}

// After the errors have appeared
export const focusFirstError = () =>
    setTimeout(() => document.querySelector('[aria-invalid="true"]')?.focus());

export const useWaiting = () => useSyncExternalStore(onWaitingChange, isWaiting);

// [seconds left, start(seconds)]
export function useCountdown() {
    const [until, setUntil] = useState(0);
    const [now, setNow] = useState(0);
    const running = until > now;
    useEffect(() => {
        if (!running) return;
        const timer = setInterval(() => setNow(Date.now()), 250);
        return () => clearInterval(timer);
    }, [running]);
    const start = (seconds) => {
        setNow(Date.now());
        setUntil(Date.now() + seconds * 1000);
    };
    return [Math.max(0, Math.ceil((until - now) / 1000)), start];
}

// Rows that changed place slide there. order: anything that changes whenever the order does.
export function useSlide(order) {
    const list = useRef(null);
    const before = useRef(new Map());
    useLayoutEffect(() => {
        const rows = [...(list.current?.children ?? [])];
        for (const row of rows) {
            const old = before.current.get(row.dataset.id);
            if (!old || stillness()) continue;
            const [x, y] = [old[0] - row.offsetLeft, old[1] - row.offsetTop];
            if (x || y) {
                row.animate([{ translate: `${x}px ${y}px` }, { translate: '0 0' }],
                    { duration: 280, easing: 'cubic-bezier(.2, .8, .2, 1)' });
            }
        }
        before.current = new Map(rows.map(row => [row.dataset.id, [row.offsetLeft, row.offsetTop]]));
    }, [order]);
    return list;
}
