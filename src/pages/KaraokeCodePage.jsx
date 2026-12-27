import { useState } from 'react';
import {useNavigate} from "react-router";
import CodeInput from "../components/CodeInput.jsx";

function KaraokeCodePage() {
    const navigate = useNavigate();

    const [code, setCode] = useState('');

    const handleSubmit = (e) => {
        e.preventDefault();
        if (code.length === 6) navigate(`/access-karaoke/${code}`);
    };

    return (
        <form onSubmit={handleSubmit} className="min-vh-100 d-flex flex-column align-items-center justify-content-center px-3">
            <div className="text-center mb-4">
                <h1 className="display-4 fw-bold mb-3">🎤 Karaoke Code</h1>
                <p className="mb-2">Entrez le code d'accès à la session de karaoké fourni par votre animateur.</p>
                <p className="fst-italic text-muted">Enter the access code to the karaoke session given by your animator.</p>
            </div>

            <div className="mb-4">
                <CodeInput value={code} onChange={setCode} aria-label="Session code, 6 digits" autoFocus />
            </div>

            <div className="d-flex flex-column align-items-center gap-3">
                <button
                    type="submit"
                    className="btn btn-primary btn-lg px-5"
                    disabled={code.length !== 6}
                    style={{
                        borderRadius: '12px',
                        fontWeight: 'bold'
                    }}
                >
                    Enter Session
                </button>

                <button
                    type="button"
                    className="btn btn-outline-secondary mt-2"
                    onClick={() => navigate('/')}
                >
                    <i className="bi bi-house me-2"></i>
                    Back to Home
                </button>
            </div>
        </form>
    );
}

export default KaraokeCodePage;
