import llmsTxt from '../../public/llms.txt?raw';

/**
 * Agent discovery for the homepage: RFC 8288 Link headers and Markdown content
 * negotiation (`Accept: text/markdown`).
 *
 * Only the homepage is covered on purpose: blog and project pages are
 * prerendered and served as static files, so the runtime middleware never sees
 * those requests. The homepage's Markdown form is `public/llms.txt`, which
 * describes the site and links every core page.
 */

export const HOMEPAGE_PATH = '/';

/** Advertises the machine-readable descriptions of the site. */
export const HOMEPAGE_LINK_HEADER = [
  '</llms.txt>; rel="describedby"; type="text/markdown"',
  '</sitemap-index.xml>; rel="sitemap"; type="application/xml"',
].join(', ');

/**
 * Same policy as `public/robots.txt`: search and AI answers yes, training no.
 * Sent explicitly so the Markdown response never falls back to a default that
 * allows training.
 */
export const CONTENT_SIGNAL = 'search=yes, ai-input=yes, ai-train=no';

export const HOMEPAGE_MARKDOWN = llmsTxt;

function mediaQuality(accept: string, mediaType: string): number {
  let best = 0;
  for (const part of accept.split(',')) {
    const [rawType, ...params] = part.trim().toLowerCase().split(';');
    if (rawType.trim() !== mediaType) continue;
    let q = 1;
    for (const param of params) {
      const [key, value] = param.trim().split('=');
      if (key === 'q') {
        const parsed = Number.parseFloat(value ?? '');
        q = Number.isFinite(parsed) ? parsed : 0;
      }
    }
    best = Math.max(best, q);
  }
  return best;
}

/**
 * True when the client explicitly asks for Markdown and does not prefer HTML.
 * Browsers send `text/html` (and only a wildcard for anything else), so they
 * keep getting HTML.
 */
export function prefersMarkdown(accept: string | null): boolean {
  if (!accept) return false;
  const markdown = mediaQuality(accept, 'text/markdown');
  return markdown > 0 && markdown >= mediaQuality(accept, 'text/html');
}

/** Adds `value` to the response's `Vary` header without dropping existing entries. */
export function appendVary(headers: Headers, value: string): void {
  const current = headers.get('Vary');
  if (!current) {
    headers.set('Vary', value);
    return;
  }
  const entries = current.split(',').map((entry) => entry.trim().toLowerCase());
  if (entries.includes('*') || entries.includes(value.toLowerCase())) return;
  headers.set('Vary', `${current}, ${value}`);
}

export function markdownResponse(method: string): Response {
  return new Response(method === 'HEAD' ? null : HOMEPAGE_MARKDOWN, {
    status: 200,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Content-Signal': CONTENT_SIGNAL,
      Link: HOMEPAGE_LINK_HEADER,
      Vary: 'Accept',
    },
  });
}

/** Marks the HTML homepage as negotiated and links its machine-readable forms. */
export function decorateHomepageResponse(response: Response): Response {
  appendVary(response.headers, 'Accept');
  if (!response.headers.has('Link')) {
    response.headers.set('Link', HOMEPAGE_LINK_HEADER);
  }
  return response;
}
