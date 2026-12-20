import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { parseVizUrl } from '../tools/public-image.ts';
import { styleOf, twbFrom } from '../tools/tableau-public.ts';

/** A zip with one deflated file. Only the fields twbFrom reads are filled in. */
function zip(name: string, text: string): Buffer {
  const data = deflateRawSync(text);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(data.length, 20);
  central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(30 + name.length + data.length, 16);
  return Buffer.concat([local, Buffer.from(name), data, central, Buffer.from(name), end]);
}

test('parseVizUrl reads every form of Tableau Public address, and nothing else', () => {
  const want = { workbook: 'Book6_519', view: 'Splits' };
  assert.deepEqual(parseVizUrl('https://public.tableau.com/app/profile/wjsutton/viz/Book6_519/Splits'), want);
  assert.deepEqual(parseVizUrl('https://public.tableau.com/views/Book6_519/Splits?:showVizHome=n'), want);
  assert.deepEqual(parseVizUrl('https://public.tableau.com/profile/wjsutton#!/vizhome/Book6_519/Splits'), want);
  assert.throws(() => parseVizUrl('https://public.tableau.com/app/profile/wjsutton'), /not a Tableau Public viz/);
  assert.throws(() => parseVizUrl('https://example.com/views/a/b'), /not a Tableau Public viz/);
});

test('twbFrom reads the workbook from a zip or plain XML', () => {
  assert.equal(twbFrom(zip('My viz.twb', '<workbook/>')), '<workbook/>');
  assert.equal(twbFrom(Buffer.from('<workbook/>')), '<workbook/>');
  assert.throws(() => twbFrom(zip('data.hyper', 'x')), /no \.twb/);
});

test('styleOf counts colours in any case, and both ways a workbook writes fonts', () => {
  const s = styleOf(`<run fontname='Tableau Bold' fontsize='18' fontcolor='#0c2338'/><format attr='font-family' value='Tableau Book'/>
    <format attr='font-size' value='10'/><format attr='font-size' value='10'/><color>#0C2338</color><color>#b5252d</color>`);
  assert.deepEqual(s.colours, [{ value: '#0C2338', uses: 2 }, { value: '#B5252D', uses: 1 }]);
  assert.deepEqual(s.fonts.map((f) => f.value), ['Tableau Bold', 'Tableau Book']);
  assert.deepEqual(s.sizes, [{ value: '10', uses: 2 }, { value: '18', uses: 1 }]);
});
