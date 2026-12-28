// @vitest-environment node
// Episode 5 „Der letzte Export“ ohne VM: Struktur, ADR 0009, Prüfsummen, Skript-Syntax, Verkettung.
// Die echte Gastprobe steht in staffel2Episode5.vm.test.ts (nur mit MISSION_VM=1).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { abfrageSkript } from '../../lib/missions/abfrage';
import { AKTENWAND_ABFRAGE } from '../../lib/missions/aktenwand';
import { EINSATZRAHMEN_VERSTOSS } from '../../lib/missions/einsatzrahmenSetup';
import {
  ANTWORT_MUSTER,
  DIAGNOSE_MAX_ZEICHEN,
  buendelSkript,
  offenePruefungen,
  pruefeDaten,
  pruefeVorwurf,
  startZustand,
} from '../../lib/missions/ermittlung';
import { LOESUNG } from '../staffeln/staffel-2/episode-1';
import { episode4 } from '../staffeln/staffel-2/episode-4';
import { episode5, episode5Werkzeuge } from '../staffeln/staffel-2/episode-5';
import { staffel2Episoden, waehleEpisode, weiterZurNaechsten } from '../staffeln/staffel-2';

const schritte = episode5.spuren.flatMap((spur) => spur.schritte);
const schritt = (id: string) => schritte.find((s) => s.id === id)!;

const bashN = (text: string) => {
  const ergebnis = spawnSync('bash', ['-n'], { input: text, encoding: 'utf8' });
  return { status: ergebnis.status, fehler: ergebnis.stderr };
};

const skripte: [string, string][] = [
  ['setup', episode5.setup],
  ...episode5.ansichten.map((a): [string, string] => [`Ansicht ${a.id}`, abfrageSkript(a.abfrage)]),
  ...schritte.flatMap((s): [string, string][] => [
    [`Schritt ${s.id}`, s.verify],
    ...(s.diagnose ? [[`Diagnose ${s.id}`, s.diagnose] as [string, string]] : []),
    ...(s.antwort ? [[`Antwort ${s.id}`, s.antwort.pruefung] as [string, string]] : []),
  ]),
  ...episode5.vorwurf.belege.map((b): [string, string] => [`Beleg ${b.id}`, b.verify]),
];

/** Inhalt, den das Setup mit printf in die Datei schreibt. */
const inhalt = (ziel: string) => {
  const zeile = episode5.setup.split('\n').find((z) => z.endsWith(` > '${ziel}'`))!;
  return spawnSync('bash', ['-c', zeile.slice(0, zeile.lastIndexOf(' > '))], { encoding: 'utf8' })
    .stdout;
};
const FALL = '/home/azubi/faelle/05';
const sha = (text: string) => createHash('sha256').update(text).digest('hex');

