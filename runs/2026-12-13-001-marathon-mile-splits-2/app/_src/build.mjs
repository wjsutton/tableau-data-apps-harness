// Inlines styles, the Tableau Extensions library and app.js into one index.html (learnings: one file loads faster).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.join(here, '..', '2012 US Olympic Marathon Trials mile by mile', 'Packages', 'com.tableau.mcp.2012-us-olympic.marathon-trials-mile-by-mile', 'content');
const rd = (p) => fs.readFileSync(p, 'utf8');
const safe = (s) => s.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');
const lib = rd(path.join(here, 'tableau.extensions.1.latest.min.js'));
let html = rd(path.join(here, 'template.html'));
html = html.replace('/*STYLES*/', () => rd(path.join(here, 'styles.css'))).replace('/*LIB*/', () => safe(lib)).replace('/*APP*/', () => safe(rd(path.join(here, 'app.js'))));
fs.writeFileSync(path.join(pkg, 'index.html'), html);
console.log('wrote', path.join(pkg, 'index.html'), html.length);
