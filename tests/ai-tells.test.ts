import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import { aiTells, bigClaims, cardWords } from '../tools/lib/ai-tells.ts';

test('lines from the v1.1.0 test app that read as AI are named, with what to do', () => {
  const says = (text: string, fix: RegExp) => assert.match(aiTells([text]).join('\n'), fix, text);
  says('Almost everyone fades — except these two', /^"Almost everyone fades — except these two": a dash/);
  says('He didn’t avoid fading; he faded far less than almost anyone else. He didn’t avoid fading. He just faded less.', /"not X\. It's Y"/);
  says('This is what "ordinary" fading looks like, next to the two winners above.', /closing line/);
  says('a genuine negative split', /overuses/);
  says('It’s not just a race', /"not just X"/);
  says('This is not a sprint, but a test', /"not X, but Y"/);
});

test('plain sentences, number ranges and titles with hyphens pass', () => {
  assert.deepEqual(aiTells([
    'Meb Keflezighi slowed by 3.6%, about half as much as the men’s field.', 'Miles 1–13 against miles 14–26.2', 'Kristen Fryburg-Zaitz', '2:09:08 – 2:42:21'.replace(' – ', '–'),
    'Sixty runners did not finish, and 11 of them stopped after mile 18.', 'She wasn’t leading at halfway. The pace rose after mile 20.', '−2.4%',
  ]), []);
});

test('sentences about everybody else are picked out to be counted', () => {
  const claims = bigClaims([
    'Almost everyone fades except these two', 'She ran 2.4% faster. Of the top four, she is the only one who did. Finished in 2:25:38', 'closest of any woman to the median',
    'He faded far less than almost anyone else.', 'Men only', 'Everyone', 'Checkpoints are only recorded at whole miles', 'Men slowed by 6.9%',
  ]);
  assert.deepEqual(claims, ['Almost everyone fades except these two', 'Of the top four, she is the only one who did.', 'closest of any woman to the median', 'He faded far less than almost anyone else.']);
});

test('words the Data card says to avoid, and a forecast with no label', () => {
  const card = { avoid: { workers: 'working-age people', 'the elderly': 'people aged 65 and over' }, time: { field: 'year', forecast_from: 2024 } };
  assert.deepEqual(cardWords(['Where tomorrow’s Workers  will be', 'Coworkers', 'UN forecast from 2024'], card), ['"Where tomorrow’s Workers will be": not "workers", say "working-age people"']);
  assert.match(cardWords(['Working-age people by 2050'], card)[0], /^the data is a forecast from 2024, and no words on the page say so/);
  assert.deepEqual(cardWords(['Projected to 2100'], card), []);
  assert.deepEqual(cardWords(['Workers'], {}), []);
});

test('the Builder reads the skill when it writes words, not at the start, and its licence ships with it', () => {
  const builder = fs.readFileSync('.claude/agents/builder.md', 'utf8');
  assert.doesNotMatch(builder, /^skills: .*\bhumanizer\b/m);
  assert.match(builder, /adds or changes words: Read `\.claude\/skills\/humanizer\/SKILL\.md`/);
  assert.match(fs.readFileSync('.claude/skills/humanizer/LICENSE', 'utf8'), /MIT License[^]*Siqi Chen/);
});
