// Taskleiste des Bildschirm-Images (ADR 0008). tint2 sucht dort endlos nach zwei fehlenden Symbolen
// seiner Starter und nimmt dem Gast über die Hälfte der CPU, auch solange niemand den Bildschirm
// öffnet; vom Vorwärmen hängt außerdem ein mousepad im Beenden. Auf langsamen Geräten lief schon das
// Rahmen-Setup in sein Zeitlimit. Ohne die Starter ist die Leiste ruhig, und jeder Lauf ist mehr als
// doppelt so schnell. Fensterliste und Uhr bleiben, die Programme stehen im Menü (Rechtsklick).
// Entfällt, sobald das Image die Symbole mitbringt.

const LEISTE = '/etc/xdg/tint2/tint2rc';

/**
 * Bash als root, nur Builtins: nimmt die Starter aus der Konfiguration und beendet die alte Leiste
 * und den alten Editor. Auf SIGTERM hört die suchende Leiste nicht, daher -9. Beim zweiten Lauf und
 * ohne Bildschirm-Image passiert nichts.
 */
export const LEISTE_ANHALTEN = `leiste=
if [ -f ${LEISTE} ] && [[ $(<${LEISTE}) == *launcher_item_app* ]]; then
  ruhig=
  while IFS= read -r z; do
    case $z in
      launcher_item_app*) continue ;;
      panel_items*) z=\${z//L/} ;;
    esac
    ruhig+=$z$'\\n'
  done < ${LEISTE}
  printf %s "$ruhig" > ${LEISTE}
  for p in /proc/[0-9]*/comm; do
    read -r name < "$p" 2>/dev/null || continue
    pid=\${p#/proc/}
    pid=\${pid%/comm}
    case $name in
      tint2) if kill -9 "$pid" 2>/dev/null; then leiste=1; fi ;;
      mousepad) kill -9 "$pid" 2>/dev/null || true ;;
    esac
  done
fi
`;

/** Startet die beruhigte Leiste wieder, wenn vorher eine lief. */
export const LEISTE_STARTEN = `if [ -n "$leiste" ]; then
  DISPLAY=:0 setsid su -s /bin/sh azubi -c 'exec tint2' </dev/null >/dev/null 2>&1 &
fi
`;
