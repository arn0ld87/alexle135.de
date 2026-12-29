// @vitest-environment node
// Episode 6 „Zwei Uhren“ in der echten VM (v86 headless, Assets aus public/missions/linux/).
// Läuft nur mit MISSION_VM=1:
//   MISSION_VM=1 pnpm exec vitest run src/data/__tests__/staffel2Episode6.vm.test.ts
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
import { episode6 } from '../staffeln/staffel-2/episode-6';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const assets = join(root, 'public/missions/linux');
const enabled = process.env.MISSION_VM === '1';

const CMDLINE =
  'rw root=host9p rootfstype=9p rootflags=trans=virtio,cache=loose modules=virtio_pci tsc=reliable init_on_free=on';

const FALL = '/home/azubi/faelle/06';
const SERVER = `${FALL}/server.tsv`;
const KONSOLE = `${FALL}/konsole.tsv`;
const B_ORIG = '~/belege/zeit-originale.txt';
const B_FOLGE = '~/belege/zeitfolge.txt';
const MIT_DIAGNOSE = ['zeit-originale', 'zeitfolge'];
const FOLGE = [
  '2026-04-17T22:41:06Z ABMELDUNG margit',
  '2026-04-17T23:42:55Z ANMELDUNG timo',
  '2026-04-18T00:20:00Z EXPORT-07 timo',
  '2026-04-18T00:48:19Z ABMELDUNG timo',
  '2026-04-18T02:16:48Z ANMELDUNG margit',
];
/** Schreibt die Zeilen als Zeitfolge, wie nano sie speichern würde. */
const folge = (...zeilen: string[]) => `cat > ${B_FOLGE} <<'E'\n${zeilen.join('\n')}\nE`;
/** FOLGE mit einer geänderten Zeile. */
const mit = (nr: number, zeile: string) => folge(...FOLGE.map((z, i) => (i === nr ? zeile : z)));

const schritte = episode6.spuren.flatMap((spur) =>
  spur.schritte.map((schritt) => ({ spurId: spur.id, schritt }))
);
const finde = (id: string) => schritte.find((s) => s.schritt.id === id)!;
/** Der Lösungsweg der dritten Tippstufe. */
const tipp = (id: string) => {
  const text = finde(id).schritt.tipps[2];
  expect(text.startsWith(LOESUNG)).toBe(true);
  return text.slice(LOESUNG.length);
};

