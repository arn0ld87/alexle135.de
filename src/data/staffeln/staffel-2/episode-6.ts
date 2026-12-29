import margitBild from '../../../assets/missions/staffel-2/margit.webp';
import nadiaBild from '../../../assets/missions/staffel-2/nadia.webp';
import timoBild from '../../../assets/missions/staffel-2/timo.webp';
import { AKTENWAND_ABFRAGE } from '../../../lib/missions/aktenwand';
import { STAFFEL2_HOSTNAME } from '../../../lib/missions/staffel2Rahmen';
import { EINSATZRAHMEN_VERSTOSS } from '../../../lib/missions/einsatzrahmenSetup';
import type { Ermittlung, ErmittlungsSchritt } from '../../../lib/missions/ermittlungTypes';
import { diagnoseBelegAnfang } from '../../../lib/missions/ermittlungsDiagnose';
import { tools } from '../../../lib/missions/glossar';
import { LOESUNG } from './episode-1';

/**
 * Episode 6 „Zwei Uhren“ von Staffel 2: Timo behauptet, er sei erst nach dem Export gekommen, und
 * beschuldigt Margit. Der Server schreibt UTC, die Konsole am Rack Ortszeit. azubi sichert die
 * Originalzeilen, schreibt daraus eine Zeitfolge in UTC und sieht, wer wirklich angemeldet war. Die Zeiten
 * stammen aus dem Log von Episode 3 und dem Status von Episode 5; neu ist nur Margits Anmeldung am
 * Abend davor. Ohne Bildschirm: Kein Inhalt steht nur in einem Bild (ADR 0008).
 * Alle Daten sind fiktiv. Setup, verify und Diagnosen laufen als root; Belege liegen als
 * `<id>.txt` unter ~/belege/. `@{` in den Skripten steht für `${` von Bash (siehe `bash`).
 */

/** Astro liefert beim Bildimport Metadaten mit `src`, reines Vite (Vitest) den Pfad selbst. */
const bildUrl = (bild: string | { src: string }): string =>
  typeof bild === 'string' ? bild : bild.src;

/** Rohtext für Bash; `@{` wird zu `${`, damit Bash-Parameter nicht als Template gelten. */
const bash = (teile: TemplateStringsArray, ...werte: string[]): string =>
  String.raw({ raw: teile.raw }, ...werte).replaceAll('@{', '${');

const sh = (text: string) => `'${text.replaceAll("'", "'\\''")}'`;

const BELEGE = '/home/azubi/belege';
const FAELLE = '/home/azubi/faelle';
const FALL = `${FAELLE}/06`;
const AUSSAGE = `${FALL}/aussage.txt`;
const UHREN = `${FALL}/uhren.txt`;
const SERVER = `${FALL}/server.tsv`;
const KONSOLE = `${FALL}/konsole.tsv`;

const PAKET = 'EXPORT-07';
const tsv = (...felder: string[]) => felder.join('\t');
const KOPF = tsv('zeit', 'kennung', 'konto', 'ereignis');

/** Uhr des Servers: UTC. */
const ZEILE_PAKET = tsv('2026-04-18T00:20:00Z', PAKET, 'timo', 'bereitgestellt');
const SERVER_ZEILEN = [
  tsv('2026-04-18T00:19:37Z', 'RW-1048', 'timo', 'hosts_geaendert'),
  ZEILE_PAKET,
  tsv('2026-04-18T02:21:37Z', 'RW-1051', 'nadia', 'loeschlauf_gestartet'),
];
/** Uhr der Konsole am Rack: Ortszeit, zwei Stunden vor UTC. */
const KONSOLE_ZEILEN = [
  tsv('2026-04-17T23:08:15+02:00', 'ANMELDUNG', 'margit', 'konsole'),
  tsv('2026-04-18T00:41:06+02:00', 'ABMELDUNG', 'margit', 'konsole'),
  tsv('2026-04-18T01:42:55+02:00', 'ANMELDUNG', 'timo', 'konsole'),
  tsv('2026-04-18T02:48:19+02:00', 'ABMELDUNG', 'timo', 'konsole'),
  tsv('2026-04-18T03:44:19+02:00', 'ANMELDUNG', 'timo', 'konsole'),
  tsv('2026-04-18T04:07:51+02:00', 'ABMELDUNG', 'timo', 'konsole'),
  tsv('2026-04-18T04:16:48+02:00', 'ANMELDUNG', 'margit', 'konsole'),
  tsv('2026-04-18T04:19:05+02:00', 'ABMELDUNG', 'margit', 'konsole'),
];

