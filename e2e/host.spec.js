import { expect, expectAccessible, expectNoSideScroll, SERVER, test } from './helpers.js';

// In the server's own fair order, so nothing moves by itself
const SONGS = [
    ['Queen - Bohemian Rhapsody', 'Marc-André', 'now'],
    ['ABBA - Dancing Queen', 'Camille Tremblay', null],
    ['Journey - Don\'t Stop Believin\'', 'Al', null],
    ['Édith Piaf - Non, je ne regrette rien', 'Zoé', null],
];
const SUNG = ['Gloria Gaynor - I Will Survive', 'Noémie B.', 'sung'];
const now = (page) => page.getByRole('region', { name: 'Now singing' });
const next = (page) => page.getByRole('region', { name: 'Next up' });
const button = (page, name) => page.getByRole('button', { name, exact: true }).filter({ visible: true });
const session = async (page, id) => (await (await page.request.get(`${SERVER}/api/sessions/${id}`)).json()).data;

test('Play opens the video, counts down, then the song is being sung', async ({ page, context, enter }) => {
    const { id } = await enter({ songs: SONGS, host: true });
    await expectAccessible(page);
    const [tab] = await Promise.all([context.waitForEvent('page'), button(page, 'Play').click()]);
    expect(tab.url()).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=/);
    expect(await tab.evaluate(() => window.opener)).toBe(null);

    await expect(page.getByText('Video opened in a new tab')).toBeVisible();
    await expect(page.getByRole('timer')).toBeVisible();
    await expect(next(page).getByText('Camille Tremblay')).toBeVisible();
    await expect(next(page).getByRole('button', { name: /^Remove/ })).toHaveCount(0);
    await expectAccessible(page);

    await expect(now(page).getByText('Camille Tremblay')).toBeVisible();
    await expect(next(page).getByText('Al', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Show 1 sung song' }).filter({ visible: true })).toBeVisible();
    const { items, now_singing } = await session(page, id);
    expect(items.find(item => item.id === now_singing).username).toBe('Camille Tremblay');
    expect(items.find(item => item.username === 'Marc-André').is_completed).toBe(true);
});

test('the song starts even if the host closes the page', async ({ page, context, enter }) => {
    const { id } = await enter({ songs: SONGS, host: true });
    await Promise.all([context.waitForEvent('page'), page.waitForResponse(/now-singing/), button(page, 'Play').click()]);
    const other = await context.newPage();
    await page.close();
    await expect(async () => {
        const { items, now_singing } = await session(other, id);
        expect(items.find(item => item.id === now_singing).username).toBe('Camille Tremblay');
    }).toPass({ timeout: 10_000 });
});

test('Cancel puts everything back', async ({ page, context, enter }) => {
    await enter({ songs: SONGS, host: true });
    await Promise.all([context.waitForEvent('page'), button(page, 'Play').click()]);
    await button(page, 'Cancel').click();
    await expect(button(page, 'Play')).toBeVisible();
    await page.waitForTimeout(5500); // the countdown would be over
    await expect(now(page).getByText('Marc-André')).toBeVisible();
    await expect(next(page).getByText('Camille Tremblay')).toBeVisible();
});

test('a double click on Play opens one video', async ({ page, context, enter }) => {
    await enter({ songs: SONGS, host: true });
    await button(page, 'Play').dblclick();
    await expect(page.getByRole('timer')).toBeVisible();
    expect(context.pages()).toHaveLength(2);
});

test('a blocked tab keeps the song in the queue', async ({ page, context, enter }) => {
    const { id } = await enter({ songs: SONGS, host: true });
    await page.evaluate(() => { window.open = () => null; });
    await button(page, 'Play').click();
    await expect(page.getByText('Your browser blocked the new tab')).toBeVisible();
    await expectAccessible(page);
    expect((await session(page, id)).starting).toBe(null);
    await button(page, 'Cancel').click();
    await expect(button(page, 'Play')).toBeVisible();

    await button(page, 'Play').click();
    const [tab] = await Promise.all([
        context.waitForEvent('page'), page.getByRole('link', { name: 'Open the video' }).click()]);
    expect(tab.url()).toContain('youtube.com');
    await expect(page.getByRole('timer')).toBeVisible();
});

test('Done, and the queue without anyone singing', async ({ page, enter }) => {
    await enter({ songs: SONGS.slice(0, 1), host: true });
    await expect(page.getByText('The queue is empty')).toBeVisible();
    await button(page, 'Done').click();
    await expect(page.getByText('All songs are sung')).toBeVisible();
    await expectAccessible(page);
});

test('Remove and Undo bring back the same song and singer', async ({ page, enter }) => {
    const { id } = await enter({ songs: SONGS, host: true });
    const before = (await session(page, id)).items.map(({ id, title, username }) => ({ id, title, username }));
    await button(page, `Remove ${SONGS[2][0]}`).click();
    await expect(page.getByText(`Removed: ${SONGS[2][0]}`)).toBeVisible();
    await expect(page.getByRole('listitem')).toHaveCount(1);
    await expectAccessible(page);
    await button(page, 'Undo').click();
    await expect(page.getByRole('listitem')).toHaveCount(2);
    const after = (await session(page, id)).items.map(({ id, title, username }) => ({ id, title, username }));
    expect(after).toEqual(before);

    // The next song has its own Remove
    await button(page, `Remove ${SONGS[1][0]}`).click();
    await expect(next(page).getByText('Al', { exact: true })).toBeVisible();
});

test('Remove says when it failed, and when another host was faster', async ({ page, enter }) => {
    await enter({ songs: SONGS, host: true });
    const answer = (status, code) => page.route(/items\/\w+$/, route =>
        route.fulfill({ status, json: { success: false, code } }), { times: 1 });
    await answer(500, 'server_error');
    await button(page, `Remove ${SONGS[2][0]}`).click();
    await expect(page.getByText('The song wasn’t removed. Try again.')).toBeVisible();
    await answer(404, 'item_not_found');
    await button(page, `Remove ${SONGS[2][0]}`).click();
    await expect(page.getByText('Another host already removed this song.')).toBeVisible();

    // The answer got lost, but it worked: the second try finds nothing
    let lost = false;
    await page.route(/items\/\w+$/, async (route) => {
        if (lost) return route.continue();
        lost = true;
        await route.fetch();
        await route.abort();
    });
    await button(page, `Remove ${SONGS[2][0]}`).click();
    await expect(page.getByText(`Removed: ${SONGS[2][0]}`)).toBeVisible();
});

test('Restore puts a sung song back in the queue', async ({ page, enter }) => {
    await enter({ songs: [SUNG, ...SONGS], host: true });
    await page.getByRole('button', { name: 'Show 1 sung song' }).filter({ visible: true }).click();
    await expect(page.getByRole('dialog', { name: 'Sung songs' })).toBeVisible();
    await expectAccessible(page);
    await button(page, `Restore ${SUNG[0]}`).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByText('4 songs', { exact: true })).toBeVisible();
    await expect(page.getByRole('main').getByText(SUNG[0])).toBeVisible();
});

