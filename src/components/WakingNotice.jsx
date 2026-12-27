import { useSyncExternalStore } from 'react';
import { isWaiting, onWaitingChange } from '../api/api.js';

function WakingNotice() {
    const waiting = useSyncExternalStore(onWaitingChange, isWaiting);

    return (
        <div className="waking-notice" role="status">
            {waiting && (
                <div className="alert alert-info shadow d-flex align-items-center gap-3 mb-0">
                    <span className="spinner-border spinner-border-sm flex-shrink-0" aria-hidden="true"></span>
                    <span>
                        <strong>Waking up the server…</strong> It naps when nobody is singing, so this can take
                        about a minute. No need to press anything again.
                    </span>
                </div>
            )}
        </div>
    );
}

export default WakingNotice;