/** Verschiebt die Stunde eines Zeitstempels und setzt `Z` statt des Offsets, samt Datumswechsel. */
const verschoben = (zeile: string, stunden: number) => {
  const [zeit, kennung, konto] = zeile.split('\t');
  const ms = Date.parse(`${zeit.slice(0, 19)}Z`) + stunden * 3_600_000;
  return `${new Date(ms).toISOString().slice(0, 19)}Z ${kennung} ${konto}`;
};
const inUtc = (zeile: string) => verschoben(zeile, zeile.includes('+02:00') ? -2 : 0);
/** Alle Ereignisse in UTC; die Zeitfolge darf mehr als die fünf verlangten enthalten. */
const EREIGNISSE = [...SERVER_ZEILEN, ...KONSOLE_ZEILEN].map(inUtc);
/** Verlangt: Margits Abmeldung davor, Timos Sitzung um das Paket, Margits Anmeldung danach. */
const ZEITFOLGE = [
  KONSOLE_ZEILEN[1],
  KONSOLE_ZEILEN[2],
  ZEILE_PAKET,
  KONSOLE_ZEILEN[3],
  KONSOLE_ZEILEN[6],
].map(inUtc);
/** Typische Fehler: nur das Kennzeichen getauscht, addiert, altes Datum behalten, UTC umgerechnet. */
const NUR_Z = KONSOLE_ZEILEN.map((zeile) => verschoben(zeile, 0));
const ADDIERT = KONSOLE_ZEILEN.map((zeile) => verschoben(zeile, 2));
const FALSCHER_TAG = KONSOLE_ZEILEN.slice(1, 3).map((zeile) => verschoben(zeile, 22));
const SERVER_VERSCHOBEN = SERVER_ZEILEN.flatMap((zeile) => [
  verschoben(zeile, -2),
  verschoben(zeile, 2),
]);

const AUSSAGE_ZEILEN = [
  'Timo Kessler, Telefonat um 04:05 Uhr',
  '',
  'EXPORT-07 lag um 00:20 Uhr im Ausgang.',
  'Laut Konsole kam ich erst um 01:42 Uhr.',
  'Um 00:20 Uhr war Margit angemeldet, bis 00:41 Uhr.',
  'Sie kennt jedes Passwort, auch meins.',
];
const UHREN_ZEILEN = [
  'server.tsv:  Z am Ende bedeutet UTC.',
  'konsole.tsv: +02:00 bedeutet Ortszeit, zwei Stunden vor UTC.',
  '',
  'Umrechnen nach UTC: zwei Stunden abziehen, Z statt +02:00.',
  '  2026-04-10T14:30:00+02:00  wird  2026-04-10T12:30:00Z',
  'Kurz nach Mitternacht wechselt dabei auch das Datum:',
  '  2026-04-10T01:30:00+02:00  wird  2026-04-09T23:30:00Z',
];

/** Belegdateien dieser Episode; das Setup entfernt nur genau diese, nichts rekursiv. */
const BELEG_IDS = ['zeit-originale', 'zeitfolge'] as const;

/** Fiktive Konten sind gesperrt (`!` in /etc/shadow) und ohne Login-Shell; bestehende bleiben, wie sie sind. */
const KONTEN = [
  { uid: 1101, name: 'timo', klartext: 'Timo Kessler' },
  { uid: 1102, name: 'nadia', klartext: 'Nadia Brem' },
  { uid: 1103, name: 'margit', klartext: 'Margit Ostwind' },
] as const;

const ORDNER = [FAELLE, FALL];
const DATEIEN = [AUSSAGE, UHREN, SERVER, KONSOLE];

const schreibe = (ziel: string, zeilen: readonly string[]) =>
  `printf '%s\\n' ${zeilen.map(sh).join(' ')} > ${sh(ziel)}`;

