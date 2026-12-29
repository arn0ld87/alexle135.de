// @vitest-environment node
// Episode 7 „Die Übergabe“ ohne VM: Struktur, ADR 0009, Aktenauszüge, Bericht, Skript-Syntax, Staffelende.
// Die echte Gastprobe steht in staffel2Episode7.vm.test.ts (nur mit MISSION_VM=1).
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
import { episode7, episode7Werkzeuge } from '../staffeln/staffel-2/episode-7';
import { staffel2Episoden, waehleEpisode, weiterZurNaechsten } from '../staffeln/staffel-2';

const schritte = episode7.spuren.flatMap((spur) => spur.schritte);
const schritt = (id: string) => schritte.find((s) => s.id === id)!;

const bashN = (text: string) => {
  const ergebnis = spawnSync('bash', ['-n'], { input: text, encoding: 'utf8' });
  return { status: ergebnis.status, fehler: ergebnis.stderr };
};

const skripte: [string, string][] = [
  ['setup', episode7.setup],
  ...episode7.ansichten.map((a): [string, string] => [`Ansicht ${a.id}`, abfrageSkript(a.abfrage)]),
  ...schritte.flatMap((s): [string, string][] => [
    [`Schritt ${s.id}`, s.verify],
    ...(s.diagnose ? [[`Diagnose ${s.id}`, s.diagnose] as [string, string]] : []),
    ...(s.antwort ? [[`Antwort ${s.id}`, s.antwort.pruefung] as [string, string]] : []),
  ]),
  ...episode7.vorwurf.belege.map((b): [string, string] => [`Beleg ${b.id}`, b.verify]),
];

/** Inhalt, den das Setup mit printf in die Datei schreibt. */
const inhalt = (ziel: string) => {
  const zeile = episode7.setup.split('\n').find((z) => z.endsWith(` > '${ziel}'`))!;
  return spawnSync('bash', ['-c', zeile.slice(0, zeile.lastIndexOf(' > '))], { encoding: 'utf8' })
    .stdout;
};
const FALL = '/home/azubi/faelle/07';
const BERICHT = `${FALL}/bericht/uebergabe.md`;

/** Meldungen einer Diagnose, so wie sie im Skript stehen. */
const meldungenVon = (skript: string) =>
  [...skript.matchAll(/printf '(?:%s\\n' ')?([^\n]*)'(?: "\$\{leer#,\}")?$/gm)].map((m) => m[1]);

