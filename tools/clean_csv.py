"""Read any ordinary CSV or TSV, write one clean CSV, and draft its Data card.

    python3 tools/clean_csv.py <file> --check
    python3 tools/clean_csv.py <file> --out <folder> --name <slug> [--source "<web address or credit line>"]

--check only reads the file: it prints what it would change, or why the file can't be used. With --out it writes the
original to <folder>/source/, the clean data to <folder>/<slug>.csv and the draft card to <folder>/card.json.
Nothing is changed without saying so ("changes" in the card), and what is ambiguous is left alone and reported.
Contract: harness/contracts.md "Data card". Exit codes: 0 read; 1 can't be used, with the reason on stderr.
Standard library only, so it works wherever the build does.
"""
import argparse
import collections
import csv
import datetime
import io
import itertools
import json
import os
import re
import shutil
import sys

MAX_ODD_LINES = 0.05  # more lines than this with the wrong number of cells, and the file isn't a table
MIN_YEAR_COLUMNS = 10
MISSING = {'', '.', '..', '...', '-', '–', '—', 'n/a', '#n/a', 'na', 'nan', 'null', 'none'}
NUMBER = re.compile(r'[+-]?(\d+(\.\d*)?|\.\d+)([eE][+-]?\d+)?')
GROUPED = re.compile(r'[+-]?\d{1,3}(?:([, \u00a0\u2009\u202f])\d{3})(?:\1\d{3})*(\.\d+)?')  # 8,300,678 or 8 300 678
EUROPEAN = re.compile(r'[+-]?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?')  # 8.300.678,5
CURRENCY = '[$\u00a2-\u00a5\u0e3f\u20a0-\u20cf]'
MONEY = re.compile(rf'([+-]?)\s*({CURRENCY})\s*([+-]?[\d.].*)|([+-]?[\d.].*?)\s*({CURRENCY})')  # -$5, $-5 or -5 €
ISO = re.compile(r'\d{4}-\d\d(-\d\d)?')
YEAR = re.compile(r'(?:1[5-9]|20|21)\d\d')
YEAR_HEADER = re.compile(r'(?:y|yr|x|f)?((?:1[5-9]|20|21)\d\d)(?: \[yr\d{4}\])?', re.I)
SLASHED = re.compile(r'(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})')
NOTE = re.compile(r'(source|notes?|last updated|data from|copyright|©|\*|\()', re.I)
RATE = re.compile(r'%|(?<![a-z])(rate|ratio|share|percent|percentage|pct|per|average|avg|mean|median|index|density|change|growth)(?![a-z])', re.I)
TOTAL = re.compile(r'(?<![a-z])(total|all|world|overall|everyone|everything)(?![a-z])', re.I)
CODE = re.compile(r'(^|[ _])(id|code|number|no|rank|key)$', re.I)
FORECAST = re.compile(r'proj|forecast|predict|scenario', re.I)


class CannotUse(Exception):
    """Why the file can't be used, and what would work."""


def plural(n, word):
    return f'{n:,} {word}{"" if n == 1 else "s"}'


def listed(names, most=8):
    return ', '.join(f'"{n}"' for n in names[:most]) + (f' and {len(names) - most} more' if len(names) > most else '')


# ---- From bytes to a table ----

def decode(raw):
    if not raw.strip():
        raise CannotUse('the file is empty')
    if raw[:2] == b'PK' or raw[:4] == b'\xd0\xcf\x11\xe0':
        raise CannotUse("it is a workbook or zip file, not text. Save it as a CSV first: Excel and JSON aren't supported yet")
    if raw[:2] in (b'\xff\xfe', b'\xfe\xff'):
        return raw.decode('utf-16'), ['read as UTF-16']
    if b'\0' in raw:
        raise CannotUse('it is not a text file')
    for encoding, said in (('utf-8-sig', []), ('cp1252', ['read as Windows text (cp1252): check accented names'])):
        try:
            return raw.decode(encoding), said
        except UnicodeDecodeError:
            pass
    raise CannotUse('its text encoding is neither UTF-8 nor Windows. Save it as "CSV UTF-8"')


