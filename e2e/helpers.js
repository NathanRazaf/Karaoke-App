import AxeBuilder from '@axe-core/playwright';
import { expect, test as base } from '@playwright/test';

export { expect };
export const SERVER = 'http://127.0.0.1:5055';
const GUEST = 'a'.repeat(32);

let last = 100_000 + Math.floor(Math.random() * 800_000);
export const newCode = () => String(last += 7);

export const test = base.extend({
    page: async ({ page }, provide) => {
        // Nothing leaves this computer: thumbnails show their placeholder, videos an empty page
        await page.context().route(/ytimg\.com|youtube\.com/, route =>
            route.request().isNavigationRequest() ? route.fulfill({ body: 'video' }) : route.abort());
        await provide(page);
    },
    // A session with these songs, and the browser already known as a guest or the host
    enter: async ({ page, request }, provide) => {
        await provide(async ({ songs = [], host = false, name = 'Zoé', view = '', code = newCode() } = {}) => {
            const answer = await request.post(`${SERVER}/test/session`, {
                data: { title: 'Friday Night Karaoke', code, songs, guest: GUEST }
            });
            const { id, token } = await answer.json();
            await page.addInitScript(([guest, singer, key, value]) => {
                localStorage.setItem('karaokitGuestId', guest);
                if (singer) localStorage.setItem('karaokeUsername', singer);
                if (key && !sessionStorage.getItem('seeded')) localStorage.setItem(key, value);
                sessionStorage.setItem('seeded', '1');
            }, [GUEST, name, host && `karaokeAdminToken_${code}`, token]);
            await page.goto(`/access-karaoke/${code}${view}`);
            return { code, id, token };
        });
    },
});

export async function expectAccessible(page) {
    // Colours only count once everything has faded in
    await page.evaluate(() => Promise.all(document.getAnimations()
        .filter(a => a.effect.getComputedTiming().endTime < 1000).map(a => a.finished.catch(() => {}))));
    const { violations } = await new AxeBuilder({ page }).analyze();
    const serious = violations.filter(v => ['serious', 'critical'].includes(v.impact))
        .map(v => `${v.id}: ${v.nodes.map(n => `${n.target} ${n.any[0]?.message ?? ''}`).join(', ')}`);
    expect(serious).toEqual([]);
}

// Many screens overflow sideways only in French or on small phones
export const expectNoSideScroll = async (page) =>
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
