"""One-off edit of sketch.src.html (round 4): the named block sits on top of its age; phone headroom."""
import pathlib

p = pathlib.Path(__file__).resolve().parent / 'sketch.src.html'
s = p.read_text(encoding='utf-8')


def rep(a, b):
    global s
    assert s.count(a) == 1, (a, s.count(a))
    s = s.replace(a, b)


i = s.index('  // Stack order inside an age')
j = s.index('  function layout(c) {')
s = s[:i] + '''  // Stack order inside an age: whatever the beat is about goes on top, so a name above the stack points at it.
  const prize = (d) => d.n ? 3 : d.t === 'Dirty Harry' ? 2 : 0;
  const TOP = { prize, critics: prize, west: (d) => d.w ? 1 : 0, harry: (d) => d.h ? 1 : 0,
    chair: (d) => d.t === 'Play Misty for Me' ? 2 : d.role !== 'acted' ? 1 : 0,
    return: (d) => d.n ? 2 : d.t === 'Juror #2' ? 1 : 0 };
  let byAge = {};
  function order(step) {
    const rank = TOP[step] ?? prize;
    byAge = {};
    [...DATA].sort((a, b) => rank(a) - rank(b) || a.y - b.y).forEach((d) => { (byAge[d.a] ??= []).push(d); d.i = byAge[d.a].length - 1; });
  }
  order('prize');

''' + s[j:]
rep('const th = Math.min(tw * 1.05, (rh - ageH - (c.phone ? 12 : 17) - 2) / 2);', 'const th = Math.min(tw * 1.05, (rh - ageH - (c.phone ? 16 : 19) - 2) / 2);')
rep('  function draw(c, step) {\n    const L = layout(c);', '  function draw(c, step) {\n    order(step);\n    const L = layout(c);')
rep('L.base(20) - L.rh + L.ageH + (c.phone ? 26 : 58)', 'L.base(20) - L.rh + L.ageH + (c.phone ? 14 : 58)')
rep('  function drawYou() {\n', "  function drawYou() {\n    order('prize');\n")
p.write_text(s, encoding='utf-8')
print('ok')
