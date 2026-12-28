// @vitest-environment node
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { platzhalter } from '../../../data/staffeln/staffel-2/platzhalter';
import {
  DATEIMANAGER_ABWARTEN,
  FENSTER_TIMEOUT_MS,
  FENSTER_WARTEN_S,
} from '../bildschirmDateimanager';
import { pruefeDaten } from '../ermittlung';
import { activeMarkerScript } from '../missionBridge';
import { STAFFEL2_HOSTNAME, rahmenSetupSkript } from '../staffel2Rahmen';

describe('rahmenSetupSkript', () => {
  it('wirft bei ungültigen Hostnamen', () => {
    for (const hostname of ['Rw', '-x', '', 'a'.repeat(32)]) {
      expect(() => rahmenSetupSkript(hostname)).toThrow();
    }
  });

  it('setzt die fünf Bestandteile in der richtigen Reihenfolge', () => {
    const skript = rahmenSetupSkript();
    const stellen = [
      skript.indexOf(`hostname ${STAFFEL2_HOSTNAME}`),
      skript.indexOf('/etc/hostname'),
      skript.indexOf('/etc/hosts'),
      skript.indexOf('install -d -o azubi'),
      skript.indexOf('mkdir -p /run/mission'),
      skript.indexOf(activeMarkerScript(true)),
      skript.indexOf('syslogd -O /var/log/messages'),
      skript.indexOf('kill -HUP'),
    ];
    expect(stellen.every((stelle) => stelle >= 0)).toBe(true);
    expect(stellen).toEqual([...stellen].sort((a, b) => a - b));
  });

  it('enthält genau den aktiven Missionsmarker', () => {
    expect(rahmenSetupSkript()).toContain(activeMarkerScript(true));
  });

  it('HUPT die Login-Shell ohne -x, weil BusyBox die Kommandozeile prüft', () => {
    const skript = rahmenSetupSkript();
    expect(skript).toContain('for p in $(pgrep -u azubi bash); do kill -HUP "$p"; done');
    expect(skript).not.toContain('pgrep -u azubi -x bash');
  });

  it('endet mit exit 0 und besteht die Bash-Syntaxprüfung', () => {
    const skript = rahmenSetupSkript();
    expect(skript.trimEnd().endsWith('exit 0')).toBe(true);
    expect(() => execFileSync('bash', ['-n', '-c', skript])).not.toThrow();
  });

  it('schaltet die Dateivorschau nur mit Bildschirm ab und startet den Dateimanager danach neu', () => {
    expect(rahmenSetupSkript()).not.toContain('pcmanfm');
    const skript = rahmenSetupSkript(undefined, true);
    const aus = skript.indexOf('show_thumbnail=0');
    expect(aus).toBeGreaterThan(-1);
    expect(skript.indexOf('exec pcmanfm --daemon-mode')).toBeGreaterThan(aus);
    expect(() => execFileSync('bash', ['-n', '-c', skript])).not.toThrow();
  });

  // Der Lauf mit Attrappen: su führt den Befehl aus, xwininfo zeigt das Fenster ab dem n-ten Aufruf.
  // Danach liest jede Runde die Rechenzeit; `sleep` schreibt vorher den nächsten Wert der Liste.
  const warteLauf = (abAufruf: number, zeiten: number[], grenze = 45) => {
    const ordner = mkdtempSync(join(tmpdir(), 'dateimanager-'));
    try {
      const marke = join(ordner, 'erwartet');
      writeFileSync(marke, '');
      const programm = (name: string, inhalt: string) =>
        writeFileSync(join(ordner, name), `#!/bin/bash\n${inhalt}\n`, { mode: 0o755 });
      programm('su', 'while [ "$1" != -c ]; do shift; done; exec bash -c "$2"');
      programm(
        'xwininfo',
        `echo x >> ${ordner}/n; [ "$(wc -l < ${ordner}/n)" -ge ${abAufruf} ] && echo '  Map State: IsViewable' || echo '  Map State: IsUnMapped'`
      );
      const skript = DATEIMANAGER_ABWARTEN.replaceAll('/run/mission/dateimanager', marke)
        .replace('/proc/[0-9]*', `${ordner}/proc/[0-9]*`)
        .replace(`SECONDS < ${FENSTER_WARTEN_S}`, `SECONDS < ${grenze}`);
      mkdirSync(join(ordner, 'proc/7'), { recursive: true });
      writeFileSync(join(ordner, 'proc/7/comm'), 'pcmanfm\n');
      const stat = join(ordner, 'proc/7/stat');
      const zeile = (zeit: number) => `7 (pcmanfm) S ${'0 '.repeat(10)}${zeit} 1 0`;
      writeFileSync(stat, `${zeile(0)}\n`);
      writeFileSync(join(ordner, 'zeiten'), zeiten.map((z) => `${zeile(z)}\n`).join(''));
      programm(
        'sleep',
        `[ -e ${ordner}/m ] || { echo 1 > ${ordner}/m; }; i=$(<${ordner}/m); z=$(sed -n "$i"p ${ordner}/zeiten); [ -z "$z" ] || echo "$z" > ${stat}; echo $((i + 1)) > ${ordner}/m; exec /bin/sleep 0.05`
      );
      const env = { ...process.env, PATH: `${ordner}:${process.env.PATH}` };
      const { status } = spawnSync('bash', ['-c', skript], { env });
      const pausen = existsSync(join(ordner, 'm')) ? readFileSync(join(ordner, 'm'), 'utf8') : '1';
      return { status, pausen: Number(pausen) - 1 };
    } finally {
      rmSync(ordner, { recursive: true, force: true });
    }
  };

  it('wartet, bis der Dateimanager sichtbar und fertig gezeichnet ist', () => {
    // Sichtbar ab dem ersten Blick und schon ruhig: drei Messungen, also zwei Pausen.
    expect(warteLauf(1, [])).toEqual({ status: 0, pausen: 2 });
    expect(warteLauf(3, [])).toEqual({ status: 0, pausen: 4 });
    // Zeichnet er noch, zählt die Ruhe erst danach; eine kurze Pause dazwischen genügt nicht.
    expect(warteLauf(1, [5, 5, 9, 12])).toEqual({ status: 0, pausen: 6 });
  });

  it('gibt an der Obergrenze auf, mit oder ohne Fenster', () => {
    expect(warteLauf(999, [], 1).status).toBe(1);
    const immerFleissig = Array.from({ length: 200 }, (_, i) => i + 1);
    expect(warteLauf(1, immerFleissig, 1).status).toBe(1);
    expect(FENSTER_WARTEN_S * 1000).toBeLessThan(FENSTER_TIMEOUT_MS);
    expect(FENSTER_TIMEOUT_MS).toBeLessThan(55_000);
  });

  it('wartet nicht, wenn kein Fenster angefordert wurde', () => {
    expect(rahmenSetupSkript(undefined, true)).toContain(': > /run/mission/dateimanager');
    const ohne = DATEIMANAGER_ABWARTEN.replaceAll('/run/mission/dateimanager', '/nicht/da');
    expect(spawnSync('bash', ['-c', ohne], { timeout: 2_000 }).status).toBe(0);
  });

  it('beruhigt die Taskleiste nur mit Bildschirm, vor allem anderen und mit Neustart am Ende', () => {
    expect(rahmenSetupSkript()).not.toContain('tint2');
    const skript = rahmenSetupSkript(undefined, true);
    const stellen = [
      skript.indexOf('/etc/xdg/tint2/tint2rc'),
      skript.indexOf('kill -9 "$pid"'),
      skript.indexOf(`hostname ${STAFFEL2_HOSTNAME}`),
      skript.indexOf('kill -HUP'),
      skript.indexOf("-c 'exec tint2'"),
    ];
    expect(stellen.every((stelle) => stelle >= 0)).toBe(true);
    expect(stellen).toEqual([...stellen].sort((a, b) => a - b));
    expect(skript.trimEnd().endsWith('exit 0')).toBe(true);
    expect(() => execFileSync('bash', ['-n', '-c', skript])).not.toThrow();
  });

  it('bricht bei fehlgeschlagener Rahmen-Einrichtung ab', () => {
    const skript = rahmenSetupSkript();
    const ersterBefehl = `hostname ${STAFFEL2_HOSTNAME}`;
    expect(skript).toContain(ersterBefehl);
    // Der gezielte Ersatz beendet auch ohne errexit vor jedem System-Schreibzugriff.
    const probe = skript.replace(ersterBefehl, 'false\nexit 0');
    expect(spawnSync('bash', ['-c', probe]).status).toBe(1);
  });
});

describe('platzhalter', () => {
  it('ist eine gültige Ermittlung', () => {
    expect(pruefeDaten(platzhalter)).toEqual([]);
  });

  it('lässt alle Skripte die Bash-Syntaxprüfung bestehen', () => {
    const skripte = [
      platzhalter.setup,
      ...platzhalter.spuren.flatMap((spur) => spur.schritte.map((schritt) => schritt.verify)),
      ...platzhalter.vorwurf.belege.map((beleg) => beleg.verify),
      platzhalter.einsatzrahmen.verstoss,
      ...platzhalter.ansichten.map((ansicht) => ansicht.abfrage),
    ];
    for (const skript of skripte) {
      expect(() => execFileSync('bash', ['-n', '-c', skript])).not.toThrow();
    }
  });
});
