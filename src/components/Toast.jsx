import { useEffect, useState } from 'react';

const SHOWN = 8_000;

// Stays longer while the pointer or the keyboard is on it
export function Toast({ text, wrong, action, onAction, onClose }) {
    const [held, setHeld] = useState(false);
    useEffect(() => {
        if (held) return;
        const timer = setTimeout(onClose, SHOWN);
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- a new onClose shouldn't start the time again
    }, [held, text]);
    const hold = () => setHeld(true);
    const release = () => setHeld(false);
    return (
        <div className="toast" role={wrong ? 'alert' : 'status'} onPointerEnter={hold} onPointerLeave={release}
            onFocus={hold} onBlur={release}>
            <span className={action ? 'one-line' : ''}>{text}</span>
            {action && <button type="button" onClick={() => { onClose(); onAction(); }}>{action}</button>}
        </div>
    );
}
