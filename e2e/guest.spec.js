import { expect, expectAccessible, expectNoSideScroll, SERVER, test } from './helpers.js';

const SONGS = [
    ['Queen - Bohemian Rhapsody (Karaoke Version)', 'Marc-André', 'now'],
    ['ABBA - Dancing Queen (Karaoke)', 'Camille Tremblay', null],
    ['Journey - Don\'t Stop Believin\'', 'Al', null],
    ['Édith Piaf - Non, je ne regrette rien', 'Zoé', 'mine'],
    ['Gloria Gaynor - I Will Survive', 'Noémie B.', 'sung'],
];
const PIAF = /^Édith Piaf - Non, je ne regrette rien \| Karaoké HD/;
const field = (page) => page.getByRole('textbox', { name: 'Song title or YouTube link' });
const searches = async (request) => (await (await request.get(`${SERVER}/test/searches`)).json()).searches;

test('a shared link asks for a name, then shows the queue', async ({ page, enter }) => {
    await enter({ songs: SONGS, name: '' });
    await expect(page.getByRole('heading', { name: 'What’s your name?' })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Join' }).click();
    await expect(page.getByText('Enter your name.')).toBeVisible();
    await page.getByLabel('Your name').fill('Zoé');
    await page.getByRole('button', { name: 'Join' }).click();
    await expect(page.getByRole('heading', { name: 'Friday Night Karaoke' })).toBeVisible();
});

test('joining with the code', async ({ page, enter }) => {
    const { code } = await enter({ songs: SONGS });
    await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
    await page.goto('/');
    await page.getByLabel('Your name').fill('Sam');
    await page.getByLabel('6-digit code').fill(code);
    await page.getByRole('button', { name: 'Join' }).click();
    await expect(page.getByRole('heading', { name: 'Friday Night Karaoke' })).toBeVisible();
});

test('the queue shows who sings and your place', async ({ page, enter }) => {
    await enter({ songs: SONGS });
    await expect(page.getByLabel('Now singing').getByText('Marc-André')).toBeVisible();
    await expect(page.getByText('You’re 3rd').first()).toBeVisible();
    await expect(page.getByText('2 songs before yours.')).toBeVisible();
    await expect(page.getByText('3 songs', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Show 1 sung song' }).click();
    await expect(page.getByText('Gloria Gaynor - I Will Survive').filter({ visible: true })).toBeVisible();
    await expectAccessible(page);
    await expect(page.getByRole('button', { name: 'Play' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Remove/ })).toHaveCount(0);
});

test('being next is never called 1st', async ({ page, enter }) => {
    await enter({ songs: [SONGS[3]] });
    await expect(page.getByText('You’re next. Get ready!')).toBeVisible();
    await expect(page.getByText('1st')).toHaveCount(0);
});

test('adding a suggestion: selecting is not adding', async ({ page, enter, request }) => {
    await enter({ songs: SONGS });
    const before = (await searches(request)).length;
    await page.getByRole('button', { name: 'Add a song' }).filter({ visible: true }).click();
    await expect(field(page)).toBeFocused();
    await field(page).fill('non je ne');
    await expect(page.getByRole('radio', { name: PIAF })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add this song' })).toHaveCount(0);
    await field(page).press('Enter');
    await expect(page.getByText('Searching YouTube…')).toHaveCount(0);

    await page.getByRole('radio', { name: PIAF }).check();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Add this song' }).click();
    await expect(page.getByRole('heading', { name: /^Added, you’re \d/ })).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Back to the queue' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('4 songs', { exact: true })).toBeVisible();
    expect((await searches(request)).slice(before)).not.toContain('non je ne karaoke');
});

test('searching YouTube gives five videos, and adding one costs no search', async ({ page, enter, request }) => {
    await enter({ view: '/add' });
    await field(page).fill('piaf search test');
    await page.getByRole('button', { name: 'Search YouTube' }).click();
    await expect(page.getByRole('radio')).toHaveCount(5);
    await expect(page.getByText('Sing Along Room · 2:31')).toBeVisible();
    await page.getByRole('radio').nth(1).check();
    await page.getByRole('button', { name: 'Add this song' }).click();
    await expect(page.getByRole('heading', { name: 'Added, you’re next' })).toBeVisible();
    expect((await searches(request)).filter(q => q.includes('piaf search test'))).toHaveLength(1);
    await page.getByRole('button', { name: 'Add another song' }).click();
    await expect(field(page)).toBeFocused();
    await expect(field(page)).toHaveValue('');
});

test('adding with a link', async ({ page, enter }) => {
    await enter({ view: '/add' });
    await field(page).fill('https://www.deezer.com/fr/track/3');
    await expect(page.getByText('This isn’t a link to a YouTube video.')).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Search by title' }).click();
    await expect(field(page)).toHaveValue('');
    await field(page).fill('https://youtu.be/deleted0000');
    await expect(page.getByText('This video is private or was deleted.')).toBeVisible();
    await field(page).fill('https://youtu.be/garougarou1?si=x');
    await expect(page.getByRole('radio', { name: /Garou/ })).toBeChecked();
    await page.getByRole('button', { name: 'Add this song' }).click();
    await expect(page.getByRole('heading', { name: 'Added, you’re next' })).toBeVisible();
});

test('nothing found, and searches used up', async ({ page, enter }) => {
    await enter({ view: '/add' });
    await field(page).fill('regrette rein piaff');
    await page.getByRole('button', { name: 'Search YouTube' }).click();
    await expect(page.getByText('No karaoke video found')).toBeVisible();
    await field(page).fill('garou quota');
    await page.getByRole('button', { name: 'Search YouTube' }).click();
    await expect(page.getByText('Today’s YouTube searches are used up')).toBeVisible();
    await field(page).fill('garou');
    await expect(page.getByRole('radio', { name: /Garou/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Search YouTube' })).toHaveCount(0);
    await expectAccessible(page);
});

test('a retried add makes one song', async ({ page, enter }) => {
    await enter({ view: '/add' });
    let tries = 0;
    await page.route('**/items', async route => {
        await route.fetch(); // the server gets it, but the first answer is lost
        if (tries++) return route.continue();
        return route.abort();
    });
    await field(page).fill('garou');
    await page.getByRole('radio', { name: /Garou/ }).check();
    await page.getByRole('button', { name: 'Add this song' }).click();
    await expect(page.getByRole('button', { name: 'Adding…' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Added, you’re next' })).toBeVisible();
    await page.getByRole('button', { name: 'Back to the queue' }).click();
    await expect(page.getByText('1 song', { exact: true })).toBeVisible();
});

test('a lost connection keeps the queue, and it comes back', async ({ page, enter }) => {
    await enter({ songs: SONGS });
    await expect(page.getByText('You’re 3rd').first()).toBeVisible();
    await page.route('**/api/**', route => route.abort());
    await expect(page.getByText('Reconnecting…')).toBeVisible({ timeout: 8000 });
    await expect(page.getByText(/This is the queue from \d+:\d\d.[AP]M\./)).toBeVisible();
    await expect(page.getByText('You’re 3rd').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add a song' }).filter({ visible: true })).toBeDisabled();
    await expectAccessible(page);
    await page.unroute('**/api/**');
    await expect(page.getByText('Back online')).toBeVisible({ timeout: 6000 });
    await expect(page.getByText('Reconnecting…')).toHaveCount(0);
});

test('sharing', async ({ page, enter, context, browserName }) => {
    const { code } = await enter({ songs: SONGS });
    if (browserName === 'chromium') await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: 'Share' }).filter({ visible: true }).click();
    await expect(page.getByRole('img', { name: 'QR code that opens this session' })).toBeVisible();
    await expect(page.getByText(`${code.slice(0, 3)} ${code.slice(3)}`)).toBeVisible();
    await expect(page.getByText('Scan, or enter this code at 127.0.0.1:4175')).toBeVisible();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Copy link' }).click();
    await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible();
    if (browserName === 'chromium') {
        expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(`http://127.0.0.1:4175/access-karaoke/${code}`);
    }
    await page.goBack();
    await expect(page.getByRole('heading', { name: 'Queue' })).toBeVisible();
});

test('an unknown link says the session has ended', async ({ page }) => {
    await page.goto('/access-karaoke/000003');
    await expect(page.getByRole('heading', { name: 'This session has ended' })).toBeVisible();
    await expectAccessible(page);
});

test('nothing is wider than a small phone, in French', async ({ page, enter }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.addInitScript(() => localStorage.setItem('karaokitLang', 'fr'));
    const songs = [...SONGS, ['Les Cowboys Fringants - Les étoiles filantes', 'Marie-Philippe Charbonneau-Létourneau et Jean-Guy', null]];
    const { code } = await enter({ songs });
    await expect(page.getByText('Vous êtes 3e').first()).toBeVisible();
    await expectNoSideScroll(page);
    for (const view of ['share', 'add']) {
        await page.goto(`/access-karaoke/${code}/${view}`);
        await expect(page.getByText('Friday Night Karaoke').first()).toBeAttached();
        await expectNoSideScroll(page);
    }
});

// https://developers.google.com/youtube/terms/branding-guidelines
test('every YouTube logo is whole, big enough and links to YouTube', async ({ page, enter }) => {
    const check = async (count) => {
        const logos = page.locator('a.youtube:visible');
        await expect(logos).toHaveCount(count);
        for (const logo of await logos.all()) {
            await expect(logo).toHaveAttribute('href', 'https://www.youtube.com/');
            const [letters, spaces] = await logo.evaluate((link) => {
                const image = [...link.querySelectorAll('img')].find(img => img.offsetWidth);
                const [box, file] = [link.getBoundingClientRect(), image.getBoundingClientRect()];
                // Where the letters are in the official file of 700 x 250: x 104 to 600, y 94 to 155.
                // "YouTube" itself is 52 high.
                const scale = file.width / 700;
                return [52 * scale, [file.left + 104 * scale - box.left, box.right - file.left - 600 * scale,
                    file.top + 94 * scale - box.top, box.bottom - file.top - 155 * scale, 250 * scale - file.height]];
            });
            expect(letters).toBeGreaterThanOrEqual(20);
            const distorted = spaces.pop();
            expect(Math.abs(distorted)).toBeLessThan(1);
            for (const space of spaces) expect(space).toBeGreaterThanOrEqual(9);
        }
    };
    await enter({ songs: SONGS });
    await check(1);
    await page.setViewportSize({ width: 320, height: 640 });
    await check(1);
    await page.getByRole('button', { name: 'Add a song' }).filter({ visible: true }).click();
    const dialog = page.getByRole('dialog');
    await field(page).fill('non je ne');
    // The logo moves here from beside the search button once the suggestions are in
    await expect(dialog.locator('.add-title a.youtube')).toBeVisible();
    await check(await page.locator('a.youtube:visible').count());
    await page.getByRole('button', { name: 'Search YouTube' }).click();
    await expect(page.getByText('Pick a video')).toBeVisible();
    await check(await page.locator('a.youtube:visible').count());
    await expectNoSideScroll(page);
});