def split(text):
    """The delimiter is the one that gives the most lines the same number of cells."""
    best = None
    for mark, name in ((',', 'commas'), (';', 'semicolons'), ('\t', 'tabs'), ('|', 'pipes')):
        try:
            rows = [(i, [c.strip() for c in r]) for i, r in enumerate(csv.reader(io.StringIO(text, newline=''), delimiter=mark), 1)]
        except csv.Error as err:
            raise CannotUse(f'it is not a readable CSV: {err}')
        rows = [(i, r) for i, r in rows if any(r)]
        widths = collections.Counter(len(r) for _, r in rows if len(r) > 1)
        if not widths:
            continue
        width, lines = max(widths.items(), key=lambda w: (w[1], w[0]))
        if best is None or (lines, width) > best[0]:
            best = (lines, width), mark, name, rows
    if best is None:
        raise CannotUse('it has only one column. A chart needs at least two, such as a name and a number')
    (_, width), mark, name, rows = best
    return mark, rows, width, [] if mark == ',' else [f'separated by {name}, not commas']


def only_first(row):
    return bool(row[0]) and not any(row[1:])


def is_table_header(cells):
    """Numbers where names should be mean there is no header, unless they count up: years, ages, months."""
    numbers = [float(c) for c in cells if NUMBER.fullmatch(c)]
    if not numbers:
        return True
    steps = {b - a for a, b in zip(numbers, numbers[1:])}
    return len(numbers) > 2 and len(steps) == 1 and steps.pop() > 0 or all(YEAR.fullmatch(c) for c in cells if NUMBER.fullmatch(c))


def find_table(rows, width):
    """The header is the first full line. Short lines above and below the table are titles and notes."""
    changes = []
    top = next(i for i, (_, r) in enumerate(rows) if len(r) == width and not (width > 2 and only_first(r)))
    line, header = rows[top]
    if not is_table_header(header):
        raise CannotUse(f'it has no header row: line {line} has numbers where the column names should be ({listed(header, 4)})')
    end = len(rows)
    while end > top + 1 and (len(rows[end - 1][1]) == 1 or (only_first(rows[end - 1][1]) and (len(rows[end - 1][1][0]) > 40 or NOTE.match(rows[end - 1][1][0])))):
        end -= 1
    notes = [' '.join(c for c in r if c) for _, r in rows[:top] + rows[end:]]
    body = rows[top + 1:end]
    if notes:
        changes.append(f'{plural(len(notes), "line")} above or below the table left out, and kept in "notes"')
    if not body:
        raise CannotUse('it has column names but no rows')
    odd = [i for i, r in body if len(r) != width]
    if len(odd) > MAX_ODD_LINES * len(body):
        raise CannotUse(f'{len(odd):,} of its {len(body):,} rows don\'t have the header\'s {width} cells, such as line {odd[0]}')
    if odd:
        changes.append(f'{plural(len(odd), "row")} left out, with the wrong number of cells: line {", ".join(map(str, odd[:10]))}{"..." if len(odd) > 10 else ""}')
    return header, [r for _, r in body if len(r) == width], notes, changes


def name_columns(header, rows):
    changes = []
    empty = [i for i, h in enumerate(header) if not h and not any(r[i] for r in rows)]
    if empty:
        header = [h for i, h in enumerate(header) if i not in empty]
        rows = [[c for i, c in enumerate(r) if i not in empty] for r in rows]
        changes.append(f'{plural(len(empty), "empty column")} left out')
    names, taken = [], {h.lower() for h in header}
    for i, h in enumerate(header, 1):
        name = base = ' '.join(h.split()) or f'column_{i}'
        n = 1
        while name.lower() in {x.lower() for x in names} or (not h and name.lower() in taken) or (n > 1 and name.lower() in taken):
            n += 1
            name = f'{base}_{n}'
        if not h:
            changes.append(f'column {i} had no name: called "{name}"')
        elif n > 1:
            changes.append(f'a second "{base}" is now "{name}"')
        names.append(name)
    if len(names) < 2:
        raise CannotUse('it has only one column. A chart needs at least two, such as a name and a number')
    return names, rows, changes


def unpivot(names, rows):
    """A column per year becomes a row per year."""
    years = {i: m.group(1) for i, n in enumerate(names) if (m := YEAR_HEADER.fullmatch(n))}
    if len(years) < MIN_YEAR_COLUMNS:
        return names, rows, []
    keep = [i for i in range(len(names)) if i not in years]
    taken = {names[i].lower() for i in keep}
    year, value = (n if n not in taken else f'{n}_2' for n in ('year', 'value'))
    long = [[r[i] for i in keep] + [y, r[c]] for r in rows for c, y in years.items()]
    return [names[i] for i in keep] + [year, value], long, [f'{len(years)} year columns turned into "{year}" and "{value}": {len(rows):,} rows became {len(long):,}']


