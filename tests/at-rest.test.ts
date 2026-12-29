import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atRest } from '../tools/lib/phone.ts';
import { useBrowser } from './helpers.ts';

const browser = useBrowser();

test('atRest: waits for a move to end, but not for one without end', async () => {
  const page = await browser().newPage();
  await page.setContent('<style>@keyframes spin { to { rotate: 1turn } } b { display: block; width: 20px; animation: spin 1s infinite } i { position: absolute; left: 0; transition: left .8s }</style><b></b><i>x</i>');
  await page.evaluate(() => { const i = document.querySelector('i')!; i.getBoundingClientRect(); i.style.left = '300px'; });
  const from = Date.now();
  await atRest(page);
  assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('i')!).left), '300px');
  assert.ok(Date.now() - from < 2500);
  await page.close();
});
