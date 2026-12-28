import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/figtree/wght.css';
import './styles.css';
import App from './App.jsx';

// iPhones lay the keyboard over the page. The add-a-song screen uses these to stay above it.
const view = window.visualViewport;
const fit = () => {
    document.documentElement.style.setProperty('--view-height', `${view.height}px`);
    document.documentElement.style.setProperty('--view-top', `${view.offsetTop}px`);
};
view?.addEventListener('resize', fit);
view?.addEventListener('scroll', fit);

createRoot(document.getElementById('root')).render(
    <StrictMode>
        <App />
    </StrictMode>,
);
