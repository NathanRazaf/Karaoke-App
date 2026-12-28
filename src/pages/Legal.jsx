import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useTitle } from '../hooks.js';
import { useTexts } from '../prefs.js';
import { BackBar, Rich } from '../components/ui.jsx';

const EMAIL = 'nrburner67@gmail.com';

// The texts are in texts.js. Keep them true: they say what the server stores and for how long.
const PAGES = {
    privacy: ['privacyPolicy', 'privacyIntro', [
        ['storedTitle', 'storedSession', 'storedSongs', 'storedSearches', 'storedAddress'],
        ['deviceTitle', 'deviceText'],
        ['othersTitle', 'othersQueue', 'othersYoutube', 'othersHosting', 'othersNever'],
        ['choicesTitle', 'choicesText'],
    ]],
    terms: ['terms', 'termsIntro', [
        ['usingTitle', 'usingPeople', 'usingHost', 'usingClosed'],
        ['youtubeTitle', 'youtubeAgree', 'youtubeVideos'],
        ['promiseTitle', 'promiseText'],
    ]],
};

export default function Legal({ page }) {
    const t = useTexts();
    const navigate = useNavigate();
    const cameFromHere = useLocation().key !== 'default';
    const [title, intro, sections] = PAGES[page];
    useTitle(t(title));
    useEffect(() => window.scrollTo(0, 0), [page]);

    const link = (href, text) => <a href={href} target="_blank" rel="noopener">{text}</a>;
    const parts = {
        youtubeTerms: link('https://www.youtube.com/t/terms', t('youtubeTerms')),
        googlePrivacy: link('https://policies.google.com/privacy', t('googlePrivacy')),
        email: <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
    };
    const text = (key) => <p key={key}><Rich text={t(key)} parts={parts} /></p>;

    return (
        <div className="page">
            <BackBar title={t(title)} to="/" onBack={cameFromHere ? () => navigate(-1) : undefined} wide />
            <main className="legal">
                {text(intro)}
                {sections.map(([heading, ...keys]) => (
                    <section key={heading}><h2>{t(heading)}</h2>{keys.map(text)}</section>
                ))}
                <h2>{t('contact')}</h2>
                {text('contactText')}
                {text('updated')}
            </main>
        </div>
    );
}
