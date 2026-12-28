// @vitest-environment node
// Episode 4 „Der falsche Anhang“ in der echten VM des Bildschirm-Images (v86 headless, Assets aus
// public/missions/linux/ und .../bildschirm/). Läuft nur mit MISSION_VM=1:
//   MISSION_VM=1 pnpm exec vitest run src/data/__tests__/staffel2Episode4.vm.test.ts
// Setup und Prüfungen laufen als root wie im Spiel; die Lösungswege laufen als `azubi`.
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { abfrageSkript, leseAbfrage } from '../../lib/missions/abfrage';
import { AgentClient } from '../../lib/missions/agentClient';
import { einsatzrahmenSetupSkript } from '../../lib/missions/einsatzrahmenSetup';
import {
  ANTWORT_TIMEOUT_MS,
  antwortSkript,
  buendelSkript,
  istGesperrt,
  leseBuendelAusgabe,
  offenePruefungen,
  pruefeVorwurf,
  startZustand,
  wendeAntwortAn,
  wendePruefungAn,
} from '../../lib/missions/ermittlung';
import type { ErmittlungsZustand } from '../../lib/missions/ermittlungTypes';
import { rahmenSetupSkript } from '../../lib/missions/staffel2Rahmen';
import { LOESUNG } from '../staffeln/staffel-2/episode-1';
import { episode4 } from '../staffeln/staffel-2/episode-4';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const assets = join(root, 'public/missions/linux');
const gui = join(assets, 'bildschirm');
const enabled = process.env.MISSION_VM === '1';

const CMDLINE =
  'rw root=host9p rootfstype=9p rootflags=trans=virtio,cache=loose modules=virtio_pci tsc=reliable init_on_free=on';

const FALL = '/home/azubi/faelle/04';
const ENTWURF = `${FALL}/entwurf.tsv`;
const VERLAUF = `${FALL}/aenderungen.tsv`;
const VORLAGE = `${FALL}/vorlage/export.conf`;
const SICHERUNG = `${FALL}/export.conf.sicherung`;
const KOPF = '~/belege/anhang-kopf.txt';
const AUDIT = '~/belege/anhang-audit.txt';

const schritte = episode4.spuren.flatMap((spur) =>
  spur.schritte.map((schritt) => ({ spurId: spur.id, schritt }))
);
const finde = (id: string) => schritte.find((s) => s.schritt.id === id)!;
/** Der Lösungsweg der dritten Tippstufe. */
const tipp = (id: string) => {
  const text = finde(id).schritt.tipps[2];
  expect(text.startsWith(LOESUNG)).toBe(true);
  return text.slice(LOESUNG.length);
};