describe('Staffel 2, Episode 7 „Die Übergabe“', () => {
  it('ist ein gültiger Datensatz ohne Bildschirm mit den vereinbarten Kerndaten', () => {
    expect(pruefeDaten(episode7)).toEqual([]);
    expect(episode7.nr).toBe(7);
    expect(episode7.id).toBe('uebergabe');
    expect(episode7.titel).toBe('Die Übergabe');
    // ADR 0008: Im Finale ist der Bildschirm freiwillig; hier kommt nichts nur als Bild vor.
    expect(episode7.bildschirm).toBeUndefined();
    const texte = schritte.flatMap((s) => [...s.pager, ...s.tipps]).join(' ');
    expect(texte).not.toMatch(/Bildschirm|Dateimanager|Doppelklick/);
    expect(episode7.vorwurf.taeterId).toBe('timo');
    expect(episode7.vorwurf.mindestBelege).toBe(2);
    expect(episode7.vorwurf.jedeSpur).toBe(true);
    expect(episode7.beweisstueck.code).toBe('S2-E7-UEBERGABE');
  });

  it('führt durch zwei Spuren mit Ordnen, Sichern, Ablesen und Bearbeiten', () => {
    expect(
      Object.fromEntries(
        episode7.spuren.map((s) => [s.id, s.schritte.map((x) => `${x.id}:${x.art}`)])
      )
    ).toEqual({
      testlauf: ['finale-testausgang:ordnen', 'finale-spalten:sichern'],
      bericht: ['finale-kennung:ablesen', 'finale-bericht:bearbeiten', 'finale-uebergabe:sichern'],
    });
  });

  it('zitiert in der Akte nur Zeilen, die in den früheren Episoden wirklich vorkommen', () => {
    const frueher = staffel2Episoden
      .filter((e) => e.ermittlung.nr < 7)
      .map((e) => `${e.ermittlung.vorbereitung ?? ''}${e.ermittlung.setup}`)
      .join('\n');
    const dateien = [...episode7.setup.matchAll(/ > '([^']*\/akte\/[^']*)'$/gm)].map((m) => m[1]);
    expect(dateien.length).toBeGreaterThanOrEqual(6);
    for (const datei of dateien) {
      const zeilen = inhalt(datei)
        .trimEnd()
        .split('\n')
        .filter((zeile) => !zeile.startsWith('#'));
      expect(zeilen.length, datei).toBeGreaterThanOrEqual(1);
      for (const zeile of zeilen) {
        // Die Zeitfolge schreibt in Episode 6 der Spieler selbst; ihre Zeiten stehen in den Quellen.
        const gesucht = datei.endsWith('/06-zeitfolge.txt') ? zeile.split('\t')[0] : zeile;
        expect(frueher, datei).toContain(gesucht);
      }
    }
  });

  it('gibt drei Spalten frei; das Paket in der Akte hat zwei mehr', () => {
    const messwerte = inhalt(`${FALL}/freigabe/messwerte.tsv`).split('\n')[0].split('\t');
    const paket = inhalt(`${FALL}/akte/05-export-07.tsv`).split('\n')[0].split('\t');
    expect(messwerte).toHaveLength(3);
    expect(paket.slice(0, 3)).toEqual(messwerte);
    expect(paket).toHaveLength(5);
  });

  it('legt einen leeren Bericht und eine gleiche Sicherung an', () => {
    const bericht = inhalt(BERICHT);
    expect(inhalt(`${FALL}/uebergabe.md.sicherung`)).toBe(bericht);
    expect(bericht.split('\n').filter((z) => /^\w+:$/.test(z))).toEqual([
      'export:',
      'loeschskript:',
      'empfang:',
      'freigabe:',
    ]);
    for (const feld of ['export', 'loeschskript', 'empfang', 'freigabe']) {
      expect(schritt('finale-bericht').pager.join(' ')).toContain(`${feld}: `);
    }
  });

  it('nennt Lösungswerte und Konten nicht vor der dritten Tippstufe', () => {
    for (const s of schritte) {
      const offen = [s.title, ...s.pager, ...s.tipps.slice(0, 2), s.antwort?.frage].join(' ');
      expect(offen, s.id).not.toMatch(/RW-\d|[Tt]imo|[Nn]adia|kunden_ref/);
      expect(s.tipps[2].startsWith(LOESUNG), s.id).toBe(true);
    }
    const belegtexte = episode7.vorwurf.belege.map((b) => b.beschreibung).join(' ');
    expect(belegtexte).not.toMatch(/RW-\d|[Tt]imo|[Nn]adia/);
    const mitDiagnose = schritte.filter((s) => s.diagnose);
    expect(mitDiagnose).toHaveLength(4);
    for (const s of mitDiagnose) {
      const meldungen = meldungenVon(s.diagnose!);
      expect(meldungen.length, s.id).toBeGreaterThanOrEqual(1);
      for (const m of meldungen) expect(m.length, m).toBeLessThanOrEqual(DIAGNOSE_MAX_ZEICHEN);
      expect(meldungen.join(' '), s.id).not.toMatch(/RW-\d|[Tt]imo|[Nn]adia|unbelegt/);
    }
  });

  it('behauptet weder einen Empfang noch das Gegenteil', () => {
    expect(episode7.vorwurf.antworten.richtig.join(' ')).toContain('bleibt unbelegt');
  });

  it('fragt nur nach Antworten, die das Antwortfeld auch annimmt', () => {
    for (const antwort of ['RW-1051', 'rw 1051', '1051']) {
      expect(ANTWORT_MUSTER.test(antwort), antwort).toBe(true);
    }
  });

  it('prüft Schritt und Beleg gleich und übernimmt Aktenwand, Verstoß und sudo-Rahmen', () => {
    for (const beleg of episode7.vorwurf.belege) {
      expect(beleg.stuetzt).toBe('timo');
      expect(beleg.verify).toBe(schritt(beleg.id).verify);
      expect(schritt(beleg.id).pager.join(' ')).toContain(`~/belege/${beleg.id}.txt`);
    }
    expect(episode7.ansichten.find((a) => a.art === 'aktenwand')?.abfrage).toBe(AKTENWAND_ABFRAGE);
    expect(episode7.einsatzrahmen.verstoss).toBe(EINSATZRAHMEN_VERSTOSS);
    expect(episode7.einsatzrahmen.sudoBefehle).toEqual([]);
  });

  it.each(skripte)('ist syntaktisch gültiges Bash: %s', (_name, text) => {
    expect(bashN(text)).toEqual({ status: 0, fehler: '' });
    expect(text).not.toContain('@{');
  });

  it('bündelt die Startprüfungen und startet im Setup nur wenige Programme', () => {
    const pruefungen = offenePruefungen(episode7, startZustand());
    expect(bashN(buendelSkript(pruefungen)).status).toBe(0);
    expect(episode7.setup.startsWith('set -eu')).toBe(true);
    expect(episode7.setup).not.toMatch(/sudoers\.d\/\S* *<|NOPASSWD:ALL|rm -rf/);
    expect(episode7.setup.match(/^(?:install|chown|touch) /gm)).toHaveLength(3);
    expect(episode7.setup).not.toMatch(/mktemp|sleep |adduser|stat |chmod |^rm /m);
  });

  it('schließt erst, wenn der Testausgang stimmt', () => {
    const belege = ['finale-spalten', 'finale-uebergabe'];
    const vorwurf = { verdaechtigeId: 'timo', belegIds: belege };
    const stand = { ...startZustand(), belegeErkannt: belege };
    const offen = pruefeVorwurf(
      episode7,
      { ...stand, erledigt: { testlauf: 0, bericht: 3 } },
      vorwurf
    );
    expect(offen.ergebnis).toBe('richtig-offen');
    const fertig = pruefeVorwurf(
      episode7,
      { ...stand, erledigt: { testlauf: 2, bericht: 3 } },
      vorwurf
    );
    expect(fertig.ergebnis).toBe('richtig');
    expect(fertig.zustand.geloest).toBe(true);
  });

  it('ist registriert und beendet die Staffel ohne Link auf eine weitere Episode', () => {
    const eintrag = staffel2Episoden.at(-1);
    expect(eintrag?.ermittlung).toBe(episode7);
    expect(eintrag?.werkzeuge).toBe(episode7Werkzeuge);
    expect(waehleEpisode('7').ermittlung).toBe(episode7);
    expect(weiterZurNaechsten(episode7)).toBeUndefined();
    expect(episode7.szene.at(-1)).toMatch(/Staffel 2 ist zu Ende\.$/);
    expect(episode7.szene.join(' ')).not.toMatch(/Episode 8|Fortsetzung/);
    const loesungen = schritte.map((s) => s.tipps[2].slice(LOESUNG.length));
    for (const w of episode7Werkzeuge) expect(loesungen).not.toContain(w.beispiel);
  });
});
