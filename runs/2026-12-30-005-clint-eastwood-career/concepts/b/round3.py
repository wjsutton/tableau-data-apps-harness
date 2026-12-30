"""One-off edit of sketch.src.html (round 3)."""
import pathlib

p = pathlib.Path(__file__).resolve().parent / 'sketch.src.html'
s = p.read_text(encoding='utf-8')


def rep(a, b):
    global s
    assert s.count(a) == 1, (a, s.count(a))
    s = s.replace(a, b)


rep('  .kit-title { grid-template-rows', '  body, .kit-svg { font-variant-numeric:lining-nums; }\n  h1, h2, .kit-hook, .note-big, .huge { font-variant-numeric:lining-nums; }\n  #yours .kit-quote blockquote { font-size:26px; }\n  .kit-title { grid-template-rows')
# title strip: bigger
rep('const bh = Math.max(5, Math.min(bw * 1.6, (h - 26) / 4 - 2));', 'const bh = Math.max(5, Math.min(34, (h - 26) / 4 - 2));')
# "from age 62" at the right end, clear of Unforgiven
rep("note(c, back, x + 6, top60 + (c.phone ? 11 : 18), 'lab', 'from age 62', { style:", "note(c, back, pr - 6, top60 + (c.phone ? 11 : 18), 'lab', 'from age 62', { 'text-anchor': 'end', style:")
rep("stat(c, over, ...topLeft, '0', ['nominations', 'in 50 titles, ages 25 to 60'], COL.ink);", "stat(c, over, ...topLeft, '0', c.phone ? ['nominations', 'in 50 titles before 62'] : ['Oscar nominations', 'in the 50 titles before 62'], COL.ink);")
rep("stat(c, over, ...topLeft, '61', c.phone ? ['was the age', 'before the first'] : ['his age the year before the first'], COL.ink);", "stat(c, over, ...topLeft, '0', c.phone ? ['nominations', 'by age 61'] : ['Oscar nominations by 61'], COL.ink);")
rep("c.phone ? ['Play Misty, 41'] : ['Play Misty', 'for Me']", "c.phone ? ['Play Misty, 41'] : ['Play Misty for Me']")
rep("{ label: 'Acted', colour: COL.acted }", "{ label: 'Acted only', colour: COL.acted }")
rep('The prizes came late; the good work was there all along.', "By critics' scores, good work was there long before the prizes.")
# Dirty Harry: one-line names; on a phone the score goes with the name
rep("DATA.filter((d) => d.h).forEach((d) => note(", "if (!c.phone) DATA.filter((d) => d.h).forEach((d) => note(")
rep("[[41, ['Dirty Harry']], [53, ['Sudden Impact']]]", "[[41, ['Dirty Harry 89%']], [53, ['Sudden Impact 51%']]]")
rep(": [[41, ['Dirty Harry']], [43, ['Magnum', 'Force']], [46, ['The', 'Enforcer']], [53, ['Sudden', 'Impact']], [58, ['The Dead', 'Pool']]];",
    ": [[41, ['Dirty Harry']], [43, ['Magnum Force']], [46, ['The Enforcer']], [53, ['Sudden Impact']], [58, ['The Dead Pool']]];")
rep('.words-photo img { height:110px; }', '.words-photo img { height:96px; }')
p.write_text(s, encoding='utf-8')
print('ok')
