import os, json, subprocess, sys
here = os.path.dirname(os.path.abspath(__file__))
run = os.path.join(here, '..', '..')
os.chdir(run)
out = subprocess.run([sys.executable, 'story/analysis/insights.py'], capture_output=True, text=True).stdout.strip().splitlines()[-1]
V = json.loads(out)
S = 'story/analysis/insights.py'
C = {
 'F1': ('The world had 2,493,078,259 people in 1950, the sum of the five age bands for World', 'people', None),
 'F2': ('The world had 8,091,185,162 people in 2023, the sum of the five age bands for World', 'people', 'A modelled estimate, not a census count.'),
 'F3': ('The world population in 2023 was 3.2 times its 1950 size', 'times', None),
 'F4': ('The world had 808,366,312 people aged 65 and over in 2023', 'people', 'Estimate.'),
 'F5': ('The world had 654,028,322 children under 5 in 2023', 'people', 'Estimate.'),
 'F6': ('2019 was the first year in which the world had more people aged 65 and over than under-5s', 'year', 'The web page the Researcher found says 2018: a different vintage of estimates. This file says 2019.'),
 'F7': ('The number of under-5s in the world peaked in 2017', 'year', 'Matches the benchmark.'),
 'F8': ('The world had 697,928,078 under-5s at the 2017 peak', 'people', None),
 'F9': ('The world had 126,304,100 people aged 65 and over in 1950', 'people', None),
 'F10': ('The world has 6.4 times as many people aged 65 and over in 2023 as in 1950', 'times', 'Compare 3.2 times for the whole population (F3).'),
 'F11': ('People aged 65 and over were 5.1% of the world in 1950', '%', 'Share of the sum of the five bands.'),
 'F12': ('People aged 65 and over were 10.0% of the world in 2023', '%', 'Share of the sum of the five bands.'),
 'F13': ('People under 15 (Under-5s plus Ages 5-14) were 34.8% of the world in 1950', '%', None),
 'F14': ('People under 15 (Under-5s plus Ages 5-14) were 25.0% of the world in 2023', '%', None),
 'F15': ('In 1950, 18 of the 237 countries and territories had more people aged 65 and over than under-5s', 'countries', None),
 'F16': ('In 2023, 130 of the 237 countries and territories had more people aged 65 and over than under-5s', 'countries', None),
 'F17': ('The file has 237 countries and territories, meaning entities with a country code', 'countries', None),
 'F18': ('In 2023, 56 of the 237 countries and territories had more people aged 65 and over than under 15', 'countries', None),
 'F19': ('In 1950, 1 of the 237 countries and territories had more people aged 65 and over than under 15', 'countries', None),
 'F20': ('In 2023, 29.5% of Japan was aged 65 and over, the highest of the 161 countries with at least 1 million people', '%', 'Vatican (44.9%) and Monaco (35.7%) are higher but have a few hundred and a few tens of thousands of people.'),
 'F21': ('In 2023, 24.2% of Italy was aged 65 and over, the second highest of the 161 countries with at least 1 million people', '%', None),
 'F22': ('In 2023, 11.7% of Japan was under 15', '%', None),
 'F23': ('In 2023, 49.2% of the Central African Republic was under 15, the highest of the 161 countries with at least 1 million people', '%', None),
 'F24': ('In 2023, 47.0% of Niger was under 15, the second highest of the 161 countries with at least 1 million people', '%', None),
 'F25': ('161 countries had at least 1 million people in 2023', 'countries', 'Used to leave out tiny places in rankings.'),
 'F26': ('Africa (UN) held 10.9% of the world\'s people under 15 in 1950', '%', None),
 'F27': ('Africa (UN) held 28.8% of the world\'s people under 15 in 2023', '%', None),
 'F28': ('Europe (UN) held 16.8% of the world\'s people under 15 in 1950', '%', None),
 'F29': ('Europe (UN) held 5.7% of the world\'s people under 15 in 2023', '%', None),
 'F30': ('Asia (UN) held 58.5% of the world\'s people under 15 in 1950', '%', None),
 'F31': ('Asia (UN) held 54.2% of the world\'s people under 15 in 2023', '%', None),
 'F32': ('Africa (UN) had 583,925,019 people under 15 in 2023', 'people', None),
 'F33': ('Africa (UN) had 53,036,512 people aged 65 and over in 2023', 'people', None),
 'F34': ('World population growth was fastest at 2.2% a year in 1964', '%', 'Year-on-year change in the sum of the five bands.'),
 'F35': ('The year of fastest world population growth was 1964', 'year', None),
 'F36': ('World population grew 0.9% in 2023', '%', 'Year-on-year change in the sum of the five bands.'),
 'F37': ('Japan\'s population peaked in 2009', 'year', None),
 'F38': ('Japan\'s population at its 2009 peak was 128,139,937', 'people', None),
 'F39': ('Japan had 124,250,923 people in 2023', 'people', None),
 'F40': ('Japan had 11,946,581 under-5s in 1950', 'people', None),
 'F41': ('Japan had 4,142,120 under-5s in 2023', 'people', None),
 'F42': ('Japan had 36,646,281 people aged 65 and over in 2023', 'people', None),
 'F43': ('Ecuador: 5.2% were aged 65 and over in 1950', '%', 'Ecuador is the country whose rise in the 65+ share (2.9 points) is the median of the 161 countries with at least 1 million people.'),
 'F44': ('Ecuador: 8.1% were aged 65 and over in 2023', '%', None),
 'F45': ('Ecuador: 40.6% were under 15 in 1950', '%', None),
 'F46': ('Ecuador: 25.0% were under 15 in 2023', '%', None),
 'F47': ('Ecuador had 3,516,717 people in 1950', 'people', None),
 'F48': ('Ecuador had 17,979,281 people in 2023', 'people', None),
 'F49': ('2023 was the first year Ecuador had more people aged 65 and over than under-5s', 'year', None),
 'F50': ('The middle country of the 161 with at least 1 million people saw its 65+ share rise 2.9 percentage points between 1950 and 2023', 'percentage points', 'Ecuador is that country.'),
 'F51': ('The middle country of the 161 with at least 1 million people had 7.1% aged 65 and over in 2023', '%', None),
 'F52': ('The middle country of the 161 with at least 1 million people had 25.2% under 15 in 2023', '%', None),
 'F53': ('Europe (UN) had 1.3 times as many people aged 65 and over as under 15 in 2023', 'times', None),
 'F54': ('Europe (UN) first had more people aged 65 and over than under 15 in 2006', 'year', None),
 'F55': ('Africa (UN) had 5.4 times as many under-5s in 2023 as in 1950', 'times', None),
 'F56': ('228 times a band repeats exactly from one year to the next in the same entity', 'cases', 'Mostly small places; harmless for the stories here.'),
 'F57': ('Those 228 repeats come from 43 entities', 'entities', None),
 'F58': ('The world has 1.9 times as many under-5s in 2023 as in 1950', 'times', None),
 'F60': ('Japan had 8.8 times as many people aged 65 and over as under-5s in 2023', 'times', None),
 'F61': ('Japan\'s 65+ share is 5.3 percentage points above second-placed Italy among the 161 countries with at least 1 million people', 'percentage points', None),
 'F62': ('96 country-years saw the total population move by more than 10% in one year', 'country-years', 'Computed in story/analysis/sceptic.py; the data cannot say why.'),
 'F59': ('The world has 43,899,756 fewer under-5s in 2023 than at the 2017 peak', 'people', None),
}
d = json.load(open('facts.json'))
d['facts'] = [f for f in d['facts'] if f['kind'] == 'quality']
for k, (claim, unit, cav) in C.items():
    d['facts'].append({'id': k, 'kind': 'insight', 'claim': claim, 'value': V[k], 'unit': unit, 'check': None, 'script': S, 'caveat': cav})
json.dump(d, open('facts.json', 'w'), indent=1)
print(len(d['facts']))