# ---- Values ----

def is_number(v):
    """Codes such as 007 are text."""
    return bool(NUMBER.fullmatch(v)) and not re.match(r'[+-]?0\d', v)


def too_long(v):
    """A data source holds whole numbers of up to 64 bits. A longer one is an ID, and a decimal would round it."""
    return bool(re.fullmatch(r'[+-]?\d+', v)) and (len(v) > 20 or not -2**63 <= int(v) < 2**63)


def unmoney(v):
    """A value without its currency sign, and the sign: '' if it has none."""
    m = MONEY.fullmatch(v)
    if not m:
        return v, ''
    return (m.group(1) + m.group(3), m.group(2)) if m.group(2) else (m.group(4), m.group(5))


def looks_numeric(v):
    v = unmoney(v.rstrip('% '))[0]
    return is_number(v) or bool(GROUPED.fullmatch(v) or (re.search('[.,]', v) and EUROPEAN.fullmatch(v)))


def clean_column(name, values, european):
    """Returns the values, whether they are numbers, whether they were percentages, and what changed."""
    filled = [v for v in values if v.lower() not in MISSING]
    signs = list(dict.fromkeys(v for v in values if v and v.lower() in MISSING))
    missing = [f'{listed(signs)} read as missing'] if signs else []
    if not filled:
        return [''] * len(values), False, False, [f'"{name}" has no values: {missing[0]}'] if signs else []
    percent = all(v.endswith('%') for v in filled)
    minus = lambda v: v.replace('\u2212', '-')
    money = list(dict.fromkeys(unmoney(minus(v))[1] for v in filled))
    if percent:
        bare = lambda v: minus(v)[:-1].rstrip()
    elif len(money) == 1:
        bare = lambda v: unmoney(minus(v))[0]
    else:
        bare = minus
    shown = [bare(v) for v in filled]
    plain = [is_number(v) for v in shown]
    grouped = [bool(GROUPED.fullmatch(v)) for v in shown]
    said = []
    if european and any(',' in v for v in shown) and all(EUROPEAN.fullmatch(v) for v in shown):
        read = lambda v: v.replace('.', '').replace(',', '.')
        said.append('commas read as decimal points')
    elif all(p or g for p, g in zip(plain, grouped)):
        if european is None and any(',' in v for v in shown):
            return values, False, False, [f'"{name}" left as text: "{next(v for v in shown if "," in v)}" could be thousands or decimals']
        read = lambda v: re.sub('[, \u00a0\u2009\u202f]', '', v)
        if any(grouped):
            said.append('thousands separators removed')
    else:
        dates = [SLASHED.fullmatch(v) for v in filled]
        if all(dates):
            return read_dates(name, values, dates, missing)
        if all(ISO.fullmatch(v) for v in filled):
            return ['' if v in signs else v for v in values], False, False, [f'"{name}": {missing[0]}'] if signs else []
        odd = [v for v in filled if not looks_numeric(minus(v))]
        if len(odd) >= 0.5 * len(filled):
            return values, False, False, []
        # Mostly numbers, so somebody should know.
        currencies = [c for c in money if c]
        if len(currencies) > 1:
            why = f'it mixes {listed(currencies)}'
        elif len(money) > 1 and not odd:
            why = f'only some of its values have a {listed(currencies)}'
        else:
            odd = odd or [v for v, p, g in zip(filled, plain, grouped) if not (p or g)]
            why = f'{plural(len(odd), "value")} not a number, such as {listed(list(dict.fromkeys(odd)), 3)}'
        return values, False, False, [f'"{name}" left as text: {why}']
    cleaned = ['' if v.lower() in MISSING else read(bare(v)) for v in values]
    long = next((v for v in cleaned if too_long(v)), None)
    if long:
        return values, False, False, [f'"{name}" left as text: "{long}" is too long to store as a whole number']
    if percent:
        said.append('% removed, so 12 means 12%')
    elif money != ['']:
        said.append(f'"{money[0]}" removed, so 12 means {money[0]}12')
    said += missing
    if any('\u2212' in v for v in filled):
        said.append('− read as a minus sign')
    return cleaned, True, percent, [f'"{name}": {"; ".join(said)}'] if said else []


