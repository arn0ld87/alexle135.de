// @vitest-environment node
// Episode 4 „Der falsche Anhang“ ohne VM: Struktur, ADR 0009, Bildbeleg, Skript-Syntax, Verkettung.
// Die echte Gastprobe steht in staffel2Episode4.vm.test.ts (nur mit MISSION_VM=1).
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { abfrageSkript } from '../../lib/missions/abfrage';
import { AKTENWAND_ABFRAGE } from '../../lib/missions/aktenwand';
import { EINSATZRAHMEN_VERSTOSS } from '../../lib/missions/einsatzrahmenSetup';
import {
  ANTWORT_MUSTER,
  buendelSkript,
  offenePruefungen,
  pruefeDaten,
  pruefeVorwurf,
  startZustand,
} from '../../lib/missions/ermittlung';
import { LOESUNG } from '../staffeln/staffel-2/episode-1';
import { episode3 } from '../staffeln/staffel-2/episode-3';
import { episode4, episode4Werkzeuge } from '../staffeln/staffel-2/episode-4';
import { FREIGABE_PNG } from '../staffeln/staffel-2/episode-4-freigabe';
import { staffel2Episoden, waehleEpisode, weiterZurNaechsten } from '../staffeln/staffel-2';

const schritte = episode4.spuren.flatMap((spur) => spur.schritte);
const schritt = (id: string) => schritte.find((s) => s.id === id)!;

const bashN = (text: string) => {
  const ergebnis = spawnSync('bash', ['-n'], { input: text, encoding: 'utf8' });
  return { status: ergebnis.status, fehler: ergebnis.stderr };
};

const skripte: [string, string][] = [
  ['setup', episode4.setup],
  ...episode4.ansichten.map((a): [string, string] => [`Ansicht ${a.id}`, abfrageSkript(a.abfrage)]),
  ...schritte.flatMap((s): [string, string][] => [
    [`Schritt ${s.id}`, s.verify],
    ...(s.diagnose ? [[`Diagnose ${s.id}`, s.diagnose] as [string, string]] : []),
    ...(s.antwort ? [[`Antwort ${s.id}`, s.antwort.pruefung] as [string, string]] : []),
  ]),
  ...episode4.vorwurf.belege.map((b): [string, string] => [`Beleg ${b.id}`, b.verify]),
];

