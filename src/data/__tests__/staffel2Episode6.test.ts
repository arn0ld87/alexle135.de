// @vitest-environment node
// Episode 6 „Zwei Uhren“ ohne VM: Struktur, ADR 0009, Zeiten, Skript-Syntax, Verkettung.
// Die echte Gastprobe steht in staffel2Episode6.vm.test.ts (nur mit MISSION_VM=1).
import { spawnSync } from 'node:child_process';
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
import { episode3 } from '../staffeln/staffel-2/episode-3';
import { episode5 } from '../staffeln/staffel-2/episode-5';
import { episode6, episode6Werkzeuge } from '../staffeln/staffel-2/episode-6';
import { staffel2Episoden, waehleEpisode, weiterZurNaechsten } from '../staffeln/staffel-2';

const schritte = episode6.spuren.flatMap((spur) => spur.schritte);
const schritt = (id: string) => schritte.find((s) => s.id === id)!;

const bashN = (text: string) => {
  const ergebnis = spawnSync('bash', ['-n'], { input: text, encoding: 'utf8' });
  return { status: ergebnis.status, fehler: ergebnis.stderr };
};

const skripte: [string, string][] = [
  ['setup', episode6.setup],
  ...episode6.ansichten.map((a): [string, string] => [`Ansicht ${a.id}`, abfrageSkript(a.abfrage)]),
  ...schritte.flatMap((s): [string, string][] => [
    [`Schritt ${s.id}`, s.verify],
    ...(s.diagnose ? [[`Diagnose ${s.id}`, s.diagnose] as [string, string]] : []),
    ...(s.antwort ? [[`Antwort ${s.id}`, s.antwort.pruefung] as [string, string]] : []),
  ]),
  ...episode6.vorwurf.belege.map((b): [string, string] => [`Beleg ${b.id}`, b.verify]),
];

/** Inhalt, den das Setup mit printf in die Datei schreibt. */
const inhalt = (ziel: string) => {
  const zeile = episode6.setup.split('\n').find((z) => z.endsWith(` > '${ziel}'`))!;
  return spawnSync('bash', ['-c', zeile.slice(0, zeile.lastIndexOf(' > '))], { encoding: 'utf8' })
    .stdout;
};
const FALL = '/home/azubi/faelle/06';
const zeilen = (name: string) => inhalt(`${FALL}/${name}`).trimEnd().split('\n').slice(1);
/** Zeitstempel mit `Z` oder `+02:00` als UTC in Sekunden, unabhängig von der Episode gerechnet. */
const utc = (zeile: string) => new Date(zeile.split('\t')[0]).toISOString().replace('.000Z', 'Z');

