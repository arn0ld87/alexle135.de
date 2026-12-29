// @vitest-environment node
// Episode 7 „Die Übergabe“ in der echten VM (v86 headless, Assets aus public/missions/linux/).
// Läuft nur mit MISSION_VM=1:
//   MISSION_VM=1 pnpm exec vitest run src/data/__tests__/staffel2Episode7.vm.test.ts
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
import { episode7 } from '../staffeln/staffel-2/episode-7';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const assets = join(root, 'public/missions/linux');
const enabled = process.env.MISSION_VM === '1';

const CMDLINE =
  'rw root=host9p rootfstype=9p rootflags=trans=virtio,cache=loose modules=virtio_pci tsc=reliable init_on_free=on';

const FALL = '/home/azubi/faelle/07';
const FREI = `${FALL}/freigabe/messwerte.tsv`;
const AUS = `${FALL}/betrieb/testausgang`;
const PAKET = `${FALL}/akte/05-export-07.tsv`;
const BERICHT = `${FALL}/bericht/uebergabe.md`;
const SICHERUNG = `${FALL}/uebergabe.md.sicherung`;
const B_SPALTEN = '~/belege/finale-spalten.txt';
const B_UEBERGABE = '~/belege/finale-uebergabe.txt';
const MIT_DIAGNOSE = ['finale-testausgang', 'finale-spalten', 'finale-bericht', 'finale-uebergabe'];

const schritte = episode7.spuren.flatMap((spur) =>
  spur.schritte.map((schritt) => ({ spurId: spur.id, schritt }))
);
const finde = (id: string) => schritte.find((s) => s.schritt.id === id)!;
/** Der Lösungsweg der dritten Tippstufe. */
const tipp = (id: string) => {
  const text = finde(id).schritt.tipps[2];
  expect(text.startsWith(LOESUNG)).toBe(true);
  return text.slice(LOESUNG.length);
};

