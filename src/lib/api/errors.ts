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
   * Übernimmt aus Error-/Fehlerobjekten ausschließlich explizit freigegebene
   * Metadaten-Felder (`SAFE_PG_ERROR_FIELDS`, z. B. `code`, `constraint`) direkt
   * per `Object.hasOwn` statt `{ ...error }` zu spreaden. Beliebige
   * Own-Properties (`detail`, `hint`, `where`, `payload`, …) sowie rohe
   * Nicht-`Error`-Werte werden unterdrückt; `Error.message` und `Error.stack`
   * bleiben für die Ursachenanalyse erhalten.
   */
  omitErrorProperties?: boolean;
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

function extractSafeErrorFields(error: unknown): Record<string, unknown> {
  if (typeof error !== 'object' || error === null) return {};
  const record = error as Record<string, unknown>;
  const safe: Record<string, unknown> = {};
  for (const key of SAFE_PG_ERROR_FIELDS) {
    if (Object.hasOwn(error, key)) {
      const value = record[key];
      if (value !== undefined) {
        safe[key] = value;
      }
    }
  }
  return safe;
}

function recordUnexpectedError(
  error: unknown,
  context: ApiErrorContext,
  options: LogUnexpectedErrorOptions = {}
): { requestId: string; pgCode: unknown } {
  const requestId = createRequestId();
  const isError = error instanceof Error;
  const message = isError
    ? error.message
    : options.omitErrorProperties
      ? '[non-error thrown]'
      : String(error);
  const stack = isError ? error.stack : undefined;

  // Bei omitErrorProperties werden nur explizit freigegebene Metadaten-Felder
  // direkt per Object.hasOwn gelesen, ohne {...error} auszuführen.
  const extra: Record<string, unknown> = options.omitErrorProperties
    ? extractSafeErrorFields(error)
    : isError
      ? { ...error }
      : {};

  // ...extra zuerst spreaden, damit die expliziten Felder (level, requestId,
  // route, method, message, stack) NICHT von gleichnamigen Fehler-Properties
  // überschrieben werden.
  writeStructuredLog({
    ...extra,
    level: 'error',
    requestId,
    route: context.route,
    method: context.method,
    message,
    stack,
  });

  return { requestId, pgCode: extra.code };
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
  return recordUnexpectedError(error, context, options).requestId;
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
  const { requestId, pgCode } = recordUnexpectedError(error, context);
  if (pgCode === PG_UNIQUE_VIOLATION) {
    return jsonResponse(409, { error: CONFLICT_ERROR_MESSAGE, requestId });
  }

  return jsonResponse(500, { error: GENERIC_ERROR_MESSAGE, requestId });
}
