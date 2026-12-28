// Rahmen-Setup für Staffel 2 (KONZEPT §2, SPIKE M4/M5): läuft einmal nach dem Boot als root über
// den Agenten, vor dem Setup der Episode. Rein: erzeugt nur Text.
import { DATEIMANAGER_ANHALTEN, DATEIMANAGER_STARTEN } from './bildschirmDateimanager';
import { LEISTE_ANHALTEN, LEISTE_STARTEN } from './bildschirmLeiste';
import { activeMarkerScript } from './missionBridge';

export const STAFFEL2_HOSTNAME = 'rw-srv01';

const HOSTNAME_MUSTER = /^[a-z][a-z0-9-]{0,30}$/;

/**
 * Bash-Skript: Hostname, Belegordner, Missionsmarker, syslogd, dann frische Login-Shell. Mit
 * `bildschirm` stellt es zuerst die Taskleiste ruhig, die sonst alles Weitere ausbremst,
 * und schaltet die Dateivorschau ab, an der der Dateimanager abstürzt.
 */
export function rahmenSetupSkript(
  hostname: string = STAFFEL2_HOSTNAME,
  bildschirm = false
): string {
  if (!HOSTNAME_MUSTER.test(hostname)) throw new Error(`Ungültiger Hostname: ${hostname}`);
  return `set -e
${bildschirm ? LEISTE_ANHALTEN + DATEIMANAGER_ANHALTEN : ''}hostname ${hostname}
printf '%s\\n' ${hostname} > /etc/hostname
sed -i 's/alex-schneider/${hostname}/g' /etc/hosts
install -d -o azubi -g azubi -m 755 /home/azubi/belege
mkdir -p /run/mission
${activeMarkerScript(true)}
pgrep -x syslogd >/dev/null || syslogd -O /var/log/messages
# BusyBox-pgrep prüft die Kommandozeile: -x bash träfe die Login-Shell "-bash" nicht.
for p in $(pgrep -u azubi bash); do kill -HUP "$p"; done
${bildschirm ? LEISTE_STARTEN + DATEIMANAGER_STARTEN : ''}exit 0
`;
}
