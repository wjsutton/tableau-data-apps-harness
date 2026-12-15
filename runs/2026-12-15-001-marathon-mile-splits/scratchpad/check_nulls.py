from tableauhyperapi import HyperProcess, Telemetry, Connection, TableName

hyper_path = r"data/source/Data/TableauTemp/TEMP_02hvu501vkqc7j1bigzna1dynsd1.hyper"

cols = ["Place", "Number", "Gender", "First Name", "Last Name", "Mile", "Time", "Split Time"]
with HyperProcess(telemetry=Telemetry.DO_NOT_SEND_USAGE_DATA_TO_TABLEAU) as hyper:
    with Connection(endpoint=hyper.endpoint, database=hyper_path) as conn:
        t = TableName('Extract', 'Extract')
        for c in cols:
            q = 'SELECT COUNT(*) FROM ' + str(t) + ' WHERE "' + c + '" IS NULL'
            n = conn.execute_scalar_query(q)
            print(c, 'nulls:', n)
