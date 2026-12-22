"""Package a CSV or .hyper file as a .tdsx that the Tableau MCP's publish-datasource accepts.

    python3 tools/make_tdsx.py <input.csv|input.hyper> <output.tdsx>

publish-datasource takes .tds/.tdsx only, and Tableau Cloud needs file data as an extract.
CSV columns become INT, DOUBLE, DATE or TEXT, whichever fits every non-empty value; empty cells are null.
It refuses what would publish a useless data source. tools/clean_csv.py turns an ordinary CSV into one this reads correctly.
Needs: pip install tableauhyperapi
"""
import csv
import datetime
import math
import os
import re
import shutil
import sys
import tempfile
import zipfile
from xml.sax.saxutils import quoteattr

from tableauhyperapi import (Connection, CreateMode, HyperProcess, Inserter, NULLABLE, SchemaName,
                             SqlType, TableDefinition, TableName, Telemetry)

PARSERS = [(SqlType.big_int, int), (SqlType.double, float), (SqlType.date, datetime.date.fromisoformat), (SqlType.text, str)]


def keeps_text(value):
    """Codes such as 007 or 1_000, and whole numbers over 64 bits, would be changed by turning them into numbers."""
    too_long = re.fullmatch(r'[+-]?\d+', value.strip()) and not -2**63 <= int(value) < 2**63
    return too_long or '_' in value or (len(value) > 1 and value[0] == '0' and value[1].isdigit())


def column_type(values):
    values = [v for v in values if v != '']
    for sql_type, parse in PARSERS[:-1]:
        try:
            if values and all(not keeps_text(v) and parse(v) is not None for v in values):
                return sql_type, parse
        except ValueError:
            pass
    return PARSERS[-1]


def csv_to_hyper(source, target, endpoint):
    with open(source, encoding='utf-8-sig', newline='') as f:
        header, *rows = csv.reader(f)
    rows = [r for r in rows if r]
    odd = next((i for i, r in enumerate(rows, 2) if len(r) != len(header)), None)
    if odd:
        raise SystemExit(f'{source}: row {odd} has a different number of cells from the header. Clean it first: tools/clean_csv.py')
    types = [column_type([r[i] for r in rows]) for i in range(len(header))]
    for i, (name, (_, parse)) in enumerate(zip(header, types)):
        if parse is float and not all(math.isfinite(float(r[i])) for r in rows if r[i] != ''):
            raise SystemExit(f'{source}: "{name}" holds NaN or infinity, which no chart can show. Clean it first: tools/clean_csv.py')
    table = TableDefinition(TableName('Extract', 'Extract'),
                            [TableDefinition.Column(name, t(), NULLABLE) for name, (t, _) in zip(header, types)])
    with Connection(endpoint, target, CreateMode.CREATE_AND_REPLACE) as c:
        c.catalog.create_schema(SchemaName('Extract'))
        c.catalog.create_table(table)
        with Inserter(c, table) as inserter:
            inserter.add_rows([[None if v == '' else parse(v) for v, (_, parse) in zip(r, types)] for r in rows])
            inserter.execute()


def main(source, output):
    name = os.path.splitext(os.path.basename(output))[0]
    with tempfile.TemporaryDirectory() as tmp:
        hyper = os.path.join(tmp, 'data.hyper')
        with HyperProcess(Telemetry.DO_NOT_SEND_USAGE_DATA_TO_TABLEAU, parameters={'log_config': ''}) as process:
            if source.lower().endswith('.hyper'):
                shutil.copy(source, hyper)
            else:
                csv_to_hyper(source, hyper, process.endpoint)
            with Connection(process.endpoint, hyper) as c:
                tables = [t for s in c.catalog.get_schema_names() for t in c.catalog.get_table_names(s)]
                if len(tables) != 1:
                    raise SystemExit(f'expected one table in the extract, found {len(tables)}: {tables}')
                table = tables[0]
                rows = c.execute_scalar_query(f'SELECT COUNT(*) FROM {table}')
                columns = [(col.name.unescaped, str(col.type)) for col in c.catalog.get_table_definition(table).columns]
        if not rows or len(columns) < 2:
            raise SystemExit(f'{source}: {rows} rows and {len(columns)} column(s) is not a dataset. Is it the right file, and separated by commas? tools/clean_csv.py reads other kinds')
        ref = f'[{table.schema_name.name.unescaped}].[{table.name.unescaped}]'
        tds = f"""<?xml version='1.0' encoding='utf-8' ?>
<datasource formatted-name='federated.harness' inline='true' version='18.1' xmlns:user='http://www.tableausoftware.com/xml/user'>
  <connection class='federated'>
    <named-connections>
      <named-connection caption={quoteattr(name)} name='hyper.harness'>
        <connection authentication='auth-none' class='hyper' dbname='Data/Extracts/data.hyper' default-settings='yes' schema={quoteattr(table.schema_name.name.unescaped)} sslmode='' tablename={quoteattr(table.name.unescaped)} username='tableau_internal_user' />
      </named-connection>
    </named-connections>
    <relation connection='hyper.harness' name={quoteattr(table.name.unescaped)} table={quoteattr(ref)} type='table' />
  </connection>
</datasource>
"""
        with zipfile.ZipFile(output, 'w', zipfile.ZIP_DEFLATED) as z:
            z.writestr(f'{name}.tds', tds)
            z.write(hyper, 'Data/Extracts/data.hyper')
    print(f'{output}: {rows} rows')
    for column in columns:
        print('  %s: %s' % column)


if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(*sys.argv[1:])
