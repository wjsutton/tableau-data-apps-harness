"""Runs SQL on a private copy of the one table in a .tdsx or .hyper file, for hyper-query.ts.

One JSON object a line. First it prints {"id": 0, "table", "columns"}; then it answers each {"id", "sql"} on stdin with
{"id", "data": [{...}]} or {"id", "error"}, and stops when stdin closes.
Needs: pip install tableauhyperapi
"""
import datetime
import decimal
import json
import os
import shutil
import sys
import tempfile
import zipfile

from tableauhyperapi import Connection, HyperException, HyperProcess, Telemetry


def plain(value):
    if isinstance(value, decimal.Decimal):
        return int(value) if value == value.to_integral_value() else float(value)
    if hasattr(value, 'to_date'):  # tableauhyperapi's own Date
        value = value.to_date()
    return value.isoformat() if isinstance(value, datetime.date) else value


def copy_extract(source, target):
    if not source.lower().endswith('.tdsx'):
        shutil.copy(source, target)
        return
    with zipfile.ZipFile(source) as z:
        names = [n for n in z.namelist() if n.lower().endswith('.hyper')]
        if len(names) != 1:
            raise SystemExit(f'expected one .hyper in {os.path.basename(source)}, found {len(names)}')
        with z.open(names[0]) as src, open(target, 'wb') as dst:
            shutil.copyfileobj(src, dst)


def say(**reply):
    print(json.dumps(reply), flush=True)


def main(source):
    with tempfile.TemporaryDirectory() as tmp:
        copy = os.path.join(tmp, 'data.hyper')
        copy_extract(source, copy)
        with HyperProcess(Telemetry.DO_NOT_SEND_USAGE_DATA_TO_TABLEAU, parameters={'log_config': ''}) as process:
            with Connection(process.endpoint, copy) as c:
                tables = [t for s in c.catalog.get_schema_names() for t in c.catalog.get_table_names(s)]
                if len(tables) != 1:
                    raise SystemExit(f'expected one table in the extract, found {len(tables)}')
                columns = [{'name': col.name.unescaped, 'type': str(col.type)} for col in c.catalog.get_table_definition(tables[0]).columns]
                say(id=0, table=str(tables[0]), columns=columns)
                for line in sys.stdin:
                    request = json.loads(line)
                    try:
                        with c.execute_query(request['sql']) as result:
                            names = [col.name.unescaped for col in result.schema.columns]
                            say(id=request['id'], data=[dict(zip(names, map(plain, row))) for row in result])
                    except HyperException as err:
                        say(id=request['id'], error=str(err.main_message or err).splitlines()[0])


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    main(sys.argv[1])
