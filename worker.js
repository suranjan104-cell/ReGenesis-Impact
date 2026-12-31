/* Cloudflare Worker for regenesisimpact.in.

   Files are served by the asset layer, which applies `_headers` and does not run
   this code. The Worker only sees what that layer cannot answer by itself:
   retired URLs, directory URLs, extensionless links and missing pages. */

/* The India guides were removed when the product repositioned to Europe. They
   had been indexed, so deleting them without a redirect would have traded a
   positioning problem for two dead results and the search equity attached to
   them. Each points at the nearest surviving guide on the same subject. */
const GONE = {
  '/guides/brsr-core-assurance-india.html': '/guides/sustainability-assurance-issa-5000.html',
  '/guides/blue-carbon-credits-india.html': '/guides/carbon-credits-buyers-guide.html',
  '/guides/brsr-core-assurance-india': '/guides/sustainability-assurance-issa-5000.html',
  '/guides/blue-carbon-credits-india': '/guides/carbon-credits-buyers-guide.html',
  // The short summary became the full briefing. LinkedIn posts still link here.
  '/research/financed-emissions.html': '/research/the-denominator-problem.html',
  '/research/financed-emissions': '/research/the-denominator-problem.html',
};

/* Responses the Worker builds itself get the same headers as `_headers`. */
function secure(res) {
  const headers = new Headers(res.headers);
  const set = (k, v) => { if (!headers.has(k)) headers.set(k, v); };
  set('X-Frame-Options', 'DENY');
  set('X-Content-Type-Options', 'nosniff');
  set('Referrer-Policy', 'strict-origin-when-cross-origin');
  set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

export default {
  async fetch(request, env) {
    const { pathname, origin, search } = new URL(request.url);
    const redirect = to => secure(Response.redirect(origin + to, 301));
    if (GONE[pathname]) return redirect(GONE[pathname]);

    // `html_handling: "none"` means the asset layer serves exact file names only.
    // That is deliberate: its default answered every `.html` URL in the sitemap
    // with a redirect to the extensionless form.
    if (pathname.endsWith('/')) {
      return secure(await env.ASSETS.fetch(new Request(origin + pathname + 'index.html' + search, request)));
    }
    if (!/\.[a-z0-9]+$/i.test(pathname)) {
      for (const [file, target] of [[pathname + '.html', pathname + '.html'], [pathname + '/index.html', pathname + '/']]) {
        const found = await env.ASSETS.fetch(new Request(origin + file, { method: 'HEAD' }));
        if (found.status === 200) return redirect(target + search);
      }
    }
    // A missing file comes back as 404.html with a 404 status.
    return secure(await env.ASSETS.fetch(request));
  },
};