test('renaming the session', async ({ page, enter }) => {
    await enter({ songs: SONGS, host: true });
    await button(page, 'Session').click();
    await expectAccessible(page);
    await page.getByRole('dialog').getByRole('button', { name: 'Rename session' }).click();
    const title = page.getByLabel('Session title');
    await expect(title).toBeFocused();
    await expectAccessible(page);
    await title.fill('  ');
    await title.press('Enter');
    await expect(page.getByText('Enter a session title.')).toBeVisible();
    await title.fill('Karaoké chez Zoé');
    await title.press('Enter');
    await expect(page.getByRole('heading', { name: 'Karaoké chez Zoé' })).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('ending the session closes it for everyone', async ({ page, browser, enter, baseURL }) => {
    const { code } = await enter({ songs: SONGS, host: true });
    const guests = await browser.newContext({ baseURL, locale: 'en-CA' });
    await guests.route(/ytimg/, route => route.abort());
    const guest = await guests.newPage();
    await guest.goto(`/access-karaoke/${code}`);
    await guest.getByLabel('Your name').fill('Sam');
    await guest.getByRole('button', { name: 'Join' }).click();
    await expect(guest.getByRole('listitem').getByText('Camille Tremblay')).toBeVisible();

    await button(page, 'Session').click();
    await button(page, 'End session').click();
    await expect(button(page, 'Keep the session')).toBeFocused();
    await expectAccessible(page);
    await button(page, 'Keep the session').click();
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await button(page, 'Session').click();
    await button(page, 'End session').click();
    await button(page, 'End session').click();
    await expect(page.getByRole('heading', { name: 'This session has ended' })).toBeVisible();
    await expect(guest.getByRole('heading', { name: 'This session has ended' })).toBeVisible();
    await guests.close();
});

test('leaving host mode, and logging in again', async ({ page, enter }) => {
    await enter({ songs: SONGS, host: true });
    await button(page, 'Session').click();
    await button(page, 'Leave host mode').click();
    await expect(button(page, 'Play')).toHaveCount(0);
    await page.getByRole('link', { name: 'Host login' }).click();
    await page.getByLabel('Host password').fill('sesame');
    await button(page, 'Log in as host').click();
    await expect(button(page, 'Play')).toBeVisible();
});

test('an expired login asks for the password again', async ({ page, enter }) => {
    await enter({ songs: SONGS, host: true });
    await page.route(/items\/\w+$/, route =>
        route.fulfill({ status: 401, json: { success: false, code: 'login_required' } }), { times: 1 });
    await button(page, 'Done').click();
    await expect(page.getByText('Your host login has expired. Log in again.')).toBeVisible();
});

test('without a connection the buttons wait', async ({ page, enter }) => {
    await enter({ songs: SONGS, host: true });
    await expect(button(page, 'Play')).toBeEnabled();
    await page.route('**/api/**', route => route.abort());
    await expect(page.getByText('Reconnecting…')).toBeVisible();
    for (const name of ['Play', 'Done', 'Add a song', `Remove ${SONGS[2][0]}`]) await expect(button(page, name)).toBeDisabled();
    await page.unroute('**/api/**');
    await expect(button(page, 'Play')).toBeEnabled();
});

test('with only the keyboard', async ({ page, context, enter }, { project }) => {
    test.skip(project.name === 'iphone', 'Safari skips buttons with Tab unless its settings say otherwise');
    await enter({ songs: SONGS, host: true });
    await button(page, 'Play').focus();
    await Promise.all([context.waitForEvent('page'), page.keyboard.press('Enter')]);
    // Play is gone. The focus stays in its card, but on no button, so a second Enter does nothing.
    await expect(next(page)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(button(page, 'Cancel')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(button(page, 'Play')).toBeVisible();
    await button(page, 'Session').focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Session' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(button(page, 'Session')).toBeFocused();
});

test('nothing is wider than a small phone or a tablet, in French', async ({ page, enter }) => {
    await page.addInitScript(() => localStorage.setItem('karaokitLang', 'fr'));
    await enter({ host: true, songs: [SUNG, SONGS[0],
        ['Supercalifragilisticexpialidocious'.repeat(3), 'Marie-Philippe Charbonneau-Létourneau et Jean-Guy', null], ...SONGS.slice(1)] });
    for (const width of [320, 768, 1168]) {
        await page.setViewportSize({ width, height: 640 });
        await expect(button(page, 'Lancer')).toBeVisible();
        await expectNoSideScroll(page);
    }
});
