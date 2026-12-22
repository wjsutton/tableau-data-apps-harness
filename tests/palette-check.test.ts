// tools/palette-check.ts: the style guide's colours, checked with the Accessibility Gate's own sums before any app code.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { colourBlindDistance, contrastRatio } from '../tools/lib/gate/colours.ts';
import { checkPalette, main, parsePalette, type Swatch } from '../tools/palette-check.ts';
import { tmpDir } from './helpers.ts';

// The marathon's own section (runs/2026-12-21-001-marathon-mile-splits/style-guide.md), shortened.
const MARATHON = `# Style
## Colours (all checked at 4.5:1 for text on white, 3:1 for marks)
- Page \`#FFFFFF\`; panel tint \`#F5F3EF\`; rules \`#D9D4CB\`.
- Text \`#1B1B1B\`; secondary text \`#595959\` (never paler than \`#767676\`).
- Men \`#0C2338\` (navy, taken from the original). Women \`#C2410C\` (burnt orange).
- Non-finisher bars are stacked, men \`#0C2338\` and women \`#C2410C\`, outlined in grey \`#595959\`. Red \`#B5252D\` is no longer used: too close to the orange.
- Selected runner ring \`#6A1B9A\` (purple). Changed from red and black because navy \`#0C2338\` and near-black look alike.
- Focus ring \`#005FCC\`, 3 px.

## Type
- Body \`#123456\` is not a colour of the palette.
`;
const roles = (md: string) => parsePalette(md).swatches.map((s) => `${s.role} ${s.hex}`);

test('each colour takes its role from the words before it; a colour only mentioned is skipped', () => {
  assert.deepEqual(roles(MARATHON), [
    'background #FFFFFF', 'background #F5F3EF', 'decoration #D9D4CB', 'text #1B1B1B', 'text #595959',
    'data #0C2338', 'data #C2410C', 'data #595959', 'data #6A1B9A', 'ui #005FCC',
  ]);
  assert.deepEqual(parsePalette(MARATHON).skipped.sort(), ['#767676', '#B5252D']);
  assert.deepEqual(roles('## Colors\n- Text: `#333` for headings, `#0072B2` for links\n- Background: `#fafafa`\n'), ['text #333333', 'text #0072B2', 'background #FAFAFA'], 'a "Role:" names every colour in the bullet');
  assert.throws(() => parsePalette('## Type\n- `#000`'), /no "## Colours" section/);
});

test('a "Label: #hex" bullet takes its role from the label, as written in the 2026-12-21 test build', () => {
  // runs/2026-12-21-001-marathon-mile-splits-test/style-guide.md as the designer first wrote it. The colon used to hide the
  // label, so the page background was checked as a data colour on the panel.
  const written = `## Colours
- Page background: #FAF8F5
- Panel background: #FFFFFF
- Text: #14233A
- Muted text: #55606C
- Rules and gridlines: #D9D4CC
- Focus: #0B57D0
- Data: #B5252D (slower)
- Data: #1F5FA8 (faster)
- Decoration: #EFEAE2 (neutral grid cells)
`;
  assert.deepEqual(roles(written), [
    'background #FAF8F5', 'background #FFFFFF', 'text #14233A', 'text #55606C', 'decoration #D9D4CC', 'ui #0B57D0',
    'data #B5252D', 'data #1F5FA8', 'decoration #EFEAE2',
  ]);
  assert.ok(!checkPalette(parsePalette(written).swatches).issues.some((i) => i.text.includes('#FAF8F5 on')), 'the page is not a data colour');
  // The same file after the builder rewrote it with explicit roles: the override still wins over the words after it.
  assert.deepEqual(roles('## Colours\n- Background: #FAF8F5 (page)\n- Text: #55606C (muted)\n- Decoration: #D9D4CC (rules and gridlines)\n- UI: #0B57D0 (focus ring)\n- Data: #14233A (selected runner, drawn with a thick outline and a label)\n'),
    ['background #FAF8F5', 'text #55606C', 'decoration #D9D4CC', 'ui #0B57D0', 'data #14233A']);
  assert.deepEqual(roles('## Colours\n- Card surface: #F7F7F7\n- Body text: #222222\n- Axis labels: #595959\n- Gridlines: #E0E0E0\n- **Men**: `#0C2338`\n'),
    ['background #F7F7F7', 'text #222222', 'text #595959', 'decoration #E0E0E0', 'data #0C2338']);
});