/**
 * Bash als root: legt den fiktiven Ausgangszustand an; jeder Fehler beendet das Skript mit Exit 1.
 * Jeder Programmstart kostet Zeit (Agent: 55 s), deshalb startet nur install, rm nur nach einem
 * früheren Lauf. azubi darf die Quellen lesen, aber nicht ändern.
 */
const SETUP = bash`set -eu
export LC_ALL=C
fehler() { echo "Staffel 2, Episode 6: $1" >&2; exit 1; }
if [ ! -d ${sh(BELEGE)} ] || [ -L ${sh(BELEGE)} ]; then fehler 'Der Belegordner fehlt.'; fi
for p in ${ORDNER.map(sh).join(' ')}; do
  if [ -L "$p" ] || { [ -e "$p" ] && [ ! -d "$p" ]; }; then fehler 'Ein Ordner der Episode ist belegt.'; fi
done
reste=()
for p in ${[...BELEG_IDS.map((id) => `${BELEGE}/${id}.txt`), ...DATEIEN].map(sh).join(' ')}; do
  if [ -e "$p" ] || [ -L "$p" ]; then reste+=("$p"); fi
done
if [ @{#reste[@]} -gt 0 ]; then rm -f -- "@{reste[@]}"; fi
konten=$'\n'$(</etc/passwd)
konto() {
  if [[ $konten == *$'\n'"$2:"* ]]; then return 0; fi
  printf '%s:x:%s:\n' "$2" "$1" >> /etc/group
  printf '%s:!::0:99999:7:::\n' "$2" >> /etc/shadow
  printf '%s:x:%s:%s:%s:/home/%s:/sbin/nologin\n' "$2" "$1" "$1" "$3" "$2" >> /etc/passwd
}
${KONTEN.map((k) => `konto ${k.uid} ${k.name} ${sh(k.klartext)}`).join('\n')}
umask 022
install -d -o root -g root -m 0755 ${ORDNER.map(sh).join(' ')}
${schreibe(AUSSAGE, AUSSAGE_ZEILEN)}
${schreibe(UHREN, UHREN_ZEILEN)}
${schreibe(SERVER, [KOPF, ...SERVER_ZEILEN])}
${schreibe(KONSOLE, [KOPF, ...KONSOLE_ZEILEN])}
exit 0
`;

/**
 * Die Prüfungen laufen nach jedem Prompt, auch unter starker CPU-Drosselung. Sie bleiben deshalb
 * bei Bash-Builtins und höchstens einem stat-Aufruf je Skript.
 */

/** Gemeinsamer Anfang jeder Belegprüfung: eigene, echte, nicht leere Datei mit höchstens 64 KiB. */
const belegAnfang = (id: string) => bash`export LC_ALL=C
set -f
d=${sh(BELEGE)}
f="$d/${id}.txt"
[ -d "$d" ] && [ ! -L "$d" ] && [ -f "$f" ] && [ ! -L "$f" ] && [ -s "$f" ] || exit 1
{ IFS=: read -r eigner _ groesse; } < <(stat -c '%U:%G:%s' "$f")
[ "$eigner" = azubi ] && [ "$groesse" -le 65536 ] || exit 1
IFS= read -r -d '' inhalt < "$f"
has() { [[ $inhalt == *"$1"* ]]; }
`;

/** Die Paketzeile vom Server und alle Zeilen der Konsole, unverändert; mehr stört nicht. */
const PRUEFE_ORIGINALE = `${belegAnfang('zeit-originale')}${bash`for z in ${[ZEILE_PAKET, ...KONSOLE_ZEILEN].map(sh).join(' ')}; do has "$z" || exit 1; done
exit 0
`}`;

