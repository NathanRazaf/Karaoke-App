import { expect, expectAccessible, expectNoSideScroll, newCode, SERVER, test } from './helpers.js';

test('Home explains what is missing, and an unknown code', async ({ page }) => {
    await page.goto('/');
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Join' }).click();
    await expect(page.getByText('Enter your name.')).toBeVisible();
    await expect(page.getByLabel('Your name')).toBeFocused();

    await page.getByLabel('Your name').fill('Zoé');
    await page.getByLabel('6-digit code').fill('00');
    await page.getByRole('button', { name: 'Join' }).click();
    await expect(page.getByText('Enter all 6 digits.')).toBeVisible();

    await page.getByLabel('6-digit code').fill('000 001');
    await page.getByRole('button', { name: 'Join' }).click();
    await expect(page.getByText('No session has this code.')).toBeVisible();
    await expect(page.getByLabel('6-digit code')).toHaveValue('000001'); // kept
    await expectAccessible(page);
});

test('the code field: tap a box to correct it, and paste with a space', async ({ page }) => {
    await page.goto('/');
    const code = page.getByLabel('6-digit code');
    await code.click();
    await page.keyboard.type('964050');
    await expect(code).toHaveValue('964050');
    const box = await code.boundingBox();
    await code.click({ position: { x: box.width * 4.5 / 6, y: 30 } });
    await page.keyboard.type('05');
    await expect(code).toHaveValue('964005');

    await code.evaluate((input) => {
        const data = new DataTransfer();
        data.setData('text', '123 789');
        input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }));
    });
    await expect(code).toHaveValue('123789');
    await page.keyboard.press('Backspace');
    expect((await code.inputValue()).length).toBe(5);
});

test('creating a session', async ({ page, request }) => {
    await request.post(`${SERVER}/test/reset`);
    await page.goto('/');
    await page.getByRole('link', { name: 'Create a session' }).click();
    await expectAccessible(page);
    await page.getByRole('button', { name: 'Create session' }).click();
    await expect(page.getByText('Enter a session title.')).toBeVisible();
    await page.getByLabel('Session title').fill('Friday Night Karaoke');
    await page.getByLabel('Host password').fill('sesame');
    await page.getByLabel('Your own code').fill('123456');
    await page.getByRole('button', { name: 'Create session' }).click();
    await expect(page.getByText('This code is too easy to guess.')).toBeVisible();

    const code = newCode();
    await page.getByLabel('Your own code').fill(code);
    await page.getByRole('button', { name: 'Create session' }).click();
    await expect(page).toHaveURL(new RegExp(`/access-karaoke/${code}/share`));
    // The host at once: the key is already here
    expect(await page.evaluate(c => localStorage.getItem(`karaokeAdminToken_${c}`), code)).toBeTruthy();
});

test('French and dark are used from the first visit, and choices are remembered', async ({ browser }) => {
    const context = await browser.newContext({ locale: 'fr-CA', colorScheme: 'dark', baseURL: 'http://127.0.0.1:4175' });
    const page = await context.newPage();
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.getByRole('heading', { name: 'Rejoindre une session' })).toBeVisible();
    await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(16, 20, 19)');
    await expectAccessible(page);

    await page.getByRole('button', { name: 'Réglages' }).click();
    await page.getByRole('button', { name: 'Clair' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'English' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('html')).toHaveCSS('background-color', 'rgb(250, 251, 250)');
    await expect(page.getByRole('heading', { name: 'Join a session' })).toBeVisible();
    await context.close();
});

test('a sleeping server shows the waking screen, then goes on by itself', async ({ page }) => {
    let asleep = true;
    await page.route('**/api/sessions/by-code/**', route => asleep ? route.abort() : route.continue());
    await page.goto('/');
    await page.getByLabel('Your name').fill('Zoé');
    await page.getByLabel('6-digit code').fill('000002');
    await page.getByRole('button', { name: 'Join' }).click();
    await expect(page.getByRole('button', { name: 'Joining…' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Waking up the server' })).toBeVisible({ timeout: 8000 });
    await expectAccessible(page);
    asleep = false;
    await expect(page.getByText('No session has this code.')).toBeVisible();
});

test('nothing is wider than a small phone, in French', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.addInitScript(() => localStorage.setItem('karaokitLang', 'fr'));
    for (const path of ['/', '/create-karaoke', '/host']) {
        await page.goto(path);
        await expect(page.locator('h1')).toBeVisible();
        await expectNoSideScroll(page);
    }
});

for (const [lang, privacy, terms, deleted] of [
    ['en', 'Privacy Policy', 'Terms', '24 hours'], ['fr', 'Politique de confidentialité', 'Conditions d’utilisation', '24 heures']]) {
    test(`Privacy and Terms, in ${lang}`, async ({ page }) => {
        await page.addInitScript((value) => localStorage.setItem('karaokitLang', value), lang);
        await page.goto('/');
        await page.getByRole('main').getByRole('link', { name: privacy }).click();
        await expect(page.getByRole('heading', { name: privacy, level: 1 })).toBeVisible();
        await expect(page.getByText(deleted)).toBeVisible();
        await expect(page.getByRole('link', { name: /Google/ })).toHaveAttribute('href', 'https://policies.google.com/privacy');
        await expect(page.getByRole('link', { name: /@/ })).toHaveAttribute('href', /^mailto:/);
        await expectAccessible(page);
        await page.setViewportSize({ width: 320, height: 640 });
        await expectNoSideScroll(page);
        await page.getByRole('button', { name: lang === 'fr' ? 'Retour' : 'Back' }).click();
        await expect(page).toHaveURL('/');

        await page.goto('/terms');
        await expect(page.getByRole('heading', { name: terms, level: 1 })).toBeVisible();
        await expect(page.getByRole('link', { name: /YouTube/ })).toHaveAttribute('href', 'https://www.youtube.com/t/terms');
        await expectAccessible(page);
        await page.getByRole('link', { name: lang === 'fr' ? 'Retour' : 'Back' }).click();
        await expect(page).toHaveURL('/');
    });
}