test("the sums are the Gate's: WCAG contrast, and colour-blind distance with blue-yellow added on request", () => {
  assert.equal(contrastRatio('#FFFFFF', '#000000'), 21);
  assert.equal(contrastRatio('#767676', '#FFFFFF').toFixed(2), '4.54');
  assert.equal(colourBlindDistance('#b2912f', '#8c9a2b').sight.endsWith('anopia'), true);
  const both = ['protanopia', 'deuteranopia', 'tritanopia'] as const;
  assert.ok(colourBlindDistance('#0072B2', '#009E73', [...both]).distance <= colourBlindDistance('#0072B2', '#009E73').distance);
});

test('a failing pair is named with the nearest colour that passes, and that colour does pass', () => {
  const swatch = (role: Swatch['role'], hex: string): Swatch => ({ role, hex, label: '' });
  const { issues } = checkPalette([swatch('background', '#FFFFFF'), swatch('text', '#999999'), swatch('data', '#B2912F'), swatch('data', '#8C9A2B'), swatch('ui', '#EEEEEE')]);
  const lines = issues.map((i) => i.text);
  assert.match(lines[0], /^text #999999 on #FFFFFF is 2\.84:1, needs 4\.5:1 \(1\.4\.3\)\. Nearest that passes on every background: (#[0-9A-F]{6})$/);
  assert.ok(contrastRatio(lines[0].slice(-7), '#FFFFFF') >= 4.5);
  assert.ok(lines.some((l) => /^ui #EEEEEE on #FFFFFF is 1\.\d+:1, needs 3:1 \(1\.4\.11\)/.test(l)));
  const alike = lines.find((l) => l.startsWith('data #B2912F and #8C9A2B look alike with'))!;
  const fix = alike.match(/#8C9A2B to (#[0-9A-F]{6})$/)![1];
  for (const sight of ['protanopia', 'deuteranopia', 'tritanopia'] as const) assert.ok(colourBlindDistance('#B2912F', fix, [sight]).distance >= 7);
  assert.deepEqual(checkPalette([swatch('text', '#000000'), swatch('data', '#0072B2'), swatch('data', '#D55E00')]), { issues: [], backgrounds: ['#FFFFFF'] }, 'no background means white');
});

test('the command reads the run\'s style guide and exits 3 on a failure, 0 on a pass', async () => {
  const root = tmpDir('palette-');
  const runDir = path.join(root, 'runs', 'r1');
  fs.mkdirSync(runDir, { recursive: true });
  const go = async () => {
    const said: string[] = [];
    return { code: await main(['--run', 'r1'], { root, say: (m) => said.push(m) }), said: said.join('\n') };
  };
  await assert.rejects(go(), /no style guide/);
  fs.writeFileSync(path.join(runDir, 'style-guide.md'), '## Colours\n- Page `#FFFFFF`\n- Text `#AAAAAA`\n- Series `#0072B2` and `#D55E00`\n');
  const failed = await go();
  assert.equal(failed.code, 3);
  assert.match(failed.said, /^FAIL palette: 1 issue\n- text #AAAAAA on #FFFFFF/);
  assert.match(failed.said, /data #0072B2, #D55E00/);
  fs.writeFileSync(path.join(runDir, 'style-guide.md'), '## Colours\n- Page `#FFFFFF`\n- Text `#1B1B1B`\n- Series `#0072B2` and `#D55E00`\n');
  assert.deepEqual((await go()).code, 0);
});