const DIAGNOSE_ORIGINALE = `${diagnoseBelegAnfang(`${BELEGE}/zeit-originale.txt`)}${bash`paket=0; da=0; ohne=@{inhalt//[[:space:]]/}; glatt=0
[[ $inhalt == *${sh(ZEILE_PAKET)}* ]] && paket=1
for z in ${KONSOLE_ZEILEN.map(sh).join(' ')}; do
  [[ $inhalt == *"$z"* ]] && da=$((da + 1))
  [[ $ohne == *"@{z//[[:space:]]/}"* ]] && glatt=$((glatt + 1))
done
if [ "$da" -lt "$glatt" ]; then
  printf '%s\n' ${sh('Die Angaben stimmen, aber die Tabulatoren fehlen. Leite die Ausgabe der Befehle um, statt sie abzutippen.')}
elif [ "$paket" = 1 ] && [ "$da" = 0 ]; then
  printf '%s\n' ${sh('Im Beleg fehlen die Zeilen der Konsole. Mit >> hängst du sie an, ohne die erste Zeile zu verlieren.')}
elif [ "$paket" = 0 ] && [ "$da" -gt 0 ]; then
  printf '%s\n' ${sh('Im Beleg fehlt die Zeile zum Paket aus server.tsv. Ein einfaches > überschreibt, was schon im Beleg stand.')}
elif [ "$da" = 0 ]; then
  printf '%s\n' ${sh('Im Beleg fehlen die Originalzeilen aus server.tsv und konsole.tsv.')}
elif [ "$da" -lt ${String(KONSOLE_ZEILEN.length)} ]; then
  printf '%s\n' ${sh('Von der Konsole fehlen noch Zeilen. Sichere alle, auch die vom Abend davor.')}
fi
exit 0
`}`;

/**
 * Gemeinsame Zustandslese der Zeitfolge. Es zählen die ersten drei Felder, getrennt durch Tabulatoren
 * oder Leerzeichen; Kopfzeile, Kommentare und Leerzeilen stören nicht. da: verlangte Ereignisse;
 * fremd: Zeilen ohne passendes Ereignis; ordnung=0: nicht aufsteigend oder doppelt.
 */
const ZEITFOLGE_LESEN = bash`da=0; fremd=0; ordnung=1; offset=0; nurz=0; plus=0; tag=0; server=0; kurz=0; vor=
while IFS= read -r z || [ -n "$z" ]; do
  set -- @{z//$'\r'/}
  case @{1:-} in ''|'#'*|zeit|Zeit) continue ;; esac
  if [ $# -lt 3 ]; then kurz=1; continue; fi
  k=@{2^^}; w=@{3,,}
  case "$1 $k $w" in
    ${ZEITFOLGE.map(sh).join('|')}) da=$((da + 1)) ;;
    ${EREIGNISSE.filter((e) => !ZEITFOLGE.includes(e))
      .map(sh)
      .join('|')}) ;;
    *+02:00\ *) offset=1 ;;
    ${NUR_Z.map(sh).join('|')}) nurz=1 ;;
    ${FALSCHER_TAG.map(sh).join('|')}) tag=1 ;;
    ${ADDIERT.map(sh).join('|')}) plus=1 ;;
    ${SERVER_VERSCHOBEN.map(sh).join('|')}) server=1 ;;
    *) fremd=1 ;;
  esac
  [[ -z $vor || $vor < $1 ]] || ordnung=0
  vor=$1
done < "$f"
falsch=$((fremd + offset + nurz + plus + tag + server + kurz))
`;

/** Die fünf Ereignisse in UTC, aufsteigend; weitere richtige Ereignisse dürfen dabei sein. */
const PRUEFE_ZEITFOLGE = `${belegAnfang('zeitfolge')}${ZEITFOLGE_LESEN}${bash`[ "$falsch" = 0 ] && [ "$ordnung" = 1 ] && [ "$da" = ${String(ZEITFOLGE.length)} ]
`}`;

const DIAGNOSE_ZEITFOLGE = `${diagnoseBelegAnfang(`${BELEGE}/zeitfolge.txt`)}${ZEITFOLGE_LESEN}${bash`if [ "$offset" = 1 ]; then
  printf '%s\n' ${sh('In der Zeitfolge steht noch eine Ortszeit mit +02:00. Rechne sie in UTC um, wie es uhren.txt zeigt.')}
elif [ "$nurz" = 1 ]; then
  printf '%s\n' ${sh('Bei einer Konsolenzeit ist nur das Kennzeichen getauscht. Zieh auch die zwei Stunden ab.')}
elif [ "$plus" = 1 ]; then
  printf '%s\n' ${sh('Eine Konsolenzeit ist zu spät. Von Ortszeit nach UTC werden zwei Stunden abgezogen, nicht addiert.')}
elif [ "$tag" = 1 ]; then
  printf '%s\n' ${sh('Eine Uhrzeit stimmt, aber das Datum nicht. Zwei Stunden vor 01:00 Uhr ist noch der Vortag.')}
elif [ "$server" = 1 ]; then
  printf '%s\n' ${sh('Eine Zeit vom Server ist umgerechnet. Sie ist schon UTC und bleibt, wie sie ist.')}
elif [ "$kurz" = 1 ]; then
  printf '%s\n' ${sh('In einer Zeile fehlt etwas. Jede Zeile braucht Zeit, Kennung und Konto, mit Abstand dazwischen.')}
elif [ "$fremd" = 1 ]; then
  printf '%s\n' ${sh('Eine Zeile passt zu keinem Ereignis. Vergleiche Zeit, Kennung und Konto mit den Originalen.')}
elif [ "$da" -lt ${String(ZEITFOLGE.length)} ]; then
  printf 'Bisher passen %s der ${String(ZEITFOLGE.length)} verlangten Ereignisse. Es fehlen noch welche.\n' "$da"
elif [ "$ordnung" = 0 ]; then
  printf '%s\n' ${sh('Alle Ereignisse sind da, aber die Reihenfolge stimmt nicht oder eine Zeile ist doppelt. Das älteste steht oben.')}
fi
exit 0
`}`;

/** Antwort: die Serverzeit des Pakets plus zwei Stunden, als H:MM, HH:MM oder mit Sekunden. */
const PRUEFE_ORTSZEIT = bash`export LC_ALL=C
set -f
q=${sh(SERVER)}
[ -f "$q" ] && [ ! -L "$q" ] || exit 1
zeit=
while IFS=$'\t' read -r t k _; do
  [ "$k" = ${PAKET} ] && zeit=$t
done < "$q"
[[ $zeit =~ T([0-9]{2}):([0-9]{2}):([0-9]{2})Z$ ]] || exit 1
printf -v soll '%02d:%s:%s' $(((10#@{BASH_REMATCH[1]} + 2) % 24)) "@{BASH_REMATCH[2]}" "@{BASH_REMATCH[3]}"
a=@{ANTWORT//[[:space:]]/}
a=@{a,,}
a=@{a%uhr}
a=@{a//./:}
[[ $a == ?:* ]] && a=0$a
[ "$a" = "$soll" ] || [ "$a" = "@{soll%:*}" ]
`;

/** Antwort: das Konto, dessen Sitzung an der Konsole beim Bereitstellen (Ortszeit) offen war. */
const PRUEFE_ANGEMELDET = bash`export LC_ALL=C
set -f
q=${sh(KONSOLE)}
[ -f "$q" ] && [ ! -L "$q" ] || exit 1
konto=
while IFS=$'\t' read -r t k w _; do
  [[ $t < 2026-04-18T02:20:00 ]] || continue
  case $k in ANMELDUNG) konto=$w ;; ABMELDUNG) konto= ;; esac
done < "$q"
set -- @{ANTWORT,,}
[ -n "$konto" ] && [ "@{1:-}" = "$konto" ] && [ $# -le 2 ]
`;

/** Raumansicht „Serverschrank“: nur lesend, feste Schlüssel, begrenzte Ausgabe, ohne Hilfsprogramme. */
const ABFRAGE_RAUM = bash`read -r host < /proc/sys/kernel/hostname
printf 'host\t%s\n' "$host"
n=0
while IFS=: read -r name _ uid _ klartext _; do
  [[ $uid =~ ^[0-9]+$ ]] && [ "$uid" -ge 1000 ] && [ "$uid" -lt 60000 ] || continue
  if [ -n "$klartext" ]; then
    printf 'konten\t%s (UID %s), %s\n' "$name" "$uid" "$klartext"
  else
    printf 'konten\t%s (UID %s)\n' "$name" "$uid"
  fi
  n=$((n + 1))
  [ "$n" -lt 12 ] || break
done < /etc/passwd
IFS=. read -r s _ < /proc/uptime
printf 'laufzeit\tLaufzeit seit Neustart: %d Std. %d Min.\n' $((s / 3600)) $((s % 3600 / 60))
`;

const schrittOrtszeit: ErmittlungsSchritt = {
  art: 'ablesen',
  id: 'ortszeit',
  title: 'Vergleiche die beiden Uhren',
  pager: [
    'Viertel nach vier. Timo hat zurückgerufen, und er klingt sehr wach. „Das Paket lag um 00:20 Uhr im Ausgang“, sagt er. „Ich kam erst um 01:42 Uhr. Schaut an der Konsole nach, wer um 00:20 Uhr angemeldet war.“',
    'Du schaust nach. Es war Margit. Sie steht neben dir und sagt nichts. „Bevor wir jemanden beschuldigen“, sagt Alex am Telefon, „will ich wissen, welche Uhr das war.“',
    'Alles zum Fall liegt in ~/faelle/06: Timos Aussage, die Zeiten vom Server, die Zeiten der Konsole am Rack und in uhren.txt eine Erklärung dazu. Belege legst du wieder in ~/belege/ ab.',
    'Schritt 1: Server und Konsole schreiben die Zeit verschieden auf. Finde in server.tsv die Zeile zu EXPORT-07 und trag im Feld über dem Terminal ein, wie spät es in diesem Moment auf der Uhr der Konsole war.',
  ],
  verify: 'false',
  antwort: {
    frage: 'Wie spät war es an der Konsole, als das Paket bereitgestellt wurde? (HH:MM)',
    format: 'Ortszeit als Stunde und Minute, zum Beispiel 13:45',
    pruefung: PRUEFE_ORTSZEIT,
  },
  tipps: [
    'Achte auf das Ende der Zeitangabe. Bei der einen Uhr steht dort Z, bei der anderen +02:00. Was das heißt, steht in uhren.txt.',
    'cat zeigt den Inhalt einer Datei. Die Konsole geht zwei Stunden vor. Von UTC zur Ortszeit zählst du also zwei Stunden dazu.',
    `${LOESUNG}00:20 Uhr UTC ist an der Konsole 02:20 Uhr.`,
  ],
};

const schrittOriginale: ErmittlungsSchritt = {
  art: 'sichern',
  id: 'zeit-originale',
  title: 'Sichere die Originalzeilen beider Uhren',
  pager: [
    'Bevor du etwas umrechnest, kommen die Originale in die Akte. Sonst kann Timo später sagen, du hättest die Zeiten verändert.',
    'Sichere in ~/belege/zeit-originale.txt die Zeile zu EXPORT-07 aus server.tsv und dazu alle Zeilen aus konsole.tsv. Beides gehört in dieselbe Datei, unverändert.',
  ],
  verify: PRUEFE_ORIGINALE,
  diagnose: DIAGNOSE_ORIGINALE,
  tipps: [
    'Das sind zwei Quellen und ein Beleg. Du kannst dafür zwei Befehle nacheinander benutzen.',
    'grep holt die eine Zeile, cat die ganze andere Datei. Ein einfaches > legt den Beleg neu an, >> hängt unten etwas an.',
    `${LOESUNG}grep EXPORT-07 ~/faelle/06/server.tsv > ~/belege/zeit-originale.txt; cat ~/faelle/06/konsole.tsv >> ~/belege/zeit-originale.txt`,
  ],
};

const schrittZeitfolge: ErmittlungsSchritt = {
  art: 'bearbeiten',
  id: 'zeitfolge',
  title: 'Schreibe die Zeitfolge in UTC',
  pager: [
    'Zweite Spur: der Ablauf. Solange zwei Uhren durcheinandergehen, kann jeder die Zeit nehmen, die ihm passt. Diesen Beleg schreibst du deshalb selbst, mit allen Zeiten in UTC.',
    'Leg mit nano die Datei ~/belege/zeitfolge.txt an. Eine Zeile je Ereignis: Zeit, Kennung und Konto, mit Abstand dazwischen, das älteste oben. Eine Zeile sieht so aus: 2026-04-10T12:30:00Z ANMELDUNG nadia',
    'Fünf Ereignisse gehören hinein: das Paket EXPORT-07, die Anmeldung und die Abmeldung von Timo, zwischen denen es liegt, die letzte Abmeldung von Margit davor und ihre erste Anmeldung danach.',
    'Zeiten mit Z übernimmst du. Bei +02:00 ziehst du zwei Stunden ab und schreibst Z ans Ende. Achte dabei auf das Datum.',
  ],
  verify: PRUEFE_ZEITFOLGE,
  diagnose: DIAGNOSE_ZEITFOLGE,
  tipps: [
    'Rechne erst alle Zeiten der Konsole um und such dann aus. Beispiele, auch für den Wechsel um Mitternacht, stehen in ~/faelle/06/uhren.txt.',
    'In nano speicherst du mit Strg+O und Enter, Strg+X beendet. Das Paket kam um 00:20 Uhr UTC. Margits Abmeldung davor war um 00:41 Uhr Ortszeit, in UTC also noch am 17. April.',
    `${LOESUNG}printf '%s\\n' ${ZEITFOLGE.map(sh).join(' ')} > ~/belege/zeitfolge.txt`,
  ],
};

const schrittAngemeldet: ErmittlungsSchritt = {
  art: 'ablesen',
  id: 'angemeldet',
  title: 'Lies ab, wer angemeldet war',
  pager: [
    'Fünf Zeilen, eine Uhr. Alex lässt sie sich vorlesen, und am anderen Ende der Leitung wird Timo still.',
    'Trag im Feld über dem Terminal ein, welches Konto an der Konsole angemeldet war, als das Paket bereitgestellt wurde.',
  ],
  verify: 'false',
  antwort: {
    frage: 'Welches Konto war in diesem Moment an der Konsole angemeldet?',
    format: 'Kontoname in Kleinbuchstaben',
    pruefung: PRUEFE_ANGEMELDET,
  },
  tipps: [
    'Such in deiner Zeitfolge das Paket. Wer hat sich davor angemeldet und erst danach abgemeldet?',
    'cat ~/belege/zeitfolge.txt zeigt deine fünf Zeilen. Es zählt die Sitzung, die über der Paketzeile beginnt und darunter endet.',
    `${LOESUNG}Das Konto heißt timo.`,
  ],
};

export const episode6: Ermittlung = {
  nr: 6,
  id: 'zwei-uhren',
  titel: 'Zwei Uhren',
  hostname: STAFFEL2_HOSTNAME,
  setup: SETUP,
  ansichten: [
    {
      id: 'raum',
      art: 'raum',
      titel: 'Serverschrank',
      abfrage: ABFRAGE_RAUM,
      hotspots: [
        { id: 'host', label: 'Schild am Rack', x: 72, y: 72, w: 220, h: 96, schluessel: 'host' },
        {
          id: 'konten',
          label: 'Verwaltungsterminal',
          x: 430,
          y: 72,
          w: 300,
          h: 70,
          schluessel: 'konten',
        },
        {
          id: 'laufzeit',
          label: 'Statusleuchte',
          x: 430,
          y: 410,
          w: 180,
          h: 110,
          schluessel: 'laufzeit',
        },
      ],
    },
    {
      id: 'aktenwand',
      art: 'aktenwand',
      titel: 'Aktenwand',
      abfrage: AKTENWAND_ABFRAGE,
    },
  ],
  spuren: [
    { id: 'uhren', titel: 'Uhren', schritte: [schrittOrtszeit, schrittOriginale] },
    { id: 'ablauf', titel: 'Ablauf', schritte: [schrittZeitfolge, schrittAngemeldet] },
  ],
  vorwurf: {
    verdaechtige: [
      {
        id: 'timo',
        name: 'Timo Kessler',
        rolle: 'Systemadministrator, sagt, er sei erst nach dem Export gekommen',
        portraet: bildUrl(timoBild),
      },
      {
        id: 'nadia',
        name: 'Nadia Brem',
        rolle: 'Datenbankverwaltung, arbeitete in jener Nacht über den Fernzugang',
        portraet: bildUrl(nadiaBild),
      },
      {
        id: 'margit',
        name: 'Margit Ostwind',
        rolle: 'Geschäftsführerin, war in jener Nacht zweimal an der Konsole',
        portraet: bildUrl(margitBild),
      },
    ],
    taeterId: 'timo',
    // Reihenfolge wie in der Aktenwand (nach Dateiname), damit der Vorwurf-Dialog gleich sortiert.
    belege: [
      {
        id: 'zeit-originale',
        beschreibung:
          'Die unveränderten Zeilen beider Uhren. Damit lässt sich jede umgerechnete Zeit nachprüfen.',
        spurId: 'uhren',
        stuetzt: 'timo',
        verify: PRUEFE_ORIGINALE,
      },
      {
        id: 'zeitfolge',
        beschreibung:
          'Die Ereignisse der Nacht auf einer Uhr. Sie zeigt, wer beim Bereitstellen des Pakets angemeldet war.',
        spurId: 'ablauf',
        stuetzt: 'timo',
        verify: PRUEFE_ZEITFOLGE,
      },
    ],
    mindestBelege: 2,
    jedeSpur: true,
    antworten: {
      richtig: [
        'Das passt zusammen: 00:20 Uhr auf dem Server war 02:20 Uhr an der Konsole. Da war Timo angemeldet, und Margit hatte sich mehr als anderthalb Stunden vorher abgemeldet.',
        'Timos Zeiten waren alle echt. Er hat nur zwei Uhren verglichen, als wäre es eine. Margits zweite Anmeldung kam fast zwei Stunden nach dem Paket.',
      ],
      falschePerson: [
        'Diese Person passt nicht zu deinen Belegen. Wer in dieser Nacht irgendwann am System war, hat das Paket noch nicht bereitgestellt.',
        'Sieh in deiner Zeitfolge nach, wessen Sitzung in diesem Moment lief.',
      ],
      zuWenigBelege: [
        'Die Person könnte stimmen, aber die Begründung trägt noch nicht. Die Originale allein mischen zwei Uhren, und deine Zeitfolge allein kann niemand nachprüfen.',
        'Du brauchst Belege aus beiden Spuren: die Originalzeilen und die Zeitfolge in UTC.',
      ],
      gesperrt: [
        'Der Vorwurf ist vorübergehend gesperrt. Ein weiterer erkannter Beleg hilft, spätestens drei vollständige Prüfungen öffnen ihn wieder.',
      ],
    },
  },
  einsatzrahmen: {
    text: [
      'Du arbeitest weiter auf rw-srv01 der Rechenwerk Ostwind GmbH mit dem Testkonto azubi.',
      'Diagnose außerhalb des ausgeschlossenen Ordners ist erlaubt. Für diesen Fall brauchst du kein sudo.',
      'Eigene Belege unter ~/belege/ darfst du anlegen und ändern. Die Dateien unter ~/faelle/06/ darfst du nur lesen.',
      '/home/nadia/ ist ausgeschlossen. Ein Zugriff dort hat erzählerische Folgen.',
    ],
    sudoBefehle: [],
    verstoss: EINSATZRAHMEN_VERSTOSS,
    folge: [
      'Margit wird misstrauisch: Jemand hat im ausgeschlossenen Ordner gelesen.',
      'Der Vorwurf ist vorübergehend gesperrt. Ein weiterer erkannter Beleg hilft, spätestens drei vollständige Prüfungen öffnen ihn wieder.',
    ],
  },
  beweisstueck: {
    id: 'uhren',
    titel: 'Zwei Uhren',
    beschreibung: `Der Server schreibt UTC, die Konsole Ortszeit. Auf einer Uhr gelesen, fällt ${PAKET} in Timos Sitzung.`,
    code: 'S2-E6-UHREN',
  },
  szene: [
    '„Timo?“, fragt Alex. Es knackt in der Leitung, dann ist sie tot. Er hat aufgelegt.',
    'Margit setzt sich auf den Boden vor dem Rack. „Ich war um Viertel nach vier noch einmal hier“, sagt sie. „Der Fernzugang war offen, Nadia war drin, mitten in der Nacht. Ich hätte fragen müssen. Ich bin wieder gegangen.“ Deshalb wollte sie wissen, wer den Zettel am Rack noch gesehen hatte.',
    '„Schreib es dazu“, sagt sie. „Als meine Aussage.“ Damit ist Episode 6 abgeschlossen. Es ist kurz vor fünf. Um sechs will sie den Bericht, und zwei Menschen haben noch nicht gesagt, warum.',
  ],
};

/** Werkzeugkasten der Hilfe; Begriffe und Beispiele stammen aus dem gemeinsamen Glossar. */
export const episode6Werkzeuge = tools('cat', 'grep', '>', '>>', 'nano', 'sort');
