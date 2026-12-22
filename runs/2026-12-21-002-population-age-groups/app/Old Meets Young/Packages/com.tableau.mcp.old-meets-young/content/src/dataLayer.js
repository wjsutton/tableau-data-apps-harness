// getData("<name>") gives a promise of the rows of that query in queries.json, checked against its "expect".
// The harness owns this file, and the app fails its Data Gate if it is edited: change queries.json instead.
// index.html loads it after the Tableau library and src/queries.js. It starts Tableau itself.
(() => {
  'use strict';
  const quoted = (names) => names.map((n) => `"${n}"`).join(', ') || 'none';

  // Each of these is asked for once, then shared.
  let source;
  let amounts;
  const answers = new Map();

  /** By exact name: the id Tableau gives an app is not the LUID, and the first data source may be the wrong one. */
  async function findSource(name) {
    const { extensions } = window.tableau;
    await extensions.initializeAsync();
    const { workbook, worksheetContent } = extensions;
    const found = workbook?.getAllDataSourcesAsync ? await workbook.getAllDataSourcesAsync() : await worksheetContent.worksheet.getDataSourcesAsync();
    const match = found.find((ds) => ds.name === name);
    if (!match) throw new Error(`it needs the data source "${name}", but Tableau found ${quoted(found.map((ds) => ds.name))}`);
    return match;
  }

  async function readAmounts(ds) {
    const { data } = await ds.readMetadataAsync();
    return data.filter((f) => f.fieldRole === 'MEASURE').map((f) => f.fieldCaption);
  }

  function ask(ds, { fields, filters, options = {}, expect = {} }) {
    const query = { fields, ...(filters && { filters }) };
    // Tableau doesn't say when it cuts a result short, so ask for one row too many and see if it comes.
    const limit = expect.maxRows !== undefined && options.rowLimit === undefined ? { rowLimit: expect.maxRows + 1 } : {};
    const sent = { ...options, ...limit };
    const key = JSON.stringify([query, sent]);
    if (!answers.has(key)) answers.set(key, ds.queryAsync(query, sent).then(({ data }) => data));
    return answers.get(key);
  }

  async function load(name) {
    if (!window.DATA_APP_QUERIES) throw new Error('src/queries.js did not load before src/dataLayer.js');
    const { datasource, queries } = window.DATA_APP_QUERIES;
    const query = queries.find((q) => q.name === name);
    if (!query) throw new Error(`it is not in queries.json, which has ${quoted(queries.map((q) => q.name))}`);
    const raw = query.expect?.allowDisaggregate;
    if (query.options?.disaggregate && !raw) throw new Error('disaggregate gives one row per record, so it needs a reason in expect.allowDisaggregate');

    const ds = await (source ??= findSource(datasource.name));
    const dimensions = datasource.dimensions ?? [];
    const plain = raw ? [] : query.fields.filter((f) => !f.function && !f.calculation && !dimensions.includes(f.fieldCaption)).map((f) => f.fieldCaption);
    const [rows, measures] = await Promise.all([ask(ds, query), plain.length ? (amounts ??= readAmounts(ds)) : []]);
    const bare = plain.filter((caption) => measures.includes(caption));
    if (bare.length) throw new Error(`${quoted(bare)} has no function, so it would split the rows instead of adding up. Give it one, or list it in datasource.dimensions`);
    check(rows, query);
    return rows;
  }

  // The same rules as the harness's dry run (tools/lib/dry-run.ts), on today's data.
  function check(rows, { fields, options = {}, expect = {} }) {
    const { uniqueKey = [], minRows = 1, maxRows = Infinity } = expect;
    if (!rows.length && minRows === 0) return;
    if (!rows.length) throw new Error('no rows came back');
    const missing = uniqueKey.filter((column) => !(column in rows[0]));
    if (missing.length) throw new Error(`the result has no column ${quoted(missing)}, which expect.uniqueKey names`);
    if (rows.length > maxRows) throw new Error(`more than ${maxRows} rows came back, the most it expects`);
    if (rows.length < minRows) throw new Error(`${rows.length} rows came back, but it expects at least ${minRows}`);
    // A sorted query that expects exactly rowLimit rows is a top N, not a result cut short.
    const topN = options.rowLimit === maxRows && fields.some((f) => f.sortPriority !== undefined);
    if (rows.length === options.rowLimit && !topN) throw new Error(`${rows.length} rows came back, which is its rowLimit, so some may be missing`);
    const distinct = new Set(rows.map((row) => JSON.stringify(uniqueKey.map((column) => row[column])))).size;
    if (uniqueKey.length && distinct < rows.length) throw new Error(`${rows.length} rows came back, but with only ${distinct} different ${quoted(uniqueKey)}, so some repeat`);
  }

  /** Tells the reader on the page, and the harness's tools through data-app-state and the console. Never put rows in a message. */
  function showError(message) {
    document.documentElement.dataset.appState = 'error';
    console.error(message);
    let box = document.getElementById('data-layer-error');
    if (!box) {
      box = document.createElement('div');
      box.id = 'data-layer-error';
      box.setAttribute('role', 'alert');
      box.style.cssText = 'position:fixed;inset:0 0 auto;z-index:2147483647;padding:12px 16px;background:#fff;color:#8b0000;border-bottom:3px solid;font:16px/1.5 sans-serif';
      box.textContent = "This app can't show its data.";
      document.body.prepend(box);
    }
    if (!box.textContent.includes(message)) box.append(document.createElement('br'), message);
  }

  window.getData = async (name) => {
    try {
      return (await load(name)).map((row) => ({ ...row })); // copies, so one caller can't change another's rows
    } catch (err) {
      const message = `Query "${name}": ${String(err?.message ?? err).replace(/\.$/, '')}.`;
      showError(message);
      throw new Error(message);
    }
  };
})();
