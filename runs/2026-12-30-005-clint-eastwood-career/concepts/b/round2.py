"""One-off edit of sketch.src.html (round 2)."""
import pathlib

p = pathlib.Path(__file__).resolve().parent / 'sketch.src.html'
s = p.read_text(encoding='utf-8')


def rep(a, b):
    global s
    assert s.count(a) == 1, (a, s.count(a))
    s = s.replace(a, b)


def block(start, end, new):
    global s
    i, j = s.index(start), s.index(end)
    s = s[:i] + new + s[j:]


# chunkier blocks: two across in each age
block('  function layout(c) {', '  const note = (c, parent', '''  function layout(c) {
    const left = c.phone ? 30 : 46, right = c.phone ? 2 : 8, top = c.phone ? 4 : 10;
    const cw = (c.w - left - right) / 10;
    const rh = (c.h - top - 2) / 8;
    const ageH = c.phone ? 13 : 18;
    const tw = (cw - (c.phone ? 4 : 10)) / 2;
    const th = Math.min(tw * 1.05, (rh - ageH - (c.phone ? 12 : 17) - 2) / 2);
    const x = (age) => left + (age % 10) * cw;
    const base = (age) => top + (Math.floor(age / 10) - 2) * rh + rh - ageH;
    const tx = (d) => {
      const n = byAge[d.a].length, inRow = d.i === n - 1 && n % 2 ? 1 : 2;
      return x(d.a) + cw / 2 - (inRow * tw + (inRow - 1) * 2) / 2 + (inRow === 2 ? (d.i % 2) * (tw + 2) : 0);
    };
    const stack = (age) => Math.ceil((byAge[age]?.length ?? 0) / 2) * (th + 2);
    return { left, cw, rh, th, tw, top, ageH, x, base, tx, stack, ty: (d) => base(d.a) - (Math.floor(d.i / 2) + 1) * (th + 2) };
  }

''')
rep('const n = byAge[age].length, size = c.phone ? 11 : 13;', 'const size = c.phone ? 11 : 14;')
rep('const bottom = L.base(age) - n * (L.th + 2) - 4 - up;', 'const bottom = L.base(age) - L.stack(age) - 4 - up;')
# the shaded half replaces the step line
block('    const edge62 = () => {', "    if (step === 'prize') {", '''    // From 62 on: the lower part of the life, tinted.
    const edge62 = () => {
      const top60 = L.base(60) + L.ageH - L.rh, x = L.x(62), end = L.base(90) + L.ageH;
      back.appendChild(Kit.svgEl('path', { d: `M${x},${top60}H${pr}V${end}H${L.left}V${top60 + L.rh}H${x}Z`, fill: '#ecdcae', opacity: .6 }));
      note(c, back, x + 6, top60 + (c.phone ? 11 : 18), 'lab', 'from age 62', { style: `fill:#7a5200;font-size:${c.phone ? 10.5 : 14}px` });
    };

''')
rep('Above 62 there are none.', 'All of them sit in the shaded part, from 62 on.')
rep('c.phone ? d.n : d.won ? `${d.n}, won ${d.won}` : d.n', 'd.n')
rep("tag(c, L, over, 62, ['Unforgiven'], { colour: COL.gold });\n      if (c.phone) tag", "tag(c, L, over, 62, c.phone ? ['Unforgiven'] : ['Unforgiven', 'won 2'], { colour: COL.gold });\n      if (c.phone) tag")
rep("['Million', 'Dollar Baby'], { colour: COL.gold, dx: L.cw * 0.12 }", "['Million', 'Dollar Baby', 'won 2'], { colour: COL.gold, dx: L.cw * 0.12 }")
rep("{ label: 'Oscar nomination', colour: COL.gold }, { label: 'His last film'", "{ label: c.phone ? 'Nominations' : 'Oscar nominations (count in block)', colour: COL.gold }, { label: 'His last film'")
# title picture: the number is the hero
rep('<div id="teaser"', '<div class="mid"><p class="huge" aria-hidden="true">62</p><p class="huge-say">his age in the year of the first film to bring him an Oscar nomination</p><div id="teaser"')
rep('The five nominated films all sit from 62 onwards."></div>', 'The five nominated films all sit from 62 onwards."></div></div>')
rep('He was on screen at 25. His first <b>Oscar nomination</b> came for a film released when he was <b>62</b>.', 'On screen at 25. No <b>Oscar nomination</b> for another 37 years. Then eleven.')
rep('#teaser { min-height:0; min-width:0; }', '''.mid { display:flex; flex-direction:column; min-height:0; min-width:0; text-align:center; }
  .huge { font:700 clamp(120px,27vh,300px)/.85 var(--head); color:var(--gold); }
  .huge-say { font:400 19px/1.35 var(--label); max-width:24em; margin:6px auto 0; }
  #teaser { flex:1; min-height:0; min-width:0; }''')
rep('#teaser { grid-column:1 / -1; grid-row:2; }', '.mid { grid-column:1 / -1; grid-row:2; } .huge { font-size:92px; } .huge-say { font-size:14px; } #teaser { flex:none; height:96px; }')
rep('grid-template-rows:minmax(0,1fr) 150px', 'grid-template-rows:minmax(0,1fr) auto')
rep('minmax(0,2.3fr) minmax(0,1fr); gap:20px;', 'minmax(0,1.7fr) minmax(0,1fr); gap:28px;')
rep('--stage:66svh', '--stage:64svh')
block('    const x = Kit.linear([25, 95]', '  drawTeaser(); addEventListener', '''    const x = Kit.linear([25, 95], [4, w - 4]);
    const bw = x(26) - x(25) - 1.5;
    const bh = Math.max(5, Math.min(bw * 1.6, (h - 26) / 4 - 2));
    const base = h - 22;
    DATA.forEach((d) => svg.appendChild(Kit.svgEl('rect', { x: x(d.a), y: base - (d.i + 1) * (bh + 2), width: bw, height: bh, fill: d.n ? COL.gold : '#b3a993' })));
    svg.appendChild(Kit.svgEl('line', { x1: 4, x2: w - 4, y1: base + 1, y2: base + 1, stroke: COL.ink }));
    [25, 40, 62, 80, 94].forEach((a) => { const t = svg.appendChild(Kit.svgEl('text', { x: x(a) + (a === 25 ? 0 : bw / 2), y: base + 17, 'text-anchor': a === 25 ? 'start' : a === 94 ? 'end' : 'middle', style: a === 62 ? `fill:${COL.gold};font-weight:600;font-size:16px` : '' })); t.textContent = a === 25 ? 'Age 25' : a; });
  }
''')
p.write_text(s, encoding='utf-8')
print('ok')
