import { describe, expect, it } from 'vitest';
import {
  CONTENT_SIGNAL,
  HOMEPAGE_LINK_HEADER,
  HOMEPAGE_MARKDOWN,
  appendVary,
  decorateHomepageResponse,
  markdownResponse,
  prefersMarkdown,
} from '../agentDiscovery';

describe('prefersMarkdown', () => {
  it.each([
    ['text/markdown', true],
    ['text/markdown, text/html;q=0.9', true],
    ['text/html;q=0.5, text/markdown', true],
    ['text/markdown;q=0.8, text/html;q=0.8', true],
    ['TEXT/MARKDOWN', true],
    ['text/markdown, */*;q=0.8', true],
    ['text/markdown, text/*;q=0.5', true],
    ['text/markdown;q=0.9, text/*;q=1, text/html;q=0.1', true],
  ])('returns true for %s', (accept, expected) => {
    expect(prefersMarkdown(accept)).toBe(expected);
  });

  it.each([
    [null],
    [''],
    ['*/*'],
    ['text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'],
    ['text/html, text/markdown;q=0.5'],
    ['text/markdown;q=0'],
    ['text/markdown;q=0.1, text/*;q=1'],
    ['text/markdown;q=0.1, */*;q=1'],
  ])('returns false for %s', (accept) => {
    expect(prefersMarkdown(accept)).toBe(false);
  });
});

describe('appendVary', () => {
  it('sets Vary when missing', () => {
    const headers = new Headers();
    appendVary(headers, 'Accept');
    expect(headers.get('Vary')).toBe('Accept');
  });

  it('keeps existing entries and does not duplicate', () => {
    const headers = new Headers({ Vary: 'Accept-Encoding' });
    appendVary(headers, 'Accept');
    appendVary(headers, 'accept');
    expect(headers.get('Vary')).toBe('Accept-Encoding, Accept');
  });

  it('leaves a wildcard Vary alone', () => {
    const headers = new Headers({ Vary: '*' });
    appendVary(headers, 'Accept');
    expect(headers.get('Vary')).toBe('*');
  });
});

describe('markdownResponse', () => {
  it('serves llms.txt as Markdown with the robots.txt content signal', async () => {
    const response = markdownResponse('GET');

    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    expect(response.headers.get('Vary')).toBe('Accept');
    expect(response.headers.get('Link')).toBe(HOMEPAGE_LINK_HEADER);
    expect(response.headers.get('Content-Signal')).toBe(CONTENT_SIGNAL);
    expect(CONTENT_SIGNAL).toContain('ai-train=no');
    expect(await response.text()).toBe(HOMEPAGE_MARKDOWN);
    expect(HOMEPAGE_MARKDOWN.startsWith('# ')).toBe(true);
  });

  it('sends no body for HEAD', async () => {
    const response = markdownResponse('HEAD');
    expect(response.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8');
    expect(await response.text()).toBe('');
  });
});

describe('decorateHomepageResponse', () => {
  it('adds Vary: Accept and the Link header to the HTML response', () => {
    const response = decorateHomepageResponse(
      new Response('<html></html>', {
        headers: { 'Content-Type': 'text/html', Vary: 'Accept-Encoding' },
      })
    );

    expect(response.headers.get('Vary')).toBe('Accept-Encoding, Accept');
    expect(response.headers.get('Link')).toContain('rel="describedby"');
    expect(response.headers.get('Link')).toContain('</sitemap-index.xml>');
  });
});