describe('Staffel 2, Episode 5 „Der letzte Export“', () => {
  it('ist ein gültiger Datensatz ohne Bildschirm mit den vereinbarten Kerndaten', () => {
    expect(pruefeDaten(episode5)).toEqual([]);
    expect(episode5.nr).toBe(5);
    expect(episode5.id).toBe('letzter-export');
    expect(episode5.titel).toBe('Der letzte Export');
    // ADR 0008: Kein Inhalt steht nur in einem Bild, also kein Bildschirm und kein Hinweis darauf.
    expect(episode5.bildschirm).toBeUndefined();
    const texte = [...schritte.flatMap((s) => [...s.pager, ...s.tipps])];
    expect(texte.join(' ')).not.toMatch(/Bildschirm|Dateimanager|Doppelklick|Editor/);
    expect(episode5.vorwurf.taeterId).toBe('timo');
    expect(episode5.vorwurf.mindestBelege).toBe(2);
    expect(episode5.vorwurf.jedeSpur).toBe(true);
    expect(episode5.beweisstueck.code).toBe('S2-E5-EXPORT');
  });

  it('führt durch zwei Spuren mit Ablesen, Sichern und Ordnen', () => {
    expect(
      Object.fromEntries(
        episode5.spuren.map((s) => [s.id, s.schritte.map((x) => `${x.id}:${x.art}`)])
      )
    ).toEqual({
      ausgang: ['export-paket:ablesen', 'export-status:sichern', 'uebergabe-status:ablesen'],
      sicherung: ['export-sha256:sichern', 'export-quarantaene:ordnen'],
    });
    expect(schritte.filter((s) => s.diagnose).map((s) => s.id)).toEqual([
      'export-status',
      'export-sha256',
      'export-quarantaene',
    ]);
  });

  it('vergleicht mit den Prüfsummen der Dateien, die das Setup wirklich schreibt', () => {
    const exportTsv = inhalt(`${FALL}/ausgang/export-07.tsv`);
    const vorschau = inhalt(`${FALL}/vorschau/export-messwerte.tsv`);
    expect(exportTsv.split('\n')[0].split('\t')).toHaveLength(5);
    expect(vorschau.split('\n')[0].split('\t')).toHaveLength(3);
    expect(schritt('export-sha256').verify).toContain(sha(exportTsv));
    expect(schritt('export-sha256').verify).not.toContain(sha(vorschau));
    expect(schritt('export-sha256').diagnose).toContain(sha(vorschau));
    // Der Export enthält dieselben Daten wie der Entwurf aus Episode 4.
    for (const zeile of exportTsv.trimEnd().split('\n')) expect(episode4.setup).toContain(zeile);
  });

  it('nennt Lösungswerte und das Konto nicht vor der dritten Tippstufe', () => {
    for (const s of schritte) {
      const offen = [s.title, ...s.pager, ...s.tipps.slice(0, 2), s.antwort?.frage].join(' ');
      expect(offen, s.id).not.toMatch(/EXPORT-07|export-07|\boffen\b|kunden_ref|[Tt]imo/);
      expect(s.tipps[2].startsWith(LOESUNG), s.id).toBe(true);
    }
    const belegtexte = episode5.vorwurf.belege.map((b) => b.beschreibung).join(' ');
    expect(belegtexte).not.toMatch(/EXPORT-07|[Tt]imo/);
    for (const s of schritte.filter((x) => x.diagnose)) {
      const meldungen = [...s.diagnose!.matchAll(/printf '%s\\n' '([^\n]*)'$/gm)].map((m) => m[1]);
      expect(meldungen.length, s.id).toBeGreaterThanOrEqual(3);
      for (const m of meldungen) expect(m.length, m).toBeLessThanOrEqual(DIAGNOSE_MAX_ZEICHEN);
      expect(meldungen.join(' '), s.id).not.toMatch(/EXPORT-07|export-07|[Tt]imo/);
    }
  });

  it('behauptet nirgends eine Abholung und hält das im Abschluss fest', () => {
    expect(episode5.vorwurf.antworten.richtig.join(' ')).toContain('nicht belegt');
    expect(episode5.beweisstueck.beschreibung).toContain('nicht belegt');
  });

  it('fragt nur nach Antworten, die das Antwortfeld auch annimmt', () => {
    for (const antwort of ['EXPORT-07', 'export 07', 'offen']) {
      expect(ANTWORT_MUSTER.test(antwort), antwort).toBe(true);
    }
  });

  it('prüft Schritt und Beleg gleich und übernimmt Aktenwand, Verstoß und sudo-Rahmen', () => {
    for (const beleg of episode5.vorwurf.belege) {
      expect(beleg.stuetzt).toBe('timo');
      expect(beleg.verify).toBe(schritt(beleg.id).verify);
      expect(schritt(beleg.id).pager.join(' ')).toContain(`~/belege/${beleg.id}.txt`);
    }
    expect(episode5.ansichten.find((a) => a.art === 'aktenwand')?.abfrage).toBe(AKTENWAND_ABFRAGE);
    expect(episode5.einsatzrahmen.verstoss).toBe(EINSATZRAHMEN_VERSTOSS);
    expect(episode5.einsatzrahmen.sudoBefehle).toEqual([]);
  });

  it.each(skripte)('ist syntaktisch gültiges Bash: %s', (_name, text) => {
    expect(bashN(text)).toEqual({ status: 0, fehler: '' });
    expect(text).not.toContain('@{');
  });

  it('bündelt die Startprüfungen und startet im Setup nur wenige Programme', () => {
    const pruefungen = offenePruefungen(episode5, startZustand());
    expect(pruefungen.map((p) => p.id)).toEqual([
      's.ausgang.export-paket',
      's.sicherung.export-sha256',
      'd.sicherung.export-sha256',
      'b.export-sha256',
      'b.export-status',
      'e.verstoss',
    ]);
    expect(bashN(buendelSkript(pruefungen)).status).toBe(0);
    expect(episode5.setup.startsWith('set -eu')).toBe(true);
    expect(episode5.setup).not.toMatch(/sudoers|NOPASSWD|rm -rf/);
    expect(episode5.setup.match(/^(?:install|chown) /gm)).toHaveLength(4);
    expect(episode5.setup).not.toMatch(/mktemp|touch |sleep |adduser|stat |chmod |^rm /m);
  });

  it('schließt erst, wenn der Export in der Quarantäne liegt', () => {
    const belege = ['export-sha256', 'export-status'];
    const vorwurf = { verdaechtigeId: 'timo', belegIds: belege };
    const stand = { ...startZustand(), belegeErkannt: belege };
    const offen = pruefeVorwurf(
      episode5,
      { ...stand, erledigt: { ausgang: 3, sicherung: 1 } },
      vorwurf
    );
    expect(offen.ergebnis).toBe('richtig-offen');
    expect(offen.antwort.join(' ')).toContain('Verschiebe den Export in die Quarantäne');
    const fertig = pruefeVorwurf(
      episode5,
      { ...stand, erledigt: { ausgang: 3, sicherung: 2 } },
      vorwurf
    );
    expect(fertig.ergebnis).toBe('richtig');
    expect(fertig.zustand.geloest).toBe(true);
  });

  it('ist registriert; Episode 4 führt hierher', () => {
    const eintrag = staffel2Episoden.find((e) => e.ermittlung.nr === 5);
    expect(eintrag?.ermittlung).toBe(episode5);
    expect(eintrag?.werkzeuge).toBe(episode5Werkzeuge);
    expect(waehleEpisode('5').ermittlung).toBe(episode5);
    expect(weiterZurNaechsten(episode4)?.text).toBe('Weiter zu Episode 5');
    const loesungen = schritte.map((s) => s.tipps[2].slice(LOESUNG.length));
    for (const w of episode5Werkzeuge) expect(loesungen).not.toContain(w.beispiel);
  });
});
