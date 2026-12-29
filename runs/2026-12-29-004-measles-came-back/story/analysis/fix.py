import os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
p = 'story/06_story_brief.md'
t = open(p, encoding='utf-8').read()
for a, b in [('when 47 or more places report', 'when nearly all states report'), ('held 17% [F36]', 'held 12% [F36]'),
             ('in 1933-42 to 303.5 [F3] in 1953-62', 'in 1933 to 1942 to 303.5 [F3] in 1953 to 1962'),
             ('Order: 1 is', 'Order: the first is'), ('audience; 2 is', 'audience; the second is'), ('expected; 3 and 4 are', 'expected; the third and fourth are'),
             ("story 2's fall", "the second story's fall"), ('1989-91', '1989 to 1991'),
             ('- 2023 onwards by state', '- Years after the data ends, by state'),
             ('from its description it shows case rates by state, 1929 to 2022.', 'from its description it shows case rates by state, 1929 to 2022 [web: https://ourworldindata.org/measles-vaccines-save-lives, 2026-12-29].')]:
    assert a in t, a
    t = t.replace(a, b)
open(p, 'w', encoding='utf-8').write(t)