def read_dates(name, values, dates, missing):
    first, second = (max(int(m.group(i)) for m in dates) for i in (1, 2))
    if first <= 12 and second <= 12:
        return values, False, False, [f'"{name}" left as text: {dates[0].group()} could be day or month first']
    day, month = (1, 2) if first > 12 else (2, 1)
    try:
        iso = {m.group(): datetime.date(int(m.group(3)), int(m.group(month)), int(m.group(day))).isoformat() for m in dates}
    except ValueError:
        return values, False, False, [f'"{name}" left as text: not every value is a real date']
    said = [f'dates read as {"day" if day == 1 else "month"} first'] + missing
    return [iso.get(v, '') for v in values], False, False, [f'"{name}": {"; ".join(said)}']


def decimal_commas(mark, rows):
    """True if the file writes 83,2 for 83.2, False if it can't, None if nothing settles it."""
    if mark == ',':
        return False
    cells = {unmoney(c.rstrip('% '))[0] for r in rows for c in r if ',' in c}
    if any(EUROPEAN.fullmatch(c) and not GROUPED.fullmatch(c) for c in cells):
        return True
    return False if any(GROUPED.fullmatch(c) and (c.count(',') > 1 or '.' in c) for c in cells) else None


def read_file(source):
    with open(source, 'rb') as f:
        text, changes = decode(f.read())
    if text.lstrip()[:1] in ('{', '['):
        try:
            json.loads(text)
        except ValueError:
            pass
        else:
            raise CannotUse("it is JSON. Save it as a CSV first: Excel and JSON aren't supported yet")
    mark, lines, width, said = split(text)
    header, rows, notes, more = find_table(lines, width)
    names, rows, named = name_columns(header, rows)
    names, rows, turned = unpivot(names, rows)
    changes += said + more + named + turned
    european = decimal_commas(mark, rows)
    columns, numbers, percents = [], set(), set()
    for name, values in zip(names, zip(*rows)):
        values, number, percent, said = clean_column(name, list(values), european)
        columns.append(values)
        changes += said
        if number:
            numbers.add(name)
        if percent:
            percents.add(name)
    t = Table(names, columns, numbers, percents, notes, changes)
    time = find_time(t)
    if time and '' in t.data[time]:
        changes.append(f'"{time}" says when, and is blank in {t.data[time].count(""):,} of {plural(t.rows, "row")}')
    return t


class Table:
    def __init__(self, names, columns, numbers, percents, notes, changes):
        self.names, self.numbers, self.percents, self.notes, self.changes = names, numbers, percents, notes, changes
        self.data = dict(zip(names, columns))
        self.rows = len(columns[0])


# ---- The draft card ----

def find_time(t):
    def is_time(n):
        values = {v for v in t.data[n] if v}
        if n not in t.numbers:
            return values and all(ISO.fullmatch(v) for v in values)
        return values and all(YEAR.fullmatch(v) for v in values) and (re.search('year|date', n, re.I) or len(values) > 1)
    found = sorted((n for n in t.names if is_time(n)), key=lambda n: '' in t.data[n])  # columns without blanks first
    return next((n for n in found if re.search('year|date|month|week|day', n, re.I)), found[0] if found else None)


def find_forecast(t, time, today):
    """Where forecasts start: from a column that says so, or the first date still to come."""
    when = t.data[time]
    for n in t.names:
        values = set(t.data[n])
        if n == time or n in t.numbers or not 2 <= len(values) <= 4:
            continue
        for v in sorted(values):
            if not FORECAST.search(v):
                continue
            ahead = {w for w, x in zip(when, t.data[n]) if x == v and w}
            if ahead and not ahead & {w for w, x in zip(when, t.data[n]) if x != v}:
                return {'forecast_from': min(ahead), 'flag': {'field': n, 'value': v}}
    later = [w for w in set(when) if w > today.isoformat()[:len(w)]]
    return {'forecast_from': min(later)} if later else {}


def find_grain(t, time, measures):
    """The fewest columns that name one row."""
    candidates = [n for n in t.names if n not in measures][:10]
    for size in (1, 2, 3):
        for names in itertools.combinations(candidates, size):
            if len(set(zip(*(t.data[n] for n in names)))) == t.rows:
                return list(names)
    return []


