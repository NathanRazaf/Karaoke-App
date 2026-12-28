// The server sends the songs in the order they will be sung
export function split({ items, now_singing }) {
    return {
        now: items.find(item => item.id === now_singing),
        waiting: items.filter(item => !item.is_completed && item.id !== now_singing),
        sung: items.filter(item => item.is_completed).reverse(), // the last one first
    };
}

// The "your place" card: null for someone without a song in the queue
export function myPlace(session) {
    const { now, waiting } = split(session);
    const places = waiting.flatMap((item, i) => item.mine ? [i + 1] : []);
    if (now?.mine) return { singing: true, also: places[0] > 1 ? places[0] : null };
    if (!places.length) return null;
    return { place: places[0], also: places[1] ?? null };
}

// Long names need smaller letters
export const nameSize = (name) => name.length <= 16 ? '' : name.length <= 28 ? ' medium' : ' small';

export const spaced = (code) => `${code.slice(0, 3)}\u00a0${code.slice(3)}`;

// 148 → "2:28", 3725 → "1:02:05"
export function length(seconds) {
    const two = (n) => String(n).padStart(2, '0');
    const [h, m, s] = [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
    return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

export const looksLikeLink = (text) => /^(https?:|www\.)|youtu\.?be(\.com)?\//i.test(text.trim());