describe.skipIf(!enabled)('Episode 4 „Der falsche Anhang“ in der echten VM', () => {
  let emulator: {
    destroy(): Promise<void> | void;
    serial_send_bytes(n: number, d: Uint8Array): void;
  };
  let client: AgentClient;

  const run = async (script: string, ms = 55_000) => client.run(`cd /home/azubi\n${script}`, ms);
  // Spielrechte: jeder Befehl läuft als azubi; stderr mit, Exitcode als letzte Zeile.
  const alsAzubi = async (befehl: string) => {
    const antwort = await run(
      `printf %s '${Buffer.from(befehl).toString('base64')}' | base64 -d > /tmp/probe.sh\n` +
        `chmod 644 /tmp/probe.sh\n` +
        `su azubi -s /bin/bash -c 'cd /home/azubi && bash /tmp/probe.sh </dev/null' 2>&1; echo "rc=$?"`
    );
    const zeilen = antwort.output.trimEnd().split('\n');
    const rc = Number(zeilen.pop()?.replace('rc=', ''));
    return { rc, text: zeilen.join('\n') };
  };
  const setupEpisode = async () => {
    const start = performance.now();
    const episode = await run(episode4.setup);
    expect(episode.exitCode, episode.output).toBe(0);
    return Math.round(performance.now() - start);
  };
  const setupAlles = async () => {
    const rahmen = await run(rahmenSetupSkript(undefined, true));
    expect(rahmen.exitCode, rahmen.output).toBe(0);
    const einsatz = await run(einsatzrahmenSetupSkript(episode4.einsatzrahmen.sudoBefehle));
    expect(einsatz.exitCode, einsatz.output).toBe(0);
    console.log(`E4-VM Setup: ${await setupEpisode()} ms`);
  };
  const ok = async (id: string) => (await run(finde(id).schritt.verify)).exitCode === 0;
  const diagnose = async (id: string) => (await run(finde(id).schritt.diagnose!)).output.trim();
  const passt = async (id: string, text: string) =>
    (await run(antwortSkript(finde(id).schritt.antwort!.pruefung, text), ANTWORT_TIMEOUT_MS))
      .exitCode === 0;

  let zustand: ErmittlungsZustand = startZustand();
  /** Ein vollständiger Prüflauf wie im Spiel: Bündel in der VM, Ergebnis in die Engine. */
  const pruefLauf = async () => {
    const antwort = await run(buendelSkript(offenePruefungen(episode4, zustand)));
    const neu = wendePruefungAn(episode4, zustand, leseBuendelAusgabe(antwort.output));
    zustand = neu.zustand;
    return neu.ereignisse.map((e) => e.type);
  };
  const antworte = async (id: string, text: string) => {
    const richtig = await passt(id, text);
    zustand = wendeAntwortAn(episode4, zustand, finde(id).spurId, id, richtig).zustand;
    return richtig;
  };

  beforeAll(async () => {
    if (!existsSync(join(gui, 'alpine-state.bin.zst'))) {
      throw new Error(`Bildschirm-Assets fehlen unter ${gui} (scripts/mission-image-gui/build.sh)`);
    }
    const { V86 } = await import('v86');
    const encoder = new TextEncoder();
    emulator = new V86({
      wasm_path: fileURLToPath(import.meta.resolve('v86/build/v86.wasm')),
      bios: { url: join(assets, 'seabios.bin') },
      vga_bios: { url: join(assets, 'vgabios.bin') },
      memory_size: 512 * 1024 * 1024,
      vga_memory_size: 8 * 1024 * 1024,
      autostart: true,
      uart1: true,
      bzimage_initrd_from_filesystem: true,
      cmdline: CMDLINE,
      filesystem: {
        baseurl: join(assets, 'alpine-rootfs-flat'),
        basefs: join(gui, 'alpine-fs.json'),
      },
      initial_state: { url: join(gui, 'alpine-state.bin.zst') },
    });
    client = new AgentClient((line) => emulator.serial_send_bytes(1, encoder.encode(line)));
    let buffer = '';
    (emulator as unknown as { add_listener(e: string, f: (b: number) => void): void }).add_listener(
      'serial1-output-byte',
      (byte) => {
        if (buffer.length === 0) {
          queueMicrotask(() => {
            client.feed(buffer);
            buffer = '';
          });
        }
        buffer += String.fromCharCode(byte);
      }
    );
    await client.waitReady({ intervalMs: 1_000, attempts: 300 });
    await setupAlles();
  }, 900_000);

  afterAll(async () => {
    await emulator?.destroy();
  });

  it('Setup: Quellen nur lesbar, Vorlage änderbar, Kennung vor dem Ablesen nur im Verlauf', async () => {
    const rechte = await run(
      `stat -c '%n %U:%G %a' ${FALL} ${FALL}/freigabe.png ${ENTWURF} ${VERLAUF} ${SICHERUNG} ${FALL}/vorlage ${VORLAGE}`
    );
    expect(rechte.output.trim().split('\n')).toEqual([
      `${FALL} root:root 755`,
      `${FALL}/freigabe.png root:root 644`,
      `${ENTWURF} root:root 644`,
      `${VERLAUF} root:root 644`,
      `${SICHERUNG} root:root 644`,
      `${FALL}/vorlage azubi:azubi 755`,
      `${VORLAGE} azubi:azubi 644`,
    ]);
    expect((await run(`file ${FALL}/freigabe.png`)).output).toContain('PNG image data, 680 x 520');
    const konten = await run(
      `for u in timo nadia margit; do id "$u"; grep "^$u:" /etc/passwd /etc/shadow | cut -d: -f2-; done`
    );
    expect(konten.output.trim().split('\n').slice(0, 3)).toEqual([
      'uid=1101(timo) gid=1101(timo) groups=1101(timo)',
      'timo:x:1101:1101:Timo Kessler:/home/timo:/sbin/nologin',
      'timo:!::0:99999:7:::',
    ]);
    expect((await alsAzubi('su timo -c id </dev/null')).rc).not.toBe(0);
    const treffer = await run(
      `grep -rIl RW-3074 /home /etc /root /var /usr/local /opt /srv /tmp 2>/dev/null; echo ende`
    );
    expect(treffer.output.trim().split('\n')).toEqual([VERLAUF, 'ende']);
    for (const versuch of [
      `echo x >> ${ENTWURF}`,
      `rm -f ${VERLAUF}`,
      `mv ${FALL}/freigabe.png /tmp/`,
      `touch ${FALL}/neu`,
    ]) {
      expect((await alsAzubi(versuch)).rc, versuch).not.toBe(0);
    }
    const werkzeuge = await alsAzubi(
      'for w in tint2 head grep sed nano cut awk feh mousepad pcmanfm bildschirm; do command -v $w >/dev/null || echo "fehlt $w"; done'
    );
    expect(werkzeuge.text).toBe('');
  }, 180_000);

  it('Bildschirm: Die Taskleiste läuft ohne Starter weiter und lässt dem Gast die CPU', async () => {
    const leiste = await run(
      'grep -E "panel_items|launcher_item_app" /etc/xdg/tint2/tint2rc; ps -o user,comm | grep -cE "^azubi +tint2"; ps -o comm | grep -c mousepad'
    );
    expect(leiste.output.trim().split('\n')).toEqual(['panel_items = TC', '1', '0']);
    const ticks = async () =>
      Number(
        (
          await run(
            'for p in /proc/[0-9]*/stat; do read -r z < $p || continue; case $z in *"(tint2)"*) set -- ${z##*) }; echo $((${12} + ${13}));; esac; done 2>/dev/null'
          )
        ).output
      );
    const vorher = await ticks();
    await new Promise((fertig) => setTimeout(fertig, 15_000));
    // 100 Ticks je Sekunde; mit Startern waren es in 15 s rund 900.
    expect((await ticks()) - vorher).toBeLessThan(200);
  }, 120_000);

  it('Bildschirm: Der Dateimanager übersteht Ordner mit Dateien', async () => {
    const fenster = async (name: string) => {
      for (let i = 0; i < 60; i += 1) {
        const baum = await alsAzubi('DISPLAY=:0 xwininfo -root -tree');
        if (baum.text.includes(`"${name}": ("pcmanfm"`)) return true;
        await new Promise((fertig) => setTimeout(fertig, 1_000));
      }
      return false;
    };
    expect(await fenster('azubi')).toBe(true);
    for (const [ordner, name] of [
      ['/home/azubi/faelle', 'faelle'],
      [FALL, '04'],
      [`${FALL}/vorlage`, 'vorlage'],
    ]) {
      await alsAzubi(
        `export DISPLAY=:0 XDG_RUNTIME_DIR=/tmp/xdg-1000; pcmanfm ${ordner} </dev/null >/dev/null 2>&1 &`
      );
      expect(await fenster(name), ordner).toBe(true);
      // Der Absturz kam erst nach dem Einlesen des Ordners.
      await new Promise((fertig) => setTimeout(fertig, 10_000));
      expect(await fenster(name), ordner).toBe(true);
    }
    expect((await run('dmesg | grep -c segfault')).output.trim()).toBe('0');
  }, 300_000);

  it('Ausgangszustand: nichts ist gelöst, keine Diagnose meldet sich', async () => {
    const ausgabe = leseBuendelAusgabe(
      (await run(buendelSkript(offenePruefungen(episode4, startZustand())))).output
    );
    expect(ausgabe.vollstaendig).toBe(true);
    expect(Object.values(ausgabe.ergebnisse).every((x) => x === false)).toBe(true);
    for (const id of ['anhang-kopf', 'anhang-audit', 'vorlage-spalten']) {
      expect(await ok(id), id).toBe(false);
      expect(await diagnose(id), id).toBe('');
    }
  }, 120_000);

  it('Antworten: sinnvolle Schreibweisen gelten, falsche nicht', async () => {
    const faelle: [string, string[], string[]][] = [
      [
        'freigabe-id',
        ['RW-3074', 'rw-3074', ' 3074 ', 'RW 3074', 'RW3074'],
        ['', 'RW-3068', 'RW-3081', 'RW-30745', 'RW-', '*'],
      ],
      [
        'zusatzfelder',
        [
          'kunden_ref,kontakt',
          'kontakt, kunden_ref',
          'Kunden_Ref und Kontakt',
          'kunden_ref kontakt',
        ],
        [
          '',
          'kunden_ref',
          'kontakt,kontakt',
          'kunden_ref,kontakt,zeit_utc',
          'sensor_id,kontakt',
          '*',
        ],
      ],
      ['vorlage-konto', ['timo', ' Timo ', 'Timo Kessler'], ['', 'margit', 'nadia', '*']],
    ];
    for (const [id, richtig, falsch] of faelle) {
      for (const text of richtig) expect(await passt(id, text), `${id}: "${text}"`).toBe(true);
      for (const text of falsch) expect(await passt(id, text), `${id}: "${text}"`).toBe(false);
    }
  }, 300_000);

  it('Belege: verschiedene Wege gelten', async () => {
    const wege: [string, string][] = [
      ['anhang-kopf', tipp('anhang-kopf')],
      ['anhang-kopf', `head -1 ${ENTWURF} > ${KOPF}`],
      ['anhang-kopf', `sed -n 1p ${ENTWURF} > ${KOPF}`],
      ['anhang-kopf', `grep -n sensor_id ${ENTWURF} > ${KOPF}`],
      ['anhang-kopf', `IFS= read -r z < ${ENTWURF}; printf %s "$z" > ${KOPF}`],
      ['anhang-audit', tipp('anhang-audit')],
      ['anhang-audit', `grep '^RW-3074' ${VERLAUF} > ${AUDIT}`],
      ['anhang-audit', `awk '$1 == "RW-3074"' ${VERLAUF} > ${AUDIT}`],
      ['anhang-audit', `grep -e kennung -e 3074 ${VERLAUF} > ${AUDIT}`],
    ];
    for (const [id, befehl] of wege) {
      await run(`rm -f /home/azubi/belege/${id}.txt`);
      expect((await alsAzubi(befehl)).rc, befehl).toBe(0);
      expect(await ok(id), befehl).toBe(true);
      expect(await diagnose(id), befehl).toBe('');
    }
  }, 300_000);

  it('Belege: halbe, falsche und fremde Inhalte zählen nicht, die Diagnose sagt warum', async () => {
    const faelle: [string, string, string][] = [
      ['anhang-kopf', `cp ${ENTWURF} ${KOPF}`, 'auch Datenzeilen'],
      ['anhang-kopf', `tail -n 1 ${ENTWURF} > ${KOPF}`, 'fehlt die Kopfzeile'],
      ['anhang-kopf', `head -n 1 ${ENTWURF} | tr '\\t' ' ' > ${KOPF}`, 'Tabulatoren'],
      ['anhang-kopf', `rm -f ${KOPF}; ln -s ${ENTWURF} ${KOPF}`, ''],
      ['anhang-audit', `cp ${VERLAUF} ${AUDIT}`, 'zu anderen Kennungen'],
      ['anhang-audit', `grep timo ${VERLAUF} > ${AUDIT}`, 'Eine davon fehlt'],
      ['anhang-audit', `grep RW-3068 ${VERLAUF} > ${AUDIT}`, 'fehlen die Zeilen'],
    ];
    for (const [id, befehl, meldung] of faelle) {
      await run(`rm -f /home/azubi/belege/${id}.txt`);
      expect((await alsAzubi(befehl)).rc, befehl).toBe(0);
      expect(await ok(id), befehl).toBe(false);
      const text = await diagnose(id);
      if (meldung) expect(text, befehl).toContain(meldung);
      else expect(text, befehl).toBe('');
    }
    await run('rm -f /home/azubi/belege/anhang-*.txt');
  }, 300_000);

  it('Reparatur: jeder Weg zu den drei Spalten gilt, halbe Reparaturen nicht', async () => {
    const zurueck = `cp ${SICHERUNG} ${VORLAGE}`;
    const setze = (wert: string) => `sed -i 's/^spalten=.*/spalten=${wert}/' ${VORLAGE}`;
    for (const befehl of [
      tipp('vorlage-spalten'),
      setze('zeit_utc, sensor_id, temperatur_c'),
      `sed -i -e 's/^spalten/#&/' ${VORLAGE}; echo 'spalten=sensor_id,temperatur_c,zeit_utc' >> ${VORLAGE}`,
      `t=$(sed 's/,kunden_ref,kontakt//' ${VORLAGE}); printf %s "$t" > ${VORLAGE}`,
      `rm ${VORLAGE}; sed 's/,kunden.*//' ${SICHERUNG} > ${VORLAGE}`,
    ]) {
      await alsAzubi(zurueck);
      expect((await alsAzubi(befehl)).rc, befehl).toBe(0);
      expect(await ok('vorlage-spalten'), befehl).toBe(true);
      expect(await diagnose('vorlage-spalten'), befehl).toBe('');
    }
    const halb: [string, string][] = [
      [setze('sensor_id,temperatur_c,zeit_utc,kontakt'), 'nicht freigegeben'],
      [setze('sensor_id,temperatur_c'), 'fehlt eine freigegebene Spalte'],
      [setze(''), 'fehlt eine freigegebene Spalte'],
      [`echo 'spalten=sensor_id,temperatur_c,zeit_utc' >> ${VORLAGE}`, 'mehrere Zeilen'],
      [`echo 'spalten=sensor_id,temperatur_c,zeit_utc' > ${VORLAGE}`, 'fehlen Einstellungen'],
      [`rm ${VORLAGE}`, 'fehlen Einstellungen'],
    ];
    for (const [befehl, meldung] of halb) {
      await alsAzubi(zurueck);
      expect((await alsAzubi(befehl)).rc, befehl).toBe(0);
      expect(await ok('vorlage-spalten'), befehl).toBe(false);
      expect(await diagnose('vorlage-spalten'), befehl).toContain(meldung);
    }
  }, 400_000);

  it('spielt den Fall durch: zu wenig Belege, falsche Person, offene Reparatur, Abschluss', async () => {
    await setupAlles();
    zustand = startZustand();
    expect(await antworte('freigabe-id', 'RW-3068')).toBe(false);
    expect(await antworte('freigabe-id', 'RW-3074')).toBe(true);
    await alsAzubi(tipp('anhang-kopf'));
    await pruefLauf();
    expect(zustand.erledigt).toEqual({ freigabe: 2 });
    expect(zustand.belegeErkannt).toEqual(['anhang-kopf']);

    const vorwurf = (verdaechtigeId: string) => {
      const neu = pruefeVorwurf(episode4, zustand, {
        verdaechtigeId,
        belegIds: zustand.belegeErkannt,
      });
      zustand = neu.zustand;
      return neu.ergebnis;
    };
    expect(vorwurf('timo')).toBe('zu-wenig-belege');
    expect(istGesperrt(zustand)).toBe(true);

    expect(await antworte('zusatzfelder', 'kunden_ref,kontakt')).toBe(true);
    await alsAzubi(tipp('anhang-audit'));
    expect(await pruefLauf()).toContain('sperre-aufgehoben');
    expect(vorwurf('margit')).toBe('falsche-person');
    expect(vorwurf('timo')).toBe('richtig-offen');

    expect(await antworte('vorlage-konto', 'timo')).toBe(true);
    await alsAzubi(tipp('vorlage-spalten'));
    expect(await pruefLauf()).toContain('fall-geloest');
    expect(zustand.geloest).toBe(true);
    expect(zustand.einsatzrahmenVerletzt).toBe(false);
  }, 300_000);

  it('Setup: ein zweiter Lauf stellt den Anfang wieder her und lässt fremde Dateien stehen', async () => {
    await alsAzubi('echo bleibt > ~/belege/eigene-notiz.txt');
    await setupEpisode();
    expect((await run('ls -A /home/azubi/belege')).output.trim()).toBe('eigene-notiz.txt');
    expect((await run(`cmp ${VORLAGE} ${SICHERUNG}`)).exitCode).toBe(0);
    for (const id of ['anhang-kopf', 'anhang-audit', 'vorlage-spalten']) {
      expect(await ok(id), id).toBe(false);
    }
  }, 180_000);

  it('Raumansicht liefert Werte aus dem Gast', async () => {
    const raum = episode4.ansichten.find((a) => a.art === 'raum')!;
    const gelesen = leseAbfrage((await client.run(abfrageSkript(raum.abfrage), 20_000)).output);
    expect(gelesen.vollstaendig).toBe(true);
    expect(gelesen.werte.host).toEqual(['rw-srv01']);
    expect(gelesen.werte.konten).toContain('timo (UID 1101), Timo Kessler');
    expect(gelesen.werte.laufzeit).toHaveLength(1);
  }, 60_000);
});
