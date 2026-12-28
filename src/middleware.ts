import { defineMiddleware } from 'astro:middleware';
import { appendSetCookieHeaders, getAdminSession } from './lib/adminSession';
import {
  HOMEPAGE_PATH,
  decorateHomepageResponse,
  markdownResponse,
  prefersMarkdown,
} from './lib/agentDiscovery';
import { legacyRedirectTarget, withTrailingSlash } from './lib/legacyRedirects';
import { enforceLimit } from './lib/rateLimit';
import { getSecurityHeaders, isMissionRoute } from './lib/security-headers';

const ADMIN_API_PREFIX = '/api/admin/';
const ADMIN_PAGE_PREFIX = '/admin';

/**
 * Seiten, die der Server zur Laufzeit rendert, bekommen eine Adresse mit Schrägstrich. Vorab
 * gebaute Seiten liefert der Node-Adapter vor dieser Middleware aus; dort sorgt das Canonical
 * im Layout für die einheitliche Form. Admin, API, Healthcheck, die Missions-Apps (eigene CSP je
 * Pfad in Traefik) und unbekannte Adressen bleiben unberührt.
 */
function trailingSlashTarget(pathname: string, method: string, routePattern?: string) {
  if (method !== 'GET' && method !== 'HEAD') return undefined;
  if (!routePattern || routePattern === '/404') return undefined;
  if (/^\/(admin|api|healthz)(\/|$)/.test(pathname) || isMissionRoute(pathname)) return undefined;
  const target = withTrailingSlash(pathname);
  return target === pathname ? undefined : target;
}

function jsonError(status: number, message: string): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function withSecurityHeaders(response: Response, pathname: string): Response {
  const headers = getSecurityHeaders(pathname, 'runtime');
  for (const [name, value] of Object.entries(headers)) {
    response.headers.set(name, value);
  }
  return response;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const { pathname } = context.url;
  const method = context.request.method;
  const rawHost = context.isPrerendered
    ? context.url.host
    : (context.request.headers.get('x-forwarded-host') ??
      context.request.headers.get('host') ??
      context.url.host);
  const host = rawHost.split(':')[0];

  if (host === 'studio.alexle135.de') {
    const target = new URL(context.url.pathname, 'https://alex-schneider.dev');
    target.search = context.url.search;
    return withSecurityHeaders(context.redirect(target.toString(), 301), pathname);
  }

  const movedTo =
    legacyRedirectTarget(pathname) ??
    (context.isPrerendered
      ? undefined
      : trailingSlashTarget(pathname, method, context.routePattern));
  if (movedTo) {
    // Relatives Ziel: Hinter Traefik kennt die App ihren öffentlichen Host nicht, eine absolute
    // Adresse zeigte dort auf http://localhost:3000.
    const location = `${movedTo}${context.url.search}`;
    return withSecurityHeaders(context.redirect(location, 301), pathname);
  }

  const isAdminApi = pathname.startsWith(ADMIN_API_PREFIX);
  const isAdminPage =
    pathname.startsWith(ADMIN_PAGE_PREFIX) &&
    pathname !== '/admin/login' &&
    !pathname.startsWith('/api/auth');

  if (!isAdminApi && !isAdminPage) {
    if (pathname === HOMEPAGE_PATH && (method === 'GET' || method === 'HEAD')) {
      if (prefersMarkdown(context.request.headers.get('accept'))) {
        return withSecurityHeaders(markdownResponse(method), pathname);
      }
      return withSecurityHeaders(decorateHomepageResponse(await next()), pathname);
    }
    return withSecurityHeaders(await next(), pathname);
  }

  const adminResponseHeaders = new Headers();
  const adminSession = await getAdminSession(context.request.headers, adminResponseHeaders);
  if (!adminSession) {
    const response = isAdminApi
      ? jsonError(401, 'Nicht angemeldet.')
      : context.redirect('/admin/login');
    appendSetCookieHeaders(response.headers, adminResponseHeaders);
    return withSecurityHeaders(response, pathname);
  }

  context.locals.user = adminSession.user;

  if (isAdminApi) {
    // CSRF: double-submit cookie check for state-changing methods.
    if (method !== 'GET' && method !== 'HEAD') {
      const headerToken = context.request.headers.get('x-csrf-token');
      const cookieToken = context.cookies.get('csrf-token')?.value;
      if (!headerToken || !cookieToken || headerToken !== cookieToken) {
        const response = jsonError(403, 'CSRF-Token ungültig.');
        appendSetCookieHeaders(response.headers, adminResponseHeaders);
        return withSecurityHeaders(response, pathname);
      }
    }

    const limited = await enforceLimit(context.request, 'admin-api', context.clientAddress);
    if (limited) {
      appendSetCookieHeaders(limited.headers, adminResponseHeaders);
      return withSecurityHeaders(limited, pathname);
    }
  }

  const response = await next();
  appendSetCookieHeaders(response.headers, adminResponseHeaders);
  return withSecurityHeaders(response, pathname);
});