describe.skipIf(!enabled)('Episode 6 „Zwei Uhren“ in der echten VM', () => {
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
    const episode = await run(episode6.setup);
    expect(episode.exitCode, episode.output).toBe(0);
    return Math.round(performance.now() - start);
  };
  const setupAlles = async () => {
    const rahmen = await run(rahmenSetupSkript());
    expect(rahmen.exitCode, rahmen.output).toBe(0);
    const einsatz = await run(einsatzrahmenSetupSkript(episode6.einsatzrahmen.sudoBefehle));
    expect(einsatz.exitCode, einsatz.output).toBe(0);
    console.log(`E6-VM Setup: ${await setupEpisode()} ms`);
  };
  const ok = async (id: string) => (await run(finde(id).schritt.verify)).exitCode === 0;
  const diagnose = async (id: string) => (await run(finde(id).schritt.diagnose!)).output.trim();
  const passt = async (id: string, text: string) =>
    (await run(antwortSkript(finde(id).schritt.antwort!.pruefung, text), ANTWORT_TIMEOUT_MS))
      .exitCode === 0;

  let zustand: ErmittlungsZustand = startZustand();
  /** Ein vollständiger Prüflauf wie im Spiel: Bündel in der VM, Ergebnis in die Engine. */
  const pruefLauf = async () => {
    const antwort = await run(buendelSkript(offenePruefungen(episode6, zustand)));
    const neu = wendePruefungAn(episode6, zustand, leseBuendelAusgabe(antwort.output));
    zustand = neu.zustand;
    return neu.ereignisse.map((e) => e.type);
  };
  const antworte = async (id: string, text: string) => {
    const richtig = await passt(id, text);
    zustand = wendeAntwortAn(episode6, zustand, finde(id).spurId, id, richtig).zustand;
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

  it('Setup: azubi liest die Quellen, ändert sie aber nicht; die Werkzeuge sind da', async () => {
    const rechte = await run(`stat -c '%U:%G %a' ${FALL} ${FALL}/*`);
    expect(rechte.output.trim().split('\n')).toEqual([
      'root:root 755',
      ...Array(4).fill('root:root 644'),
    ]);
    expect((await alsAzubi(`echo x >> ${SERVER}`)).rc).not.toBe(0);
    expect((await alsAzubi(`rm -f ${KONSOLE}`)).rc).not.toBe(0);
    expect((await alsAzubi(`ls ${FALL}`)).text).toBe(
      'aussage.txt\nkonsole.tsv\nserver.tsv\nuhren.txt'
    );
    const werkzeuge = await alsAzubi(
      'for w in ls cat grep nano sort sed cut awk; do command -v $w >/dev/null || echo "fehlt $w"; done'
    );
    expect(werkzeuge.text).toBe('');
  }, 180_000);

  it('Ausgangszustand: nichts ist gelöst, keine Diagnose meldet sich', async () => {
    const ausgabe = leseBuendelAusgabe(
      (await run(buendelSkript(offenePruefungen(episode6, startZustand())))).output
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
        'ortszeit',
        ['02:20', '2:20', '02:20:00', ' 2:20 Uhr ', '02.20'],
        ['', '00:20', '22:20', '14:20', '02', '02:2', '20', '*'],
      ],
      ['angemeldet', ['timo', ' Timo ', 'Timo Kessler'], ['', 'margit', 'nadia', 'azubi', '*']],
    ];
    for (const [id, richtig, falsch] of faelle) {
      for (const text of richtig) expect(await passt(id, text), `${id}: "${text}"`).toBe(true);
      for (const text of falsch) expect(await passt(id, text), `${id}: "${text}"`).toBe(false);
    }
  }, 300_000);

  it('Belege: verschiedene Wege gelten', async () => {
    const wege: [string, string][] = [
      ['zeit-originale', tipp('zeit-originale')],
      ['zeit-originale', `cat ${SERVER} ${KONSOLE} > ${B_ORIG}`],
      ['zeit-originale', `cat ${KONSOLE} > ${B_ORIG}; grep EXPORT ${SERVER} >> ${B_ORIG}`],
      ['zeit-originale', `grep -hE 'EXPORT-07|MELDUNG' ${FALL}/*.tsv | sort > ${B_ORIG}`],
      [
        'zeit-originale',
        `grep -n EXPORT-07 ${SERVER} | tee ${B_ORIG}; tail -n +2 ${KONSOLE} | tee -a ${B_ORIG}`,
      ],
      ['zeitfolge', tipp('zeitfolge')],
      ['zeitfolge', folge(...FOLGE.map((z) => z.replaceAll(' ', '\t')))],
      ['zeitfolge', folge('zeit kennung konto', '', ...FOLGE.map((z) => `${z}   `), '')],
      [
        'zeitfolge',
        folge(
          ...FOLGE.map((z) => `${z.toLowerCase().replace('t', 'T').replace('z ', 'Z ')} konsole`)
        ),
      ],
      // Ohne Zeilenende am Schluss, wie manche Editoren speichern.
      [
        'zeitfolge',
        `printf '%s' "$(printf '%s\\n' ${FOLGE.map((z) => `'${z}'`).join(' ')})" > ${B_FOLGE}`,
      ],
      // Mehr richtige Ereignisse als verlangt stören nicht.
      [
        'zeitfolge',
        folge(
          '2026-04-17T21:08:15Z ANMELDUNG margit',
          ...FOLGE,
          '2026-04-18T02:21:37Z RW-1051 nadia'
        ),
      ],
      // Alles mit sed umrechnen und sortieren, vom Original aus.
      [
        'zeitfolge',
        `cat ${SERVER} ${KONSOLE} | sed -E 's/04-18T00(.*)\\+02:00/04-17T22\\1Z/;s/04-18T01(.*)\\+02:00/04-17T23\\1Z/;s/T23:08:15\\+02:00/T21:08:15Z/;s/T02(.*)\\+02:00/T00\\1Z/;s/T03(.*)\\+02:00/T01\\1Z/;s/T04(.*)\\+02:00/T02\\1Z/' | grep -v ^zeit | sort > ${B_FOLGE}`,
      ],
    ];
    for (const [id, befehl] of wege) {
      await run(`rm -f /home/azubi/belege/${id}.txt`);
      expect((await alsAzubi(befehl)).rc, befehl).toBe(0);
      expect(await ok(id), befehl).toBe(true);
      expect(await diagnose(id), befehl).toBe('');
    }
  }, 300_000);

  it('Belege: halbe und falsche Inhalte zählen nicht, die Diagnose sagt warum', async () => {
    const faelle: [string, string, string][] = [
      ['zeit-originale', `grep EXPORT-07 ${SERVER} > ${B_ORIG}`, 'fehlen die Zeilen der Konsole'],
      ['zeit-originale', `cat ${KONSOLE} > ${B_ORIG}`, 'fehlt die Zeile zum Paket'],
      ['zeit-originale', `cp ${FALL}/uhren.txt ${B_ORIG}`, 'fehlen die Originalzeilen'],
      [
        'zeit-originale',
        `grep EXPORT-07 ${SERVER} > ${B_ORIG}; grep 04-18 ${KONSOLE} >> ${B_ORIG}`,
        'auch die vom Abend davor',
      ],
      [
        'zeit-originale',
        `cat ${SERVER} ${KONSOLE} | tr '\\t' ' ' > ${B_ORIG}`,
        'Tabulatoren fehlen',
      ],
      ['zeit-originale', `rm -f ${B_ORIG}; ln -s ${KONSOLE} ${B_ORIG}`, ''],
      [
        'zeitfolge',
        `cat ${SERVER} ${KONSOLE} | sort > ${B_FOLGE}`,
        'noch eine Ortszeit mit +02:00',
      ],
      ['zeitfolge', mit(1, '2026-04-18T01:42:55Z ANMELDUNG timo'), 'nur das Kennzeichen getauscht'],
      ['zeitfolge', mit(3, '2026-04-18T04:48:19Z ABMELDUNG timo'), 'nicht addiert'],
      ['zeitfolge', mit(0, '2026-04-18T22:41:06Z ABMELDUNG margit'), 'das Datum nicht'],
      ['zeitfolge', mit(2, '2026-04-17T22:20:00Z EXPORT-07 timo'), 'schon UTC'],
      ['zeitfolge', mit(2, '2026-04-18T00:20:00Z EXPORT-07'), 'In einer Zeile fehlt etwas'],
      ['zeitfolge', mit(2, '2026-04-18T00:20:00Z EXPORT-07 margit'), 'passt zu keinem Ereignis'],
      ['zeitfolge', folge(...FOLGE.slice(0, 3)), 'Bisher passen 3 der 5'],
      ['zeitfolge', folge(...[...FOLGE].reverse()), 'die Reihenfolge stimmt nicht'],
      ['zeitfolge', folge(...FOLGE, FOLGE[4]), 'eine Zeile ist doppelt'],
    ];
    for (const [id, befehl, meldung] of faelle) {
      await run(`rm -f /home/azubi/belege/${id}.txt`);
      expect((await alsAzubi(befehl)).rc, befehl).toBe(0);
      expect(await ok(id), befehl).toBe(false);
      const text = await diagnose(id);
      if (meldung) expect(text, befehl).toContain(meldung);
      else expect(text, befehl).toBe('');
    }
    await run('rm -f /home/azubi/belege/zeit*.txt');
  }, 300_000);

  it('spielt den Fall durch: zu wenig Belege, falsche Person, offener Schritt, Abschluss', async () => {
    zustand = startZustand();
    expect(await antworte('ortszeit', '00:20')).toBe(false);
    expect(await antworte('ortszeit', '02:20')).toBe(true);
    await alsAzubi(tipp('zeit-originale'));
    await pruefLauf();
    expect(zustand.erledigt).toEqual({ uhren: 2 });
    expect(zustand.belegeErkannt).toEqual(['zeit-originale']);

    const vorwurf = (verdaechtigeId: string) => {
      const neu = pruefeVorwurf(episode6, zustand, {
        verdaechtigeId,
        belegIds: zustand.belegeErkannt,
      });
      zustand = neu.zustand;
      return neu.ergebnis;
    };
    expect(vorwurf('timo')).toBe('zu-wenig-belege');
    expect(istGesperrt(zustand)).toBe(true);

    await alsAzubi(tipp('zeitfolge'));
    expect(await pruefLauf()).toContain('sperre-aufgehoben');
    expect(vorwurf('margit')).toBe('falsche-person');
    expect(vorwurf('timo')).toBe('richtig-offen');
    expect(await antworte('angemeldet', 'margit')).toBe(false);
    expect(await antworte('angemeldet', 'timo')).toBe(true);
    await pruefLauf();
    expect(zustand.geloest).toBe(true);
    expect(zustand.einsatzrahmenVerletzt).toBe(false);
  }, 300_000);

  it('Setup: ein zweiter Lauf stellt den Anfang wieder her und lässt fremde Dateien stehen', async () => {
    await alsAzubi('echo bleibt > ~/belege/eigene-notiz.txt');
    await setupEpisode();
    expect((await run('ls -A /home/azubi/belege')).output.trim()).toBe('eigene-notiz.txt');
    for (const id of MIT_DIAGNOSE) expect(await ok(id), id).toBe(false);
  }, 180_000);

  it('Raumansicht liefert Werte aus dem Gast', async () => {
    const raum = episode6.ansichten.find((a) => a.art === 'raum')!;
    const gelesen = leseAbfrage((await client.run(abfrageSkript(raum.abfrage), 20_000)).output);
    expect(gelesen.vollstaendig).toBe(true);
    expect(gelesen.werte.host).toEqual(['rw-srv01']);
    expect(gelesen.werte.konten).toContain('timo (UID 1101), Timo Kessler');
    expect(gelesen.werte.laufzeit).toHaveLength(1);
  }, 60_000);
});
