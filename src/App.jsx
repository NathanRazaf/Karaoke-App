import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import Create from './pages/Create.jsx';
import Legal from './pages/Legal.jsx';
import Home from './pages/Home.jsx';
import HostLogin from './pages/HostLogin.jsx';
import Session from './pages/Session.jsx';
import Waking from './pages/Waking.jsx';
import { wakeServer } from './server.js';

export default function App() {
    useEffect(() => { wakeServer(); }, []);

    return (
        <BrowserRouter>
            <Waking>
                <Routes>
                    <Route path="/" element={<Home />} />
                    <Route path="/create-karaoke" element={<Create />} />
                    <Route path="/host" element={<HostLogin />} />
                    <Route path="/access-karaoke/:code/:view?" element={<Session />} />
                    <Route path="/privacy" element={<Legal page="privacy" />} />
                    <Route path="/terms" element={<Legal page="terms" />} />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </Waking>
        </BrowserRouter>
    );
}
