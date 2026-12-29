// Dateimanager des Bildschirm-Images (ADR 0008). Der Vorschau-Thread von pcmanfm (libfm unter musl)
// stürzt in jedem Ordner ab, in dem Dateien liegen, und reißt das Fenster mit. Ohne Vorschau läuft er
// stabil. Im Savestate läuft er schon mit der alten Einstellung, deshalb startet er danach neu.

const EINSTELLUNG = '/home/azubi/.config/libfm/libfm.conf';
/** Liegt da, sobald das Rahmen-Setup ein neues Fenster angefordert hat. */
const FENSTER_ERWARTET = '/run/mission/dateimanager';

/** Bash als root, nur Builtins: schaltet die Vorschau ab und beendet den alten Dateimanager. */
export const DATEIMANAGER_ANHALTEN = `dateimanager=
if [ -f ${EINSTELLUNG} ] && [[ $(<${EINSTELLUNG}) == *show_thumbnail=1* ]]; then
  einstellung=$(<${EINSTELLUNG})
  printf '%s\\n' "\${einstellung/show_thumbnail=1/show_thumbnail=0}" > ${EINSTELLUNG}
  for p in /proc/[0-9]*/comm; do
    read -r name < "$p" 2>/dev/null || continue
    pid=\${p#/proc/}
    pid=\${pid%/comm}
    if [ "$name" = pcmanfm ] && kill -9 "$pid" 2>/dev/null; then dateimanager=1; fi
  done
fi
`;

/** Startet ihn wieder, wenn vorher einer lief, mit dem Ordner des Kontos im Fenster. */
export const DATEIMANAGER_STARTEN = `if [ -n "$dateimanager" ]; then
  : > ${FENSTER_ERWARTET}
  HOME=/home/azubi DISPLAY=:0 XDG_RUNTIME_DIR=/tmp/xdg-1000 setsid su -s /bin/sh azubi -c 'cd; rm -f "$XDG_RUNTIME_DIR"/pcmanfm-socket*; exec pcmanfm --daemon-mode /home/azubi' </dev/null >/dev/null 2>&1 &
fi
`;

/** So lange sucht der Gast höchstens nach dem Fenster (Sekunden). */
export const FENSTER_WARTEN_S = 45;
/** Zeitlimit des Laufs (ms): Luft für die letzte Suche, aber unter den 55 s des Agenten. */
export const FENSTER_TIMEOUT_MS = 53_000;

/**
 * Bash als root: endet mit 0, sobald der Dateimanager offen und fertig gezeichnet ist, und mit 1,
 * wenn das bis zur Obergrenze ausbleibt. Bis zum ersten Fenster vergehen Sekunden, und ein
 * Doppelklick davor geht verloren. Das Fenster heißt wie der gezeigte Ordner; sichtbar macht es erst
 * der Fenstermanager. Auf langsamen Geräten ist es dann noch leer: Fertig ist es, wenn das Programm
 * zweimal nacheinander keine Rechenzeit mehr verbraucht hat (Felder 14 und 15 in /proc/PID/stat).
 * Wurde kein Fenster angefordert, endet der Lauf sofort.
 */
export const DATEIMANAGER_ABWARTEN = `[ -e ${FENSTER_ERWARTET} ] || exit 0
DISPLAY=:0 su -s /bin/bash azubi -c 'stat= alt= ruhig=0
while ((SECONDS < ${FENSTER_WARTEN_S})); do
  if [ -n "$stat" ]; then
    read -ra f < "$stat" || exit 1
    jetzt=$((f[13] + f[14]))
    if [ "$jetzt" = "$alt" ]; then ruhig=$((ruhig + 1)); else ruhig=0; fi
    ((ruhig >= 2)) && exit 0
    alt=$jetzt
  elif [[ $(xwininfo -name azubi 2>/dev/null) == *"Map State: IsViewable"* ]]; then
    for p in /proc/[0-9]*/comm; do
      read -r name < "$p" && [ "$name" = pcmanfm ] && stat=\${p%comm}stat
    done 2>/dev/null
    continue
  fi
  sleep 0.5
done
exit 1'
`;