describe.skipIf(!enabled)('Episode 7 „Die Übergabe“ in der echten VM', () => {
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
    const episode = await run(episode7.setup);
    expect(episode.exitCode, episode.output).toBe(0);
    return Math.round(performance.now() - start);
  };
  const setupAlles = async () => {
    const rahmen = await run(rahmenSetupSkript());
    expect(rahmen.exitCode, rahmen.output).toBe(0);
    const einsatz = await run(einsatzrahmenSetupSkript(episode7.einsatzrahmen.sudoBefehle));
    expect(einsatz.exitCode, einsatz.output).toBe(0);
    console.log(`E7-VM Setup: ${await setupEpisode()} ms`);
  };
  const ok = async (id: string) => (await run(finde(id).schritt.verify)).exitCode === 0;
  const diagnose = async (id: string) => (await run(finde(id).schritt.diagnose!)).output.trim();
  const passt = async (id: string, text: string) =>
    (await run(antwortSkript(finde(id).schritt.antwort!.pruefung, text), ANTWORT_TIMEOUT_MS))
      .exitCode === 0;

  let zustand: ErmittlungsZustand = startZustand();
  /** Ein vollständiger Prüflauf wie im Spiel: Bündel in der VM, Ergebnis in die Engine. */
  const pruefLauf = async () => {
    const antwort = await run(buendelSkript(offenePruefungen(episode7, zustand)));
    const neu = wendePruefungAn(episode7, zustand, leseBuendelAusgabe(antwort.output));
    zustand = neu.zustand;
    return neu.ereignisse.map((e) => e.type);
  };
  const antworte = async (id: string, text: string) => {
    const richtig = await passt(id, text);
    zustand = wendeAntwortAn(episode7, zustand, finde(id).spurId, id, richtig).zustand;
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

  /** Leerer Testausgang, keine Belege, unausgefüllter Bericht, ohne das ganze Setup zu wiederholen. */
  const zurueck = async () => {
    const lauf = await run(
      `rm -rf ${AUS}/* /home/azubi/belege/finale-*.txt ${FALL}/bericht/* ${FALL}/bericht/.*.sw?\ncat ${SICHERUNG} > ${BERICHT}\nchown azubi:azubi ${BERICHT}`
    );
    expect(lauf.exitCode, lauf.output).toBe(0);
  };
  const gilt = async (id: string, befehl: string) => {
    expect((await alsAzubi(befehl)).rc, befehl).toBe(0);
    expect(await ok(id), befehl).toBe(true);
    expect(await diagnose(id), befehl).toBe('');
  };
  const giltNicht = async (id: string, befehl: string, meldung: string) => {
    expect((await alsAzubi(befehl)).rc, befehl).toBe(0);
    expect(await ok(id), befehl).toBe(false);
    const text = await diagnose(id);
    if (meldung) expect(text, befehl).toContain(meldung);
    else expect(text, befehl).toBe('');
  };

  it('Setup: Rechte stimmen, Freigabe und Akte lassen sich nur lesen', async () => {
    const rechte = await run(
      `stat -c '%n %U:%G %a' ${FREI} ${AUS} ${PAKET} ${FALL}/bericht ${BERICHT} ${SICHERUNG}`
    );
    expect(rechte.output.trim().split('\n')).toEqual([
      `${FREI} root:root 644`,
      `${AUS} azubi:azubi 755`,
      `${PAKET} root:root 644`,
      `${FALL}/bericht azubi:azubi 755`,
      `${BERICHT} azubi:azubi 644`,
      `${SICHERUNG} root:root 644`,
    ]);
    for (const versuch of [
      `echo x >> ${FREI}`,
      `mv ${FREI} ${AUS}/`,
      `rm -f ${PAKET}`,
      `echo x >> ${FALL}/akte/03-luecke.txt`,
      `rm -f ${SICHERUNG}`,
    ]) {
      expect((await alsAzubi(versuch)).rc, versuch).not.toBe(0);
    }
    expect((await run(`ls -A ${AUS}`)).output.trim()).toBe('');
    const werkzeuge = await alsAzubi(
      'for w in ls cat cp head grep nano sed; do command -v $w >/dev/null || echo "fehlt $w"; done'
    );
    expect(werkzeuge.text).toBe('');
  }, 180_000);

  it('Ausgangszustand: nichts ist gelöst, keine Diagnose meldet sich', async () => {
    const ausgabe = leseBuendelAusgabe(
      (await run(buendelSkript(offenePruefungen(episode7, startZustand())))).output
    );
    expect(ausgabe.vollstaendig).toBe(true);
    expect(Object.values(ausgabe.ergebnisse).every((x) => x === false)).toBe(true);
    for (const id of MIT_DIAGNOSE) {
      expect(await ok(id), id).toBe(false);
      expect(await diagnose(id), id).toBe('');
    }
  }, 120_000);

  it('Antwort: sinnvolle Schreibweisen gelten, falsche nicht', async () => {
    for (const text of ['RW-1051', 'rw-1051', ' RW 1051 ', '1051', 'rw1051']) {
      expect(await passt('finale-kennung', text), text).toBe(true);
    }
    for (const text of ['', 'RW-1042', 'RW-3074', 'RW', 'nadia', '105', '*']) {
      expect(await passt('finale-kennung', text), text).toBe(false);
    }
  }, 300_000);

  it('Testausgang: genau die freigegebene Datei, der Name ist egal', async () => {
    const id = 'finale-testausgang';
    for (const befehl of [
      tipp(id),
      `cat ${FREI} > ${AUS}/messwerte.tsv`,
      `cd ${AUS} && cp ../../freigabe/messwerte.tsv heute.tsv`,
      `cp ${PAKET} ${AUS}/ && rm ${AUS}/* && cp ${FREI} ${AUS}`,
    ]) {
      await zurueck();
      await gilt(id, befehl);
    }
    const falsch: [string, string][] = [
      [`cp ${PAKET} ${AUS}/`, 'nicht freigegeben'],
      [`cp ${PAKET} ${FREI} ${AUS}/`, 'nicht freigegeben'],
      [`ln -s ${FREI} ${AUS}/messwerte.tsv`, 'nur eine Verknüpfung'],
      [`head -n 1 ${FREI} > ${AUS}/messwerte.tsv`, 'gleicht nicht der freigegebenen'],
      [`cp ${FREI} ${AUS}/ && cp ${FALL}/akte/01-rechte.txt ${AUS}/`, 'noch etwas anderes'],
      [`cp -r ${FALL}/freigabe ${AUS}/`, 'gleicht nicht der freigegebenen'],
      [`cp ${FREI} ${AUS}/a.tsv && cp ${FREI} ${AUS}/b.tsv`, 'mehrfach'],
    ];
    for (const [befehl, meldung] of falsch) {
      await zurueck();
      await giltNicht(id, befehl, meldung);
    }
  }, 400_000);

  it('Kopfzeilen: beide Tabellen in einem Beleg, ohne Datenzeilen', async () => {
    const id = 'finale-spalten';
    await zurueck();
    await alsAzubi(tipp('finale-testausgang'));
    const M = `${AUS}/messwerte.tsv`;
    for (const befehl of [
      tipp(id),
      `head -n 1 ${PAKET} ${M} > ${B_SPALTEN}`,
      `head -n 1 ${M} > ${B_SPALTEN}; head -n 1 ${PAKET} >> ${B_SPALTEN}`,
      `grep sensor_id ${M} ${PAKET} > ${B_SPALTEN}`,
      `sed -n 1p ${M} > ${B_SPALTEN}; sed -n 1p ${PAKET} >> ${B_SPALTEN}`,
    ]) {
      await gilt(id, befehl);
    }
    const falsch: [string, string][] = [
      [`head -n 1 ${M} > ${B_SPALTEN}`, 'Kopfzeile des Pakets'],
      [`head -n 1 ${PAKET} > ${B_SPALTEN}`, 'Kopfzeile der Messwerte'],
      [`cat ${M} ${PAKET} > ${B_SPALTEN}`, 'auch Datenzeilen'],
      [`echo sensor_id temperatur_c zeit_utc > ${B_SPALTEN}`, 'fehlen beide Kopfzeilen'],
    ];
    for (const [befehl, meldung] of falsch) await giltNicht(id, befehl, meldung);
  }, 300_000);

  it('Bericht: sed, echo und eine neu geschriebene Datei füllen die Felder (nano prüft e2e/23)', async () => {
    const id = 'finale-bericht';
    const viermal = (f: (feld: string, wert: string) => string) =>
      [
        ['export', 'timo'],
        ['loeschskript', 'nadia'],
        ['empfang', 'unbelegt'],
        ['freigabe', 'RW-3074'],
      ]
        .map(([feld, wert]) => f(feld, wert))
        .join(' && ');
    for (const befehl of [
      tipp(id),
      viermal((f, w) => `sed -i 's/^${f}:/${f}: ${w}/' ${BERICHT}`),
      viermal((f, w) => `echo "${f}: ${w}" >> ${BERICHT}`),
      `printf 'export: Timo Kessler\\nloeschskript: Nadia\\nempfang: nicht belegt.\\nfreigabe: rw-3074\\n' > ${BERICHT}`,
      `printf '%s\\r\\n' '- Export = timo' '- Loeschskript = nadia' '- Empfang = offen' '- Freigabe = 3074' > ${BERICHT}`,
      `printf 'freigabe:RW-3074\\nempfang:unbelegt\\nexport:timo\\nloeschskript:nadia' > ${BERICHT}`,
    ]) {
      await zurueck();
      await gilt(id, befehl);
    }
  }, 400_000);

  it('Bericht: halbe, falsche und doppelte Felder zählen nicht, die Diagnose sagt welche', async () => {
    const id = 'finale-bericht';
    const falsch: [string, string][] = [
      [
        `echo 'export: timo' >> ${BERICHT}`,
        'fehlt noch ein Wert für: loeschskript, empfang, freigabe.',
      ],
      [
        `sed -i -e 's/^export:/export: timo/' -e 's/^freigabe:/freigabe: RW-3074/' ${BERICHT}`,
        'fehlt noch ein Wert für: loeschskript, empfang.',
      ],
      [`sed -i 's/^export:/export: nadia/' ${BERICHT}`, 'Hinter export:'],
      [`sed -i 's/^export:/export: timo und nadia/' ${BERICHT}`, 'Hinter export:'],
      [`sed -i 's/^loeschskript:/loeschskript: timo/' ${BERICHT}`, 'Hinter loeschskript:'],
      [`sed -i 's/^empfang:/empfang: nein/' ${BERICHT}`, 'Hinter empfang:'],
      [`sed -i 's/^empfang:/empfang: bereitgestellt/' ${BERICHT}`, 'Hinter empfang:'],
      [`sed -i 's/^freigabe:/freigabe: RW-1051/' ${BERICHT}`, 'Hinter freigabe:'],
      [
        `printf '%s\\n' 'export: nadia' 'export: timo' >> ${BERICHT}`,
        'mehrfach, mit verschiedenen Werten',
      ],
      [`rm ${BERICHT}`, 'uebergabe.md fehlt'],
      [`echo '' >> ${BERICHT}`, ''],
    ];
    for (const [befehl, meldung] of falsch) {
      await zurueck();
      await giltNicht(id, befehl, meldung);
    }
    await zurueck();
    // Der Weg zurück aus der Meldung: Sicherung holen und neu ausfüllen.
    await gilt(id, `rm ${BERICHT}; cp ${SICHERUNG} ${BERICHT} && ${tipp(id)}`);
    await giltNicht('finale-uebergabe', `cp ${SICHERUNG} ${B_UEBERGABE}`, 'nicht den fertigen');
    await gilt('finale-uebergabe', tipp('finale-uebergabe'));
    await gilt('finale-uebergabe', `cat ${BERICHT} > ${B_UEBERGABE}`);
  }, 400_000);

  it('spielt den Fall durch: zu wenig Belege, falsche Person, offener Testlauf, Abschluss', async () => {
    await zurueck();
    zustand = startZustand();
    expect(await antworte('finale-kennung', 'RW-1042')).toBe(false);
    expect(await antworte('finale-kennung', 'RW-1051')).toBe(true);
    await alsAzubi(tipp('finale-bericht'));
    await pruefLauf();
    await alsAzubi(tipp('finale-uebergabe'));
    await pruefLauf();
    expect(zustand.erledigt).toEqual({ bericht: 3 });
    expect(zustand.belegeErkannt).toEqual(['finale-uebergabe']);

    const vorwurf = (verdaechtigeId: string) => {
      const neu = pruefeVorwurf(episode7, zustand, {
        verdaechtigeId,
        belegIds: zustand.belegeErkannt,
      });
      zustand = neu.zustand;
      return neu.ergebnis;
    };
    expect(vorwurf('timo')).toBe('zu-wenig-belege');
    expect(istGesperrt(zustand)).toBe(true);

    // Der Beleg geht auch ohne den Testausgang, abgeschlossen ist der Fall damit nicht.
    await alsAzubi(`head -n 1 ${FREI} ${PAKET} > ${B_SPALTEN}`);
    expect(await pruefLauf()).toContain('sperre-aufgehoben');
    expect(vorwurf('nadia')).toBe('falsche-person');
    expect(vorwurf('timo')).toBe('richtig-offen');

    await alsAzubi(tipp('finale-testausgang'));
    await pruefLauf();
    if (!zustand.geloest) expect(await pruefLauf()).toContain('fall-geloest');
    expect(zustand.geloest).toBe(true);
    expect(zustand.einsatzrahmenVerletzt).toBe(false);
  }, 300_000);

  it('Setup: ein zweiter Lauf stellt den Anfang wieder her und lässt fremde Belege stehen', async () => {
    await alsAzubi('echo bleibt > ~/belege/eigene-notiz.txt');
    await setupEpisode();
    expect((await run('ls -A /home/azubi/belege')).output.trim()).toBe('eigene-notiz.txt');
    expect((await run(`ls -A ${AUS}; cmp ${BERICHT} ${SICHERUNG}`)).output.trim()).toBe('');
    for (const id of MIT_DIAGNOSE) expect(await ok(id), id).toBe(false);
  }, 180_000);

  it('Raumansicht liefert Werte aus dem Gast', async () => {
    const raum = episode7.ansichten.find((a) => a.art === 'raum')!;
    const gelesen = leseAbfrage((await client.run(abfrageSkript(raum.abfrage), 20_000)).output);
    expect(gelesen.vollstaendig).toBe(true);
    expect(gelesen.werte.host).toEqual(['rw-srv01']);
    expect(gelesen.werte.konten).toContain('timo (UID 1101), Timo Kessler');
    expect(gelesen.werte.laufzeit).toHaveLength(1);
  }, 60_000);
});
