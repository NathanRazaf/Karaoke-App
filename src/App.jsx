import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import Create from './pages/Create.jsx';
import Home from './pages/Home.jsx';
import HostLogin from './pages/HostLogin.jsx';
import Waking from './pages/Waking.jsx';
import { wakeServer } from './server.js';

const KaraokePage = lazy(() => import('./pages/KaraokePage.jsx'));

export default function App() {
    useEffect(() => { wakeServer(); }, []);

    return (
        <BrowserRouter>
            <Waking>
                <Suspense>
                    <Routes>
                        <Route path="/" element={<Home />} />
                        <Route path="/create-karaoke" element={<Create />} />
                        <Route path="/host" element={<HostLogin />} />
                        <Route path="/access-karaoke/:code/:view?" element={<KaraokePage />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                </Suspense>
            </Waking>
        </BrowserRouter>
    );
}
