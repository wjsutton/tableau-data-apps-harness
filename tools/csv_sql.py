"""Read-only SQL over one run's CSV files, for the Critic to work claims out from the raw rows.

    python3 tools/csv_sql.py <run-id> "<one SELECT>" [--limit N]

Each runs/<run-id>/data/*.csv becomes a table named after its file (marathon_mile_splits.csv -> marathon_mile_splits).
With only one CSV, `data` names it too.
Prints at most --limit rows (default 50, never more than 200) as a table, and says when it cut the result short.
On an error it lists every table's columns (quoted where SQL needs quotes) and, for a column that isn't there, the
closest one that is ("Split_Time_seconds" -> "Split Time_seconds").

It cannot write or read anything else: the CSVs are loaded into an in-memory database, then DuckDB's external
access is switched off and its settings locked, so COPY, ATTACH, INSTALL, LOAD, read_csv of another path and getenv
all fail. Only one SELECT is run; any other statement is refused before it runs.
"""
import difflib
import re
import sys
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_LIMIT, MAX_LIMIT = 50, 200
USAGE = 'usage: python3 tools/csv_sql.py <run-id> "<one SELECT>" [--limit N]'


def fail(message: str) -> None:
    print(message, file=sys.stderr)
    sys.exit(1)


def parse(argv: list[str]) -> tuple[str, str, int]:
    args, limit = list(argv), DEFAULT_LIMIT
    if '--limit' in args:
        i = args.index('--limit')
        if i + 1 >= len(args) or not args[i + 1].isdigit():
            fail(USAGE)
        limit = max(1, min(int(args[i + 1]), MAX_LIMIT))
        del args[i:i + 2]
    if len(args) != 2:
        fail(USAGE)
    return args[0], args[1], limit


def tables(run: str) -> dict[str, Path]:
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9._-]*', run) or '..' in run:
        fail(f'not a run id: {run!r}')
    data = (ROOT / 'runs' / run / 'data').resolve()
    found = {}
    for csv in sorted(data.glob('*.csv')) if data.is_dir() else []:
        real = csv.resolve()
        if real.parent != data:  # a link out of the data folder
            continue
        found[re.sub(r'\W', '_', csv.stem).lower()] = real
    if not found:
        fail(f'no CSV in runs/{run}/data/')
    return found


def connect(csvs: dict[str, Path]) -> duckdb.DuckDBPyConnection:
    con = duckdb.connect(':memory:')
    for name, path in csvs.items():
        con.execute(f'CREATE TABLE "{name}" AS SELECT * FROM read_csv_auto(?)', [str(path)])
    if len(csvs) == 1 and 'data' not in csvs:  # the name agents guess: 36 queries failed on it in two runs
        con.execute(f'CREATE VIEW data AS SELECT * FROM "{next(iter(csvs))}"')
    con.execute('SET enable_external_access = false')
    con.execute('SET lock_configuration = true')
    return con


def quoted(name: str) -> str:
    """A column name as SQL needs it written: in double quotes when it has a space or other mark."""
    return name if re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]*', name) else '"' + name.replace('"', '""') + '"'


def columns(con: duckdb.DuckDBPyConnection) -> list[tuple[str, str, str]]:
    return con.execute('SELECT table_name, column_name, data_type FROM information_schema.columns '
                       'WHERE table_name NOT IN (SELECT view_name FROM duckdb_views()) '
                       'ORDER BY table_name, ordinal_position').fetchall()


def schema(con: duckdb.DuckDBPyConnection) -> str:
    tables: dict[str, list[str]] = {}
    for t, c, kind in columns(con):
        tables.setdefault(t, []).append(f'{quoted(c)} {kind}')
    return '\n'.join(f'  {t}({", ".join(cols)})' for t, cols in tables.items())


def suggest(con: duckdb.DuckDBPyConnection, error: str) -> str:
    """For a column that isn't there, the closest that is: same letters ignoring case, spaces and _, else the nearest spelling."""
    m = re.search(r'column (?:named )?"([^"]+)"', error)
    if not m:
        return ''
    wanted, names = m.group(1), list(dict.fromkeys(c for _, c, _ in columns(con)))
    bare = lambda s: re.sub(r'[\W_]+', '', s.lower())
    near = [c for c in names if bare(c) == bare(wanted)] or [
        c for low in difflib.get_close_matches(wanted.lower(), [c.lower() for c in names], n=3, cutoff=0.6)
        for c in names if c.lower() == low]
    return f'\nno column {wanted!r}; did you mean {" or ".join(quoted(c) for c in near)}?' if near else ''


def show(columns: list[str], rows: list[tuple]) -> str:
    cells = [columns] + [['' if v is None else str(v) for v in row] for row in rows]
    widths = [max(len(r[i]) for r in cells) for i in range(len(columns))]
    line = lambda r: '| ' + ' | '.join(v.ljust(w) for v, w in zip(r, widths)) + ' |'
    return '\n'.join([line(cells[0]), '|' + '|'.join('-' * (w + 2) for w in widths) + '|'] + [line(r) for r in cells[1:]])


def main() -> None:
    sys.stdout.reconfigure(encoding='utf-8', newline='\n')
    run, sql, limit = parse(sys.argv[1:])
    con = connect(tables(run))
    try:
        statements = con.extract_statements(sql)
    except duckdb.Error as e:
        fail(f'{e}{suggest(con, str(e))}\ntables:\n{schema(con)}')
    if len(statements) != 1 or statements[0].type != duckdb.StatementType.SELECT:
        fail('only one SELECT is allowed: this tool reads the run\'s CSVs and nothing else')
    try:
        cur = con.execute(sql)
        rows = cur.fetchmany(limit + 1)
    except duckdb.Error as e:
        fail(f'{e}{suggest(con, str(e))}\ntables:\n{schema(con)}')
    print(show([d[0] for d in cur.description], rows[:limit]))
    print(f'{min(len(rows), limit)} row(s)' + (f', cut at {limit}: add ORDER BY and LIMIT, or aggregate' if len(rows) > limit else ''))


if __name__ == '__main__':
    main()
