// node --test tests
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, globSync } from 'node:fs';
import { clock, texts, translate } from '../src/texts.js';
import { length, looksLikeLink, myPlace } from '../src/queue.js';

const names = (text) => (text.match(/\{\w+\}/g) ?? []).sort();
const source = globSync('src/**/*.{js,jsx}').filter(file => !file.endsWith('texts.js'))
    .map(file => readFileSync(file, 'utf8')).join('\n');

test('every text exists in both languages', () => {
    for (const [key, forms] of Object.entries(texts)) {
        assert.equal(forms.length, 2, key);
        for (const form of forms) assert.ok(form?.trim(), `${key} is missing a language`);
        assert.deepEqual(names(forms[0]), names(forms[1]), `${key} has different values in French`);
    }
});

test('every text a page asks for exists', () => {
    const used = [...source.matchAll(/\bt\(([^()]*?)[,)]/g)].flatMap(([, args]) => [...args.replace(/=== '\w+'/g, '').matchAll(/'(\w+)'/g)])
        .map(([, key]) => key);
    assert.ok(used.length > 10);
    for (const key of used) assert.ok(texts[key], `"${key}" isn't in texts.js`);
});

test('every error has a text', () => {
    const errors = readFileSync('src/errors.js', 'utf8');
    const keys = [...errors.matchAll(/^ {4}\w+: '(\w+)'/gm)].map(([, key]) => key);
    assert.ok(keys.length > 15);
    for (const key of keys) assert.ok(texts[key], `"${key}" isn't in texts.js`);
});

test('no page has its own words', { todo: 'the old pages still do' }, () => {
    // Text between tags, and labels, must come from texts.js
    const own = [...source.matchAll(/>([^<>{}=;()]*[A-Za-zÀ-ÿ]{2}[^<>{}=;()]*)<\//g)].map(([, text]) => text.trim())
        .concat([...source.matchAll(/(?:placeholder|title|label)="([^"]+)"/g)].map(([, text]) => text));
    assert.deepEqual(own.filter(text => text && text !== 'KaraoKit'), []);
});

test('French punctuation keeps its no-break spaces', () => {
    for (const [key, [, french]] of Object.entries(texts)) assert.doesNotMatch(french, / :|« | »/, key);
});

test('one has its own form', () => {
    assert.equal(translate('en', 'songs', { n: 1 }), '1 song');
    assert.equal(translate('fr', 'songs', { n: 0 }), '0 chanson');
    assert.equal(translate('fr', 'waitSeconds', { n: 1 }), 'Attendez 1 seconde, puis réessayez.');
    for (const [key, [english]] of Object.entries(texts)) {
        if (/\{n\} \w+s\b/.test(english)) assert.ok(texts[`${key}_1`], `${key} needs a form for 1`);
    }
});

test('places in the queue', () => {
    assert.equal(translate('en', 'youAre', { nth: 2 }), 'You’re 2nd');
    assert.equal(translate('en', 'youAre', { nth: 11 }), 'You’re 11th');
    assert.equal(translate('en', 'youAre', { nth: 23 }), 'You’re 23rd');
    assert.equal(translate('fr', 'youAre', { nth: 3 }), 'Vous êtes 3e');

    const session = (now_singing, ...owners) => ({
        now_singing, items: owners.map((mine, i) => ({ id: String(i), mine, is_completed: false }))
    });
    assert.deepEqual(myPlace(session('0', false, false, false, true, false, true)), { place: 3, also: 5 });
    assert.deepEqual(myPlace(session(null, true)), { place: 1, also: null });
    assert.deepEqual(myPlace(session('0', true, false, true)), { singing: true, also: 2 });
    assert.equal(myPlace(session('0', true, true)).also, null); // never "1st"
    assert.equal(myPlace(session(null, false)), null);
});

test('times, lengths and links', () => {
    const evening = new Date(2026, 0, 1, 20, 41);
    assert.equal(clock('en', evening).replace(/\s/, ' '), '8:41 PM');
    assert.equal(clock('fr', evening).replace(/\s/g, ' '), '20 h 41');
    assert.equal(length(148), '2:28');
    assert.equal(length(3725), '1:02:05');
    for (const link of ['https://youtu.be/abc', 'www.deezer.com/x', 'youtube.com/watch?v=1', 'm.youtube.com/watch']) {
        assert.ok(looksLikeLink(link), link);
    }
    assert.ok(!looksLikeLink('non je ne regrette rien'));
});
