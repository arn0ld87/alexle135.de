// @vitest-environment node
// Episode 5 „Der letzte Export“ in der echten VM (v86 headless, Assets aus public/missions/linux/).
// Läuft nur mit MISSION_VM=1:
//   MISSION_VM=1 pnpm exec vitest run src/data/__tests__/staffel2Episode5.vm.test.ts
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
import { episode5 } from '../staffeln/staffel-2/episode-5';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const assets = join(root, 'public/missions/linux');
const enabled = process.env.MISSION_VM === '1';

const CMDLINE =
  'rw root=host9p rootfstype=9p rootflags=trans=virtio,cache=loose modules=virtio_pci tsc=reliable init_on_free=on';

const FALL = '/home/azubi/faelle/05';
const AUSGANG = `${FALL}/ausgang`;
const EXPORT = `${AUSGANG}/export-07.tsv`;
const STATUS = `${AUSGANG}/info.txt`;
const EMPFANG = `${AUSGANG}/empfang.txt`;
const VORSCHAU = `${FALL}/vorschau`;
const VORSCHAU_TSV = `${VORSCHAU}/export-messwerte.tsv`;
const Q = '/home/azubi/quarantaene';
const B_STATUS = '~/belege/export-status.txt';
const B_SHA = '~/belege/export-sha256.txt';
const MIT_DIAGNOSE = ['export-status', 'export-sha256', 'export-quarantaene'];

const schritte = episode5.spuren.flatMap((spur) =>
  spur.schritte.map((schritt) => ({ spurId: spur.id, schritt }))
);
const finde = (id: string) => schritte.find((s) => s.schritt.id === id)!;
/** Der Lösungsweg der dritten Tippstufe. */
const tipp = (id: string) => {
  const text = finde(id).schritt.tipps[2];
  expect(text.startsWith(LOESUNG)).toBe(true);
  return text.slice(LOESUNG.length);
};

