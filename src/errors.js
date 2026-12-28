// The server says what went wrong with a code. This finds the words.
const TEXTS = {
    session_not_found: 'codeUnknown',
    code_invalid: 'codeUnknown',
    code_too_easy: 'codeEasy',
    code_taken: 'codeTaken',
    title_required: 'titleMissing',
    title_too_long: 'titleTooLong',
    password_required: 'passwordEmpty',
    wrong_password: 'wrongPassword',
    login_required: 'loginExpired',
    name_required: 'nameMissing',
    link_invalid: 'notALink',
    video_not_found: 'privateVideo',
    item_not_found: 'alreadyRemoved',
    too_many_searches: 'tooManySearches',
    too_many_wrong_codes: 'tryInMinutes',
    too_many_logins: 'tryInMinutes',
    too_many_sessions: 'tryInMinutes',
    too_many_requests: 'tryInMinutes',
    search_quota: 'searchesUsedUp',
    link_quota: 'linksUsedUp',
    youtube_unavailable: 'youtubeDown',
    no_answer: 'noAnswer',
};

export const minutes = (seconds) => Math.max(1, Math.ceil(seconds / 60));

// fallback: what to say when the reason wouldn't help anyone
export const errorText = (t, error, fallback = 'wentWrong') =>
    t(TEXTS[error?.code] ?? fallback, { n: minutes(error?.wait ?? 0) });