describe('Staffel 2, Episode 6 „Zwei Uhren“', () => {
  it('ist ein gültiger Datensatz ohne Bildschirm mit den vereinbarten Kerndaten', () => {
    expect(pruefeDaten(episode6)).toEqual([]);
    expect(episode6.nr).toBe(6);
    expect(episode6.id).toBe('zwei-uhren');
    expect(episode6.titel).toBe('Zwei Uhren');
    // ADR 0008: Kein Inhalt steht nur in einem Bild, also kein Bildschirm und kein Hinweis darauf.
    expect(episode6.bildschirm).toBeUndefined();
    const texte = [...schritte.flatMap((s) => [...s.pager, ...s.tipps])];
    expect(texte.join(' ')).not.toMatch(/Bildschirm|Dateimanager|Doppelklick|Micha/);
    expect(episode6.vorwurf.taeterId).toBe('timo');
    expect(episode6.vorwurf.mindestBelege).toBe(2);
    expect(episode6.vorwurf.jedeSpur).toBe(true);
    expect(episode6.beweisstueck.code).toBe('S2-E6-UHREN');
  });

  it('führt durch zwei Spuren mit Ablesen, Sichern und Bearbeiten', () => {
    expect(
      Object.fromEntries(
        episode6.spuren.map((s) => [s.id, s.schritte.map((x) => `${x.id}:${x.art}`)])
      )
    ).toEqual({
      uhren: ['ortszeit:ablesen', 'zeit-originale:sichern'],
      ablauf: ['zeitfolge:bearbeiten', 'angemeldet:ablesen'],
    });
    expect(schritte.filter((s) => s.diagnose).map((s) => s.id)).toEqual([
      'zeit-originale',
      'zeitfolge',
    ]);
  });

  it('nennt dieselben Zeiten wie Episode 3 und 5', () => {
    const [davor, ...konsole] = zeilen('konsole.tsv');
    // Nur Margits Anmeldung am Abend liegt vor dem Anfang des Logs aus Episode 3 (22:41:06 UTC).
    expect(utc(davor) < '2026-04-17T22:41:06Z').toBe(true);
    for (const zeile of konsole) {
      const [, kennung, konto] = zeile.split('\t');
      const art = kennung === 'ANMELDUNG' ? 'login' : 'logout';
      expect(episode3.setup, zeile).toContain(`${utc(zeile)} ${konto} ${art} result=ok`);
    }
    const [hosts, paket, loeschlauf] = zeilen('server.tsv');
    expect(episode3.setup).toContain(`${utc(hosts)} timo edit-config change=RW-1048`);
    expect(episode3.setup).toContain(`${utc(loeschlauf)} nadia run-script change=RW-1051`);
    expect(episode5.setup).toContain(`zeit=${utc(paket)}`);
  });

  it('trägt die falsche Spur: ohne Umrechnen saß Margit an der Konsole, mit Umrechnen Timo', () => {
    const angemeldet = (zeitpunkt: string, zeit: (zeile: string) => string) => {
      let konto = '';
      for (const zeile of zeilen('konsole.tsv')) {
        const [, kennung, wer] = zeile.split('\t');
        if (zeit(zeile) < zeitpunkt) konto = kennung === 'ANMELDUNG' ? wer : '';
      }
      return konto;
    };
    expect(angemeldet('2026-04-18T00:20:00', (z) => z.slice(0, 19))).toBe('margit');
    expect(angemeldet('2026-04-18T00:20:00Z', utc)).toBe('timo');
  });

  it('nennt Lösungswerte nicht vor der dritten Tippstufe', () => {
    for (const s of schritte) {
      const offen = [s.title, ...s.pager, ...s.tipps.slice(0, 2), s.antwort?.frage].join(' ');
      expect(offen, s.id).not.toMatch(/02:20|22:41|23:42|02:16|00:48/);
      expect(s.tipps[2].startsWith(LOESUNG), s.id).toBe(true);
    }
    const letzter = schritt('angemeldet');
    expect([...letzter.tipps.slice(0, 2), letzter.antwort?.frage].join(' ')).not.toMatch(/timo/i);
    const belegtexte = episode6.vorwurf.belege.map((b) => b.beschreibung).join(' ');
    expect(belegtexte).not.toMatch(/[Tt]imo|[Mm]argit/);
    for (const s of schritte.filter((x) => x.diagnose)) {
      const meldungen = [...s.diagnose!.matchAll(/printf '%s\\n' '([^\n]*)'$/gm)].map((m) => m[1]);
      expect(meldungen.length, s.id).toBeGreaterThanOrEqual(5);
      for (const m of meldungen) expect(m.length, m).toBeLessThanOrEqual(DIAGNOSE_MAX_ZEICHEN);
      expect(meldungen.join(' '), s.id).not.toMatch(/[Tt]imo|[Mm]argit/);
    }
  });

  it('fragt nur nach Antworten, die das Antwortfeld auch annimmt', () => {
    for (const antwort of ['02:20', '2:20 Uhr', '02.20', 'timo', 'Timo Kessler']) {
      expect(ANTWORT_MUSTER.test(antwort), antwort).toBe(true);
    }
  });

  it('prüft Schritt und Beleg gleich und übernimmt Aktenwand, Verstoß und sudo-Rahmen', () => {
    for (const beleg of episode6.vorwurf.belege) {
      expect(beleg.stuetzt).toBe('timo');
      expect(beleg.verify).toBe(schritt(beleg.id).verify);
      expect(schritt(beleg.id).pager.join(' ')).toContain(`~/belege/${beleg.id}.txt`);
    }
    expect(episode6.ansichten.find((a) => a.art === 'aktenwand')?.abfrage).toBe(AKTENWAND_ABFRAGE);
    expect(episode6.einsatzrahmen.verstoss).toBe(EINSATZRAHMEN_VERSTOSS);
    expect(episode6.einsatzrahmen.sudoBefehle).toEqual([]);
  });

  it.each(skripte)('ist syntaktisch gültiges Bash: %s', (_name, text) => {
    expect(bashN(text)).toEqual({ status: 0, fehler: '' });
    expect(text).not.toContain('@{');
  });

  it('bündelt die Startprüfungen und startet im Setup nur wenige Programme', () => {
    const pruefungen = offenePruefungen(episode6, startZustand());
    expect(pruefungen.map((p) => p.id)).toEqual([
      's.uhren.ortszeit',
      's.ablauf.zeitfolge',
      'd.ablauf.zeitfolge',
      'b.zeit-originale',
      'b.zeitfolge',
      'e.verstoss',
    ]);
    expect(bashN(buendelSkript(pruefungen)).status).toBe(0);
    expect(episode6.setup.startsWith('set -eu')).toBe(true);
    expect(episode6.setup).not.toMatch(/sudoers|NOPASSWD|rm -rf/);
    expect(episode6.setup.match(/^(?:install|chown|touch) /gm)).toHaveLength(1);
    expect(episode6.setup).not.toMatch(/mktemp|sleep |adduser|stat |chmod |^rm /m);
  });

  it('schließt erst, wenn auch das angemeldete Konto abgelesen ist', () => {
    const belege = ['zeit-originale', 'zeitfolge'];
    const vorwurf = { verdaechtigeId: 'timo', belegIds: belege };
    const stand = { ...startZustand(), belegeErkannt: belege };
    const offen = pruefeVorwurf(episode6, { ...stand, erledigt: { uhren: 2, ablauf: 1 } }, vorwurf);
    expect(offen.ergebnis).toBe('richtig-offen');
    const fertig = pruefeVorwurf(
      episode6,
      { ...stand, erledigt: { uhren: 2, ablauf: 2 } },
      vorwurf
    );
    expect(fertig.ergebnis).toBe('richtig');
    expect(fertig.zustand.geloest).toBe(true);
  });

  it('ist registriert; Episode 5 führt hierher', () => {
    const eintrag = staffel2Episoden.find((e) => e.ermittlung.nr === 6);
    expect(eintrag?.ermittlung).toBe(episode6);
    expect(eintrag?.werkzeuge).toBe(episode6Werkzeuge);
    expect(waehleEpisode('6').ermittlung).toBe(episode6);
    expect(weiterZurNaechsten(episode5)?.text).toBe('Weiter zu Episode 6');
    const loesungen = schritte.map((s) => s.tipps[2].slice(LOESUNG.length));
    for (const w of episode6Werkzeuge) expect(loesungen).not.toContain(w.beispiel);
  });
});