describe.skipIf(!enabled)('Episode 5 „Der letzte Export“ in der echten VM', () => {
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
    const episode = await run(episode5.setup);
    expect(episode.exitCode, episode.output).toBe(0);
    return Math.round(performance.now() - start);
  };
  const setupAlles = async () => {
    const rahmen = await run(rahmenSetupSkript());
    expect(rahmen.exitCode, rahmen.output).toBe(0);
    const einsatz = await run(einsatzrahmenSetupSkript(episode5.einsatzrahmen.sudoBefehle));
    expect(einsatz.exitCode, einsatz.output).toBe(0);
    console.log(`E5-VM Setup: ${await setupEpisode()} ms`);
  };
  const ok = async (id: string) => (await run(finde(id).schritt.verify)).exitCode === 0;
  const diagnose = async (id: string) => (await run(finde(id).schritt.diagnose!)).output.trim();
  const passt = async (id: string, text: string) =>
    (await run(antwortSkript(finde(id).schritt.antwort!.pruefung, text), ANTWORT_TIMEOUT_MS))
      .exitCode === 0;

  let zustand: ErmittlungsZustand = startZustand();
  /** Ein vollständiger Prüflauf wie im Spiel: Bündel in der VM, Ergebnis in die Engine. */
  const pruefLauf = async () => {
    const antwort = await run(buendelSkript(offenePruefungen(episode5, zustand)));
    const neu = wendePruefungAn(episode5, zustand, leseBuendelAusgabe(antwort.output));
    zustand = neu.zustand;
    return neu.ereignisse.map((e) => e.type);
  };
  const antworte = async (id: string, text: string) => {
    const richtig = await passt(id, text);
    zustand = wendeAntwortAn(episode5, zustand, finde(id).spurId, id, richtig).zustand;
    return richtig;
  };

  beforeAll(async () => {
    if (!existsSync(join(assets, 'alpine-state.bin.zst'))) {
      throw new Error(`VM-Assets fehlen unter ${assets} (scripts/mission-image/build.sh)`);
    }
    const { V86 } = await import('v86');
    const encoder = new TextEncoder();
    emulator = new V86({
      wasm_path: fileURLToPath(import.meta.resolve('v86/build/v86.wasm')),
      bios: { url: join(assets, 'seabios.bin') },
      vga_bios: { url: join(assets, 'vgabios.bin') },
      memory_size: 128 * 1024 * 1024,
      vga_memory_size: 2 * 1024 * 1024,
      autostart: true,
      uart1: true,
      bzimage_initrd_from_filesystem: true,
      cmdline: CMDLINE,
      filesystem: {
        baseurl: join(assets, 'alpine-rootfs-flat'),
        basefs: join(assets, 'alpine-fs.json'),
      },
      initial_state: { url: join(assets, 'alpine-state.bin.zst') },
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

  /** Stellt Export und leere Quarantäne wieder her, ohne das ganze Setup zu wiederholen. */
  const zurueck = async () => {
    const zeile = episode5.setup.split('\n').find((z) => z.endsWith(` > '${EXPORT}'`))!;
    const lauf = await run(
      `rm -f ${Q}/* ${AUSGANG}/*.tsv ${AUSGANG}/*.alt /home/azubi/export*\n${zeile}\nchown azubi:azubi ${EXPORT}`
    );
    expect(lauf.exitCode, lauf.output).toBe(0);
  };

  it('Setup: Rechte stimmen, nur der Export lässt sich aus dem Ausgang nehmen', async () => {
    const rechte = await run(
      `stat -c '%n %U:%G %a' ${VORSCHAU} ${AUSGANG} ${EXPORT} ${STATUS} ${EMPFANG} ${Q}`
    );
    expect(rechte.output.trim().split('\n')).toEqual([
      `${VORSCHAU} root:root 755`,
      `${AUSGANG} root:azubi 1775`,
      `${EXPORT} azubi:azubi 644`,
      `${STATUS} root:root 644`,
      `${EMPFANG} root:root 644`,
      `${Q} azubi:azubi 755`,
    ]);
    for (const versuch of [
      `echo x >> ${STATUS}`,
      `rm -f ${STATUS}`,
      `mv ${EMPFANG} ${Q}/`,
      `mv ${VORSCHAU_TSV} ${Q}/`,
    ]) {
      expect((await alsAzubi(versuch)).rc, versuch).not.toBe(0);
    }
    expect((await alsAzubi(`ls ${AUSGANG}`)).text).toBe('empfang.txt\nexport-07.tsv\ninfo.txt');
    expect((await run(`ls -A ${Q}`)).output.trim()).toBe('');
    const zeiten = await run(`TZ=UTC stat -c %y ${EXPORT} ${STATUS} ${EMPFANG} | cut -c1-16`);
    expect(zeiten.output.trim().split('\n')).toEqual(Array(3).fill('2026-04-18 00:20'));
    const werkzeuge = await alsAzubi(
      'for w in ls cat cp mv sha256sum cut; do command -v $w >/dev/null || echo "fehlt $w"; done'
    );
    expect(werkzeuge.text).toBe('');
  }, 180_000);

  it('Ausgangszustand: nichts ist gelöst, keine Diagnose meldet sich', async () => {
    const ausgabe = leseBuendelAusgabe(
      (await run(buendelSkript(offenePruefungen(episode5, startZustand())))).output
    );
    expect(ausgabe.vollstaendig).toBe(true);
    expect(Object.values(ausgabe.ergebnisse).every((x) => x === false)).toBe(true);
    for (const id of MIT_DIAGNOSE) {
      expect(await ok(id), id).toBe(false);
      expect(await diagnose(id), id).toBe('');
    }
  }, 120_000);

  it('Antworten: sinnvolle Schreibweisen gelten, falsche nicht', async () => {
    const faelle: [string, string[], string[]][] = [
      [
        'export-paket',
        ['EXPORT-07', 'export-07', ' Export 07 ', 'EXPORT07'],
        ['', 'EXPORT-07-PREVIEW', 'EXPORT', 'EXPORT-08', 'RW-3074', '*'],
      ],
      ['uebergabe-status', ['offen', ' Offen '], ['', 'bereitgestellt', 'ja', 'empfangen', '*']],
    ];
    for (const [id, richtig, falsch] of faelle) {
      for (const text of richtig) expect(await passt(id, text), `${id}: "${text}"`).toBe(true);
      for (const text of falsch) expect(await passt(id, text), `${id}: "${text}"`).toBe(false);
    }
  }, 300_000);

  it('Belege: verschiedene Wege gelten', async () => {
    const wege: [string, string][] = [
      ['export-status', tipp('export-status')],
      ['export-status', `cat ${STATUS} > ${B_STATUS}`],
      ['export-status', `grep -n = ${STATUS} > ${B_STATUS}`],
      ['export-status', `cat ${STATUS} ${EMPFANG} > ${B_STATUS}`],
      ['export-status', `cp ${STATUS} ~/belege/ && mv ~/belege/info.txt ${B_STATUS}`],
      ['export-sha256', tipp('export-sha256')],
      ['export-sha256', `sha256sum ${EXPORT} | cut -d' ' -f1 > ${B_SHA}`],
      ['export-sha256', `cd ${AUSGANG} && sha256sum *.tsv > ${B_SHA}`],
      ['export-sha256', `sha256sum < ${EXPORT} | tee ${B_SHA}`],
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
      ['export-status', `cp ${VORSCHAU}/info.txt ${B_STATUS}`, 'Status der Vorschau'],
      ['export-status', `cat ${FALL}/*/info.txt > ${B_STATUS}`, 'Status der Vorschau'],
      ['export-status', `grep konto ${STATUS} > ${B_STATUS}`, 'unvollständig'],
      ['export-status', `cp ${EMPFANG} ${B_STATUS}`, 'fehlt der Status'],
      ['export-status', `rm -f ${B_STATUS}; ln -s ${STATUS} ${B_STATUS}`, ''],
      ['export-sha256', `sha256sum ${VORSCHAU_TSV} > ${B_SHA}`, 'Prüfsumme der Vorschau'],
      ['export-sha256', `sha256sum ${STATUS} > ${B_SHA}`, 'gehört nicht zur Exportdatei'],
      ['export-sha256', `md5sum ${EXPORT} > ${B_SHA}`, 'keine SHA-256-Prüfsumme'],
      ['export-sha256', `cat ${EXPORT} > ${B_SHA}`, 'keine SHA-256-Prüfsumme'],
    ];
    for (const [id, befehl, meldung] of faelle) {
      await run(`rm -f /home/azubi/belege/${id}.txt`);
      expect((await alsAzubi(befehl)).rc, befehl).toBe(0);
      expect(await ok(id), befehl).toBe(false);
      const text = await diagnose(id);
      if (meldung) expect(text, befehl).toContain(meldung);
      else expect(text, befehl).toBe('');
    }
    await run('rm -f /home/azubi/belege/export-*.txt');
  }, 300_000);

  it('Quarantäne: jeder Weg gilt, der den Export unverändert aus dem Ausgang bringt', async () => {
    for (const befehl of [
      tipp('export-quarantaene'),
      `cd ${AUSGANG} && mv export-07.tsv ~/quarantaene`,
      `mv ${EXPORT} ${Q}/verdacht.tsv`,
      `mv ${EXPORT} ~/ && mv ~/export-07.tsv ${Q}/`,
      `cp ${EXPORT} ${Q}/ && rm ${EXPORT}`,
      // Wer erst kopiert, verschiebt danach über die Kopie, ohne Rückfrage.
      `cp ${EXPORT} ${Q}/ && mv ${EXPORT} ${Q}/`,
      // Status und Empfang bleiben dabei liegen: Das Sticky-Bit schützt sie.
      `mv ${AUSGANG}/* ${Q}/ 2>/dev/null || true`,
    ]) {
      await zurueck();
      expect((await alsAzubi(befehl)).rc, befehl).toBe(0);
      expect(await ok('export-quarantaene'), befehl).toBe(true);
      expect(await diagnose('export-quarantaene'), befehl).toBe('');
      expect((await alsAzubi(`ls ${AUSGANG}`)).text, befehl).toBe('empfang.txt\ninfo.txt');
    }
    // Der Fingerabdruck lässt sich auch noch in der Quarantäne nehmen.
    expect((await alsAzubi(`sha256sum ${Q}/export-07.tsv > ${B_SHA}`)).rc).toBe(0);
    expect(await ok('export-sha256')).toBe(true);
  }, 300_000);

  it('Quarantäne: Kopie, Beifang, Änderung und Verlust zählen nicht, die Diagnose sagt warum', async () => {
    const faelle: [string, string][] = [
      [`cp ${EXPORT} ${Q}/`, 'nur eine Kopie'],
      [`cp ${EXPORT} ${Q}/ && mv ${EXPORT} ${EXPORT}.alt`, 'nur eine Kopie'],
      [`mv ${EXPORT} ${Q}/ && cp ${VORSCHAU_TSV} ${Q}/`, 'noch eine andere Datei'],
      [`mv ${EXPORT} ${Q}/ && cp ${STATUS} ${Q}/`, 'noch eine andere Datei'],
      [`mv ${EXPORT} ~/`, 'liegt aber nicht unverändert'],
      [`rm -f ${EXPORT}`, 'liegt aber nicht unverändert'],
      [`mv ${EXPORT} ${Q}/ && echo x >> ${Q}/export-07.tsv`, 'liegt aber nicht unverändert'],
      [`echo x >> ${EXPORT}`, 'nicht mehr im Originalzustand'],
    ];
    for (const [befehl, meldung] of faelle) {
      await zurueck();
      expect((await alsAzubi(befehl)).rc, befehl).toBe(0);
      expect(await ok('export-quarantaene'), befehl).toBe(false);
      expect(await diagnose('export-quarantaene'), befehl).toContain(meldung);
    }
    await zurueck();
  }, 400_000);

  it('spielt den Fall durch: zu wenig Belege, falsche Person, offene Quarantäne, Abschluss', async () => {
    await run('rm -f /home/azubi/belege/export-*.txt');
    zustand = startZustand();
    expect(await antworte('export-paket', 'EXPORT-07-PREVIEW')).toBe(false);
    expect(await antworte('export-paket', 'EXPORT-07')).toBe(true);
    await alsAzubi(tipp('export-status'));
    await pruefLauf();
    expect(zustand.erledigt).toEqual({ ausgang: 2 });
    expect(zustand.belegeErkannt).toEqual(['export-status']);

    const vorwurf = (verdaechtigeId: string) => {
      const neu = pruefeVorwurf(episode5, zustand, {
        verdaechtigeId,
        belegIds: zustand.belegeErkannt,
      });
      zustand = neu.zustand;
      return neu.ergebnis;
    };
    expect(vorwurf('timo')).toBe('zu-wenig-belege');
    expect(istGesperrt(zustand)).toBe(true);

    await alsAzubi(tipp('export-sha256'));
    expect(await pruefLauf()).toContain('sperre-aufgehoben');
    expect(vorwurf('margit')).toBe('falsche-person');
    expect(vorwurf('timo')).toBe('richtig-offen');

    expect(await antworte('uebergabe-status', 'offen')).toBe(true);
    await alsAzubi(tipp('export-quarantaene'));
    expect(await pruefLauf()).toContain('fall-geloest');
    expect(zustand.geloest).toBe(true);
    expect(zustand.einsatzrahmenVerletzt).toBe(false);
  }, 300_000);

  it('Setup: ein zweiter Lauf stellt den Anfang wieder her und lässt fremde Dateien stehen', async () => {
    await alsAzubi('echo bleibt > ~/belege/eigene-notiz.txt');
    await setupEpisode();
    expect((await run('ls -A /home/azubi/belege')).output.trim()).toBe('eigene-notiz.txt');
    expect((await run(`ls -A ${Q}; ls ${EXPORT}`)).output.trim()).toBe(EXPORT);
    for (const id of MIT_DIAGNOSE) expect(await ok(id), id).toBe(false);
  }, 180_000);

  it('Raumansicht liefert Werte aus dem Gast', async () => {
    const raum = episode5.ansichten.find((a) => a.art === 'raum')!;
    const gelesen = leseAbfrage((await client.run(abfrageSkript(raum.abfrage), 20_000)).output);
    expect(gelesen.vollstaendig).toBe(true);
    expect(gelesen.werte.host).toEqual(['rw-srv01']);
    expect(gelesen.werte.konten).toContain('timo (UID 1101), Timo Kessler');
    expect(gelesen.werte.laufzeit).toHaveLength(1);
  }, 60_000);
});