def find_levels(t, time, measures):
    """Which values of a column are totals of others? Compares their sums at each point in time."""
    counts = [m for m in measures if not is_rate(t, m)]
    when = t.data[time] if time else ['always'] * t.rows  # rows with no time are left out of the sums
    for n in (n for n in t.names if n not in measures and n != time):
        kinds = collections.Counter(t.data[n])
        if not 2 <= len(kinds) <= 400:
            continue
        # One row of it at each point in time, like a World row, or the total of one measure among several columns of text.
        seen = collections.Counter((k, w) for k, w in zip(t.data[n], when) if w)
        most = {k: max((c for (a, _), c in seen.items() if a == k), default=0) for k in kinds}
        totals = [k for k in kinds if most[k] == 1]
        for m in counts:
            sums = collections.defaultdict(lambda: collections.defaultdict(float))
            for k, w, v in zip(t.data[n], when, t.data[m]):
                if v and w:
                    sums[k][w] += float(v)
            whole = collections.defaultdict(float)
            for by in sums.values():
                for w, v in by.items():
                    whole[w] += v
            biggest = sorted(totals, key=lambda k: -sum(sums[k].values()))[:1]
            for total in biggest:
                near = lambda part, want: sum(abs(part.get(w, 0) - v) <= 0.02 * abs(v) for w, v in want.items()) >= 0.95 * len(want) > 0
                want = {w: v for w, v in sums[total].items() if v}
                if len(want) < 3 and not TOTAL.search(total):
                    continue  # 4 + 6 = 10 could be chance
                adds_up = [k for k in kinds if k != total and most[k] > 1 and near(sums[k], want)]
                if adds_up:
                    return {'field': n, 'total': total, 'adds_up': adds_up}
                others = sum(1 for k in kinds if k != total)
                if others > 1 and near({w: whole[w] - v for w, v in want.items()}, want):
                    return {'field': n, 'total': total, 'adds_up': 'rest'}
    return None


def is_rate(t, name):
    return name in t.percents or bool(RATE.search(name))


def draft_card(t, source, today):
    time = find_time(t)
    measures = [n for n in t.names if n in t.numbers and n != time and not CODE.search(n)]
    where = {} if not source else {'url': source} if re.match(r'https?://\S+$', source) else {'credit': source}
    levels = find_levels(t, time, measures)
    number = lambda v: int(v) if v.isdigit() else v
    ahead = find_forecast(t, time, today) if time else {}
    if 'forecast_from' in ahead:
        ahead['forecast_from'] = number(ahead['forecast_from'])
    return {
        'source': {'status': 'supplied' if source else 'unknown', **where},
        'changes': t.changes,
        **({'notes': t.notes} if t.notes else {}),
        'grain': find_grain(t, time, measures),
        **({'time': {'field': time, **ahead}} if time else {}),
        **({'levels': levels} if levels else {}),
        'measures': {m: {'kind': 'rate' if is_rate(t, m) else None, 'unit': None} for m in measures},
    }


def main(argv=None):
    parser = argparse.ArgumentParser(prog='clean_csv.py')
    parser.add_argument('file')
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--out')
    parser.add_argument('--name')
    parser.add_argument('--source', default='')
    parser.add_argument('--today', type=datetime.date.fromisoformat, default=datetime.date.today(), help=argparse.SUPPRESS)  # for tests
    a = parser.parse_args(argv)
    if not a.check and not (a.out and re.fullmatch(r'[A-Za-z0-9][\w.-]*', a.name or '')):
        parser.error('give --check, or --out <folder> and --name <slug>')

    t = read_file(a.file)
    if not a.check:
        card = draft_card(t, a.source.strip(), a.today)
        kept = os.path.join(a.out, 'source', os.path.basename(a.file))
        os.makedirs(os.path.dirname(kept), exist_ok=True)
        if not (os.path.exists(kept) and os.path.samefile(a.file, kept)):
            shutil.copyfile(a.file, kept)
        with open(os.path.join(a.out, f'{a.name}.csv'), 'w', encoding='utf-8', newline='') as f:
            writer = csv.writer(f, lineterminator='\n')
            writer.writerow(t.names)
            writer.writerows(zip(*t.data.values()))
        with open(os.path.join(a.out, 'card.json'), 'w', encoding='utf-8') as f:
            f.write(json.dumps(card, ensure_ascii=False, indent=2) + '\n')
    print(f'{plural(t.rows, "row")}, {plural(len(t.names), "column")}: {", ".join(t.names)}')
    for change in t.changes:
        print(f'- {change}')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')
    try:
        main()
    except (CannotUse, OSError) as err:
        raise SystemExit(f"can't use {os.path.basename(sys.argv[1])}: {err}")
