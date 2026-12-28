// Dateimanager des Bildschirm-Images (ADR 0008). Der Vorschau-Thread von pcmanfm (libfm unter musl)
// stürzt in jedem Ordner ab, in dem Dateien liegen, und reißt das Fenster mit. Ohne Vorschau läuft er
// stabil. Im Savestate läuft er schon mit der alten Einstellung, deshalb startet er danach neu.

const EINSTELLUNG = '/home/azubi/.config/libfm/libfm.conf';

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
  HOME=/home/azubi DISPLAY=:0 XDG_RUNTIME_DIR=/tmp/xdg-1000 setsid su -s /bin/sh azubi -c 'cd; rm -f "$XDG_RUNTIME_DIR"/pcmanfm-socket*; exec pcmanfm --daemon-mode /home/azubi' </dev/null >/dev/null 2>&1 &
fi
`;
