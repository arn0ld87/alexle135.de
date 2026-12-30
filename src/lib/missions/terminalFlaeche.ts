/**
 * Fläche, in die xterm in Staffel 2 gesetzt wird. Zwei Bedingungen, damit rechts nichts abreißt:
 * - Abstand über `inset` statt `padding`: FitAddon liest die Breite dieses Elements mitsamt Padding
 *   und rechnet sonst 16 px zu viel; Raster und Scrollleiste überlappen dann.
 * - Keine Ligaturen: xterm misst ein Zeichen als 32-fache Wiederholung. Geist Mono macht aus
 *   „---“, „...“ oder „~~“ schmale Ligaturen, xterm gleicht das mit Laufweite aus, und jedes
 *   dieser Zeichen schiebt den Rest der Zeile 4 bis 5 px nach rechts.
 * Staffel 1 setzt ihr Terminal noch mit `absolute inset-0 p-2`.
 */
export const TERMINAL_FLAECHE = 'absolute inset-2 [font-variant-ligatures:none]';
