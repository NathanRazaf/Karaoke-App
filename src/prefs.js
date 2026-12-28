// Language and theme. A script in index.html sets both on <html> before anything is drawn.
import { useSyncExternalStore } from 'react';
import { translate } from './texts.js';

const root = document.documentElement;
let prefs = { lang: root.lang, theme: root.dataset.theme };
const listeners = new Set();

export function setPrefs(changes) {
    prefs = { ...prefs, ...changes };
    root.lang = prefs.lang;
    root.dataset.theme = prefs.theme;
    if (changes.lang) localStorage.setItem('karaokitLang', changes.lang);
    if (changes.theme) localStorage.setItem('karaokitTheme', changes.theme);
    listeners.forEach(listener => listener());
}

const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
};

export const usePrefs = () => useSyncExternalStore(subscribe, () => prefs);

export function useTexts() {
    const { lang } = usePrefs();
    return (key, values) => translate(lang, key, values);
}