describe('Staffel 2, Episode 4 „Der falsche Anhang“', () => {
  it('ist ein gültiger Datensatz mit Bildschirm und den vereinbarten Kerndaten', () => {
    expect(pruefeDaten(episode4)).toEqual([]);
    expect(episode4.nr).toBe(4);
    expect(episode4.id).toBe('falscher-anhang');
    expect(episode4.titel).toBe('Der falsche Anhang');
    expect(episode4.bildschirm).toBe(true);
    expect(episode4.vorwurf.taeterId).toBe('timo');
    expect(episode4.vorwurf.mindestBelege).toBe(2);
    expect(episode4.vorwurf.jedeSpur).toBe(true);
    expect(episode4.beweisstueck.code).toBe('S2-E4-ANHANG');
  });

  it('führt durch zwei Spuren mit Ablesen, Sichern und Bearbeiten', () => {
    expect(
      Object.fromEntries(
        episode4.spuren.map((s) => [s.id, s.schritte.map((x) => `${x.id}:${x.art}`)])
      )
    ).toEqual({
      freigabe: ['freigabe-id:ablesen', 'anhang-kopf:sichern'],
      vorlage: [
        'zusatzfelder:ablesen',
        'anhang-audit:sichern',
        'vorlage-konto:ablesen',
        'vorlage-spalten:bearbeiten',
      ],
    });
    expect(schritte.filter((s) => s.diagnose).map((s) => s.id)).toEqual([
      'anhang-kopf',
      'anhang-audit',
      'vorlage-spalten',
    ]);
  });

  it('bringt die Freigabe als reines Pixelbild mit und rendert nichts im Gast', () => {
    const png = Buffer.from(FREIGABE_PNG, 'base64');
    expect(png.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    for (const chunk of ['tEXt', 'zTXt', 'iTXt', 'eXIf']) expect(png.includes(chunk)).toBe(false);
    expect(episode4.setup).toContain(FREIGABE_PNG);
    expect(episode4.setup).not.toMatch(/bildbeleg|pango-view/);
  });

  it('nennt Kennung, Spalten und Konto weder im Pager noch vor der dritten Tippstufe', () => {
    for (const s of schritte) {
      const offen = [s.title, ...s.pager, ...s.tipps.slice(0, 2), s.antwort?.frage].join(' ');
      expect(offen, s.id).not.toMatch(/3074|kunden_ref|kontakt|sensor_id|timo\b|Timo/);
      expect(s.tipps[2].startsWith(LOESUNG), s.id).toBe(true);
    }
    // Die Aktenwand zeigt die Belegtexte, bevor nach Spalten und Konto gefragt wird.
    const belegtexte = episode4.vorwurf.belege.map((b) => b.beschreibung).join(' ');
    expect(belegtexte).not.toMatch(/kunden_ref|Timo/);
    // Auch Diagnosen verraten nichts davon als Meldung.
    for (const s of schritte.filter((x) => x.diagnose)) {
      const meldungen = [...s.diagnose!.matchAll(/printf '%s\\n' '([^\n]*)'$/gm)].map((m) => m[1]);
      expect(meldungen.length, s.id).toBeGreaterThanOrEqual(3);
      expect(meldungen.join(' '), s.id).not.toMatch(/3074|kunden_ref|kontakt|[Tt]imo/);
    }
  });

  it('fragt nur nach Antworten, die das Antwortfeld auch annimmt', () => {
    for (const antwort of ['RW-3074', 'kunden_ref,kontakt', 'kontakt, kunden_ref', 'timo']) {
      expect(ANTWORT_MUSTER.test(antwort), antwort).toBe(true);
    }
    expect(ANTWORT_MUSTER.test('$(id)')).toBe(false);
  });

  it('führt im Verlauf mehrere Freigaben, damit die Kennung vom Ausdruck zählt', () => {
    const zeilen = [...episode4.setup.matchAll(/'(RW-\d{4}\t[a-z]+\t[a-z_]+)'/g)].map((m) => m[1]);
    expect(zeilen).toHaveLength(6);
    expect(zeilen.filter((z) => z.endsWith('\tfreigabe_messwerte'))).toHaveLength(3);
    expect(zeilen.filter((z) => z.startsWith('RW-3074\t'))).toEqual([
      'RW-3074\tmargit\tfreigabe_messwerte',
      'RW-3074\ttimo\texportvorlage_erweitert',
    ]);
  });

  it('prüft Schritt und Beleg gleich und übernimmt Aktenwand, Verstoß und sudo-Rahmen', () => {
    for (const beleg of episode4.vorwurf.belege) {
      expect(beleg.stuetzt).toBe('timo');
      expect(beleg.verify).toBe(schritt(beleg.id).verify);
      expect(schritt(beleg.id).pager.join(' ')).toContain(`~/belege/${beleg.id}.txt`);
    }
    expect(episode4.ansichten.find((a) => a.art === 'aktenwand')?.abfrage).toBe(AKTENWAND_ABFRAGE);
    expect(episode4.einsatzrahmen.verstoss).toBe(EINSATZRAHMEN_VERSTOSS);
    expect(episode4.einsatzrahmen.sudoBefehle).toEqual([]);
  });

  it.each(skripte)('ist syntaktisch gültiges Bash: %s', (_name, text) => {
    expect(bashN(text)).toEqual({ status: 0, fehler: '' });
    expect(text).not.toContain('@{');
  });

  it('bündelt die Startprüfungen und startet im Setup nur wenige Programme', () => {
    const pruefungen = offenePruefungen(episode4, startZustand());
    expect(pruefungen.map((p) => p.id)).toEqual([
      's.freigabe.freigabe-id',
      's.vorlage.zusatzfelder',
      'b.anhang-audit',
      'b.anhang-kopf',
      'e.verstoss',
    ]);
    expect(bashN(buendelSkript(pruefungen)).status).toBe(0);
    expect(episode4.setup.startsWith('set -eu')).toBe(true);
    expect(episode4.setup).not.toMatch(/sudoers|NOPASSWD|rm -rf/);
    // Ein Programmstart kostet auf langsamen Geräten mehrere Sekunden (Agent: 55 s).
    const ohneBild = episode4.setup.replace(FREIGABE_PNG, '');
    expect(ohneBild.match(/^(?:install|base64|chown) /gm)).toHaveLength(3);
    expect(ohneBild).not.toMatch(/mktemp|touch |sleep |adduser|stat |^rm /m);
  });

  it('schließt erst, wenn auch die Vorlage stimmt', () => {
    const belege = ['anhang-audit', 'anhang-kopf'];
    const vorwurf = { verdaechtigeId: 'timo', belegIds: belege };
    const stand = { ...startZustand(), belegeErkannt: belege };
    const offen = pruefeVorwurf(
      episode4,
      { ...stand, erledigt: { freigabe: 2, vorlage: 3 } },
      vorwurf
    );
    expect(offen.ergebnis).toBe('richtig-offen');
    expect(offen.antwort.join(' ')).toContain('Stelle die Exportvorlage richtig');
    const fertig = pruefeVorwurf(
      episode4,
      { ...stand, erledigt: { freigabe: 2, vorlage: 4 } },
      vorwurf
    );
    expect(fertig.ergebnis).toBe('richtig');
    expect(fertig.zustand.geloest).toBe(true);
  });

  it('ist registriert; Episode 3 führt hierher', () => {
    const eintrag = staffel2Episoden.find((e) => e.ermittlung.nr === 4);
    expect(eintrag?.ermittlung).toBe(episode4);
    expect(eintrag?.werkzeuge).toBe(episode4Werkzeuge);
    expect(waehleEpisode('4').ermittlung).toBe(episode4);
    expect(weiterZurNaechsten(episode3)?.text).toBe('Weiter zu Episode 4');
    const loesungen = schritte.map((s) => s.tipps[2].slice(LOESUNG.length));
    for (const w of episode4Werkzeuge) expect(loesungen).not.toContain(w.beispiel);
  });
});
