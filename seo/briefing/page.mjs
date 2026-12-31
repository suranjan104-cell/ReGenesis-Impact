/* The web page every briefing shares. seo/build-briefing-pdf.mjs lays the
   same page out for A4, so there is one copy of the words. */
import { esc } from './kit.mjs';
import { HEAD, header, footer } from '../chrome.mjs';
export const SITE = 'https://regenesisimpact.in';
export const longDate = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function page({ slug, title, h1 = title, description, dek, art, artNote, body, published, reviewed, modified = reviewed, dateNote = '', meta = '', stats, citations, faq, draft, pdf, shareTitle }) {
  const ld = { '@context': 'https://schema.org', '@type': 'Report', name: title, headline: title, description, datePublished: published, dateModified: modified, inLanguage: 'en',
    publisher: { '@type': 'Organization', name: 'ReGenesis Impact', url: SITE + '/' }, url: `${SITE}/research/${slug}.html`, ...(citations ? { citation: citations } : {}) };
  const faqLd = faq && { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  let tables = 0;
  // A heading followed straight away by something full width takes the full width too.
  body = body.replace(/<h3( id="[^"]*")?>(?=(?:(?!<\/h3>).)*<\/h3>\s*<(?:figure|div class="(?:tbl|evidence|tiles)|dl))/g, '<h3 class="solo"$1>');
  const heads = [...body.matchAll(/<h2[^>]* id="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)].map(([, id, t]) => `<li><a href="#${id}">${t.replace(/<br\s*\/?>/g, ' ')}</a></li>`);
  const toc = `<nav class="toc" aria-label="Contents"><ol>${heads.join('')}</ol></nav>\n`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)} | ReGenesis Impact</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${SITE}/research/${slug}.html">
${draft ? '<meta name="robots" content="noindex">\n' : ''}<link rel="icon" type="image/svg+xml" href="../favicon.svg">
<link rel="icon" type="image/png" sizes="32x32" href="../favicon-32.png">
<meta property="og:type" content="article">
<meta property="og:title" content="${esc(shareTitle || title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${SITE}/research/${slug}.html">
<meta property="og:image" content="${SITE}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld)}</script>
${faqLd ? `<script type="application/ld+json">${JSON.stringify(faqLd)}</script>\n` : ''}<script>try{var t=localStorage.getItem('rg_ws_theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t;}catch(e){}</script>
${HEAD('../')}
<link rel="stylesheet" href="../styles/briefing.css">
</head>
<body>
${header('../', 'research')}
<main id="main">
<div class="mast"><div class="in has-cover">
  <div class="mast-say"><h1${title.length > 40 ? ' class="long"' : ''}>${h1}</h1>
    <p>${dek}</p>
    ${pdf ? `<div class="row"><a class="btn" href="${slug}.pdf" download>Download the PDF</a></div>
    ` : ''}<p class="meta">${dateNote ? dateNote + ' ' : ''}${longDate(reviewed)}. ${meta}</p></div>
  <div class="mast-art">${art}${artNote ? `<p class="meta">${artNote}</p>` : ''}</div>
</div></div>
<article class="bf">
${stats ? `<div class="tiles${stats.length === 6 ? ' six' : ''}">${stats.map(([v, l]) => `<div class="tile"><b>${v}</b><span>${l}</span></div>`).join('')}</div>\n` : ''}${toc}${body.replace(/<div class="tbl([^"]*)">/g, (_, c) => `<div class="tbl${c}" tabindex="0" role="region" aria-label="Data table ${++tables}">`)}
</article>
</main>
${footer('../')}
<script src="../scripts/briefing.js" defer></script>
</body>
</html>
`;
}
