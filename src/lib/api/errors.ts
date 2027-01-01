// Einheitliche Fehlerstruktur für API-Routen.
//
// Ziel: Der Client bekommt niemals interne Exception-Details (error.message,
// Stacktraces, DB-Fehlertexte) zu sehen. Unerwartete Fehler werden serverseitig
// mit einer Request-ID geloggt; diese Request-ID darf als Support-Referenz an
// den Client zurückgehen, aber keine weiteren Details.

import { createRequestId, writeStructuredLog } from './logger';

export const GENERIC_ERROR_MESSAGE = 'Interner Fehler. Bitte erneut versuchen.';
export const CONFLICT_ERROR_MESSAGE = 'Eintrag existiert bereits.';

// Postgres-Fehlercode für Unique-Constraint-Verletzungen.
const PG_UNIQUE_VIOLATION = '23505';

// Metadaten-Felder von pg-/Node-Fehlern, die keine Zeilenwerte enthalten.
const SAFE_PG_ERROR_FIELDS = [
  'code',
  'severity',
  'schema',
  'table',
  'column',
  'dataType',
  'constraint',
  'routine',
] as const;

export type ApiErrorContext = {
  route: string;
  method: string;
};

export type LogUnexpectedErrorOptions = {
  /**
   * Unterdrückt potenziell datentragende Fehler-Own-Properties (z. B. pg `detail`,
   * `hint`, `where` oder benutzerdefinierte Felder) und loggt nur sichere Metadaten.
   * Gedacht für Routen, die personenbezogene Eingaben verarbeiten (z. B. Kontakt).
   */
  omitErrorDetail?: boolean;
};

export function jsonResponse(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

/**
 * Bewusster Validierungsfehler (400) mit einer sicheren, für den Client
 * verständlichen Meldung. Für kontrollierte Fälle wie "id fehlt" oder
 * "ungültiger status" — niemals für unkontrollierte Exceptions.
 */
export function validationErrorResponse(message: string): Response {
  return jsonResponse(400, { error: message });
}

/**
 * Loggt einen unerwarteten Fehler strukturiert serverseitig und gibt die
 * korrelierende Request-ID zurück. Nutzbar von Routen, die ihr eigenes
 * Antwortformat behalten müssen (z. B. HTML-Redirect in /api/contact).
 */
export function logUnexpectedError(
  error: unknown,
  context: ApiErrorContext,
  options: LogUnexpectedErrorOptions = {}
): string {
  const requestId = createRequestId();
  const message = error instanceof Error ? error.message : String(error);
  const stack = error instanceof Error ? error.stack : undefined;
  // Own-Properties (pg: code, detail, hint, constraint, table, …) mitloggen;
  // message/stack sind bei Error nicht enumerable und kommen separat.
  const rawExtra: Record<string, unknown> = error instanceof Error ? { ...error } : {};
  const extra: Record<string, unknown> = options.omitErrorDetail
    ? Object.fromEntries(
        SAFE_PG_ERROR_FIELDS.flatMap((key) =>
          key in rawExtra && rawExtra[key] !== undefined ? [[key, rawExtra[key]]] : []
        )
      )
    : rawExtra;

  // ...extra (pg: code/detail/hint/constraint …) zuerst spreaden, damit die
  // expliziten Felder (level, requestId, route, method, message, stack) NICHT
  // von gleichnamigen Fehler-Own-Properties überschrieben werden.
  writeStructuredLog({
    ...extra,
    level: 'error',
    requestId,
    route: context.route,
    method: context.method,
    message,
    stack,
  });

  return requestId;
}

/**
 * Unerwarteter/unkontrollierter Fehler (z. B. eine DB-Exception). Loggt den
 * Originalfehler serverseitig zusammen mit einer Request-ID — inklusive
 * pg-spezifischer Eigenschaften wie code/detail/hint/constraint, die auf
 * Error-Instanzen als Own-Properties liegen und per Spread mitkommen — und
 * liefert dem Client nur eine generische Meldung plus Request-ID zurück.
 *
 * Unique-Constraint-Verletzungen (pg-Code 23505) werden als 409 Conflict mit
 * generischer Meldung beantwortet; welcher Constraint betroffen ist, bleibt
 * ausschließlich im Server-Log.
 */
export function handleUnexpectedError(error: unknown, context: ApiErrorContext): Response {
  const requestId = logUnexpectedError(error, context);
  const pgCode =
    error instanceof Error && Object.prototype.hasOwnProperty.call(error, 'code')
      ? (error as { code?: unknown }).code
      : undefined;
  if (pgCode === PG_UNIQUE_VIOLATION) {
    return jsonResponse(409, { error: CONFLICT_ERROR_MESSAGE, requestId });
  }

  return jsonResponse(500, { error: GENERIC_ERROR_MESSAGE, requestId });
}
