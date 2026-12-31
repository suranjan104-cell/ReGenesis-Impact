/* Writes the shared header, footer and head tags into the hand-written pages.
   Runs as part of seo/build-guides.mjs. A page marks where they go:
     <!-- head -->…<!-- /head -->   <!-- top:SECTION -->…<!-- /top -->
     <!-- art:KEY -->…<!-- /art -->   <!-- cover:NAME -->…<!-- /cover -->
     <!-- foot -->…<!-- /foot -->
   Everything between a pair is replaced; everything else is left alone. */
import { readFileSync, writeFileSync } from 'node:fs';
import { HEAD, header, footer } from './chrome.mjs';
import { art } from '../brand/covers.mjs';
import { thumb } from './briefing/covers.mjs';
const ROOT = new URL('..', import.meta.url).pathname;

const PAGES = { 'demo/how-it-works.html': '../', 'esrs/index.html': '../', 'research/index.html': '../',
  'research/emission-factor-register.html': '../', 'privacy.html': '', 'terms.html': '', '404.html': '/' };

for (const [file, base] of Object.entries(PAGES)) {
  let s = readFileSync(ROOT + file, 'utf8');
  const fill = (name, make) => {
    s = s.replace(new RegExp(`<!-- ${name}(?::([\\w-]*))? -->[\\s\\S]*?<!-- /${name} -->`, 'g'),
      (_, arg) => `<!-- ${name}${arg === undefined ? '' : ':' + arg} -->${make(arg)}<!-- /${name} -->`);
  };
  fill('head', () => '\n' + HEAD(base) + '\n');
  fill('top', arg => '\n' + header(base, arg) + '\n');
  fill('foot', () => '\n' + footer(base) + '\n');
  fill('art', arg => art(arg));
  fill('cover', thumb);
  for (const need of ['<!-- /head -->', '<!-- /top -->', '<!-- /foot -->'])
    if (!s.includes(need)) throw new Error(`${file} has lost its ${need} marker`);
  writeFileSync(ROOT + file, s);
}
// The home page has its own header and footer; only its research covers come from here.
{
  const s = readFileSync(ROOT + 'index.html', 'utf8');
  writeFileSync(ROOT + 'index.html', s.replace(/<!-- cover:([\w-]+) -->[\s\S]*?<!-- \/cover -->/g, (_, n) => `<!-- cover:${n} -->${thumb(n)}<!-- /cover -->`));
}
console.log(`✓ shared header and footer written to ${Object.keys(PAGES).length} pages`);
