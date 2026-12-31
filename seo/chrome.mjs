/* The header, footer and masthead every static page shares.
   Imported by the page builders; seo/build-chrome.mjs writes the same markup
   into the hand-written pages, between their chrome comments. */
import { markSvg } from '../brand/mark.mjs';
import { art } from '../brand/covers.mjs';
const MARK = markSvg({ size: 24, dot: 'var(--eu, currentColor)' });

export const HEAD = base => `<meta name="theme-color" content="#A9D5F7" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#10263B" media="(prefers-color-scheme: dark)">
<link rel="preload" href="${base}fonts/special-gothic-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${base}fonts/geist-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${base}fonts/geist.css">
<link rel="stylesheet" href="${base}styles/site.css">`;

export const header = (base, here = '') => {
  const at = (id, href, label) => `<a href="${href}"${here === id ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<header class="top"><div class="in">
  <a class="brand" href="${base || './'}">${MARK}<span>ReGenesis Impact</span></a>
  <nav aria-label="Main">${at('tools', `${base}#features`, 'Tools')}${at('guides', `${base}guides/`, 'Guides')}${at('research', `${base}research/`, 'Research')}</nav>
  <a class="btn" href="${base}app/">See what applies</a>
</div></header>`;
};

/* The sky block under the header. `body` holds the h1 and what follows it. */
export const mast = (body, key) => `<div class="mast"><div class="in${key ? ' has-art' : ''}">
  <div class="mast-say">${body}</div>${key ? `
  ${art(key)}` : ''}
</div></div>`;

export const footer = base => `<footer class="ft"><div class="in">
  <div class="ft-grid">
    <div class="ft-id"><div class="ft-name">ReGenesis Impact</div>
      <p>Free, browser-based climate disclosure tools for the European Union, Australia and Singapore.</p>
      <a href="mailto:info@regenesisimpact.in">info@regenesisimpact.in</a></div>
    <nav class="ft-col" aria-label="Tools"><h2>Tools</h2><a href="${base}app/">Workspace</a><a href="${base}#issb">Sustainability Reports</a><a href="${base}#ghg">GHG Inventory</a><a href="${base}#esrs">ESRS and CSRD</a><a href="${base}#climate">Climate Intelligence</a><a href="${base}#assurance">Assurance Studio</a></nav>
    <nav class="ft-col" aria-label="Read"><h2>Read</h2><a href="${base}guides/">Guides</a><a href="${base}research/">Research</a><a href="${base}#factors">Factor register</a><a href="${base}esrs/">The European stack</a></nav>
    <nav class="ft-col" aria-label="Company"><h2>Company</h2><a href="${base || './'}">Home</a><a href="${base}#trial">Book a session</a><a href="${base}privacy.html">Privacy</a><a href="${base}terms.html">Terms</a></nav>
  </div>
  <p class="ft-base">Educational guidance, not professional advice. Check it against the cited primary sources.</p>
</div></footer>`;
