import { FREIGABE_PNG } from './episode-4-freigabe';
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
 * Episode 4 „Der falsche Anhang“ von Staffel 2, die zweite Episode mit Bildschirm (ADR 0008):
 * Margit hat einen Export nur für Messwerte freigegeben. Ihr Ausdruck liegt als Bildbeleg im
 * Fallordner. Der Entwurf des Exports hat zwei Spalten mehr, und der Änderungsverlauf zeigt unter
 * derselben Kennung, dass Timo die Vorlage erweitert hat. Zum Schluss stellt azubi die
 * Exportvorlage auf die freigegebenen Spalten zurück; Entwurf und Verlauf bleiben unberührt.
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
const FALL = `${FAELLE}/04`;
const FREIGABE = `${FALL}/freigabe.png`;
const ENTWURF = `${FALL}/entwurf.tsv`;
const VERLAUF = `${FALL}/aenderungen.tsv`;
/** Einzige Datei der Episode, die azubi ändern soll; eigener Ordner, damit auch `sed -i` geht. */
const VORLAGE_ORDNER = `${FALL}/vorlage`;
const VORLAGE = `${VORLAGE_ORDNER}/export.conf`;
const SICHERUNG = `${FALL}/export.conf.sicherung`;

const KENNUNG = 'RW-3074';
const ZAHL = KENNUNG.slice(3);
const ERLAUBT = ['sensor_id', 'temperatur_c', 'zeit_utc'];
const ZUSATZ = ['kunden_ref', 'kontakt'];
const ERWEITERT = 'exportvorlage_erweitert';

const tsv = (...felder: string[]) => felder.join('\t');
const KOPF = tsv(...ERLAUBT, ...ZUSATZ);
const DATEN = [
  tsv('OST-14', '22.4', '2026-04-18T00:00:00Z', 'DEMO-07', 'probe@example.invalid'),
  tsv('OST-15', '21.9', '2026-04-18T00:00:00Z', 'DEMO-11', 'muster@example.invalid'),
];
const ZEILE_FREIGABE = tsv(KENNUNG, 'margit', 'freigabe_messwerte');
const ZEILE_ERWEITERT = tsv(KENNUNG, 'timo', ERWEITERT);
/** Drei Freigaben für Messwerte: Welche gemeint ist, steht nur auf dem Ausdruck. */
const VERLAUF_ANDERE = [
  tsv('RW-3068', 'margit', 'freigabe_messwerte'),
  tsv('RW-3068', 'nadia', 'exportvorlage_angelegt'),
  tsv('RW-3081', 'margit', 'freigabe_messwerte'),
  tsv('RW-3081', 'nadia', 'exportvorlage_gelesen'),
];
const VERLAUF_ZEILEN = [
  tsv('kennung', 'konto', 'aktion'),
  ...VERLAUF_ANDERE.slice(0, 2),
  ZEILE_FREIGABE,
  ZEILE_ERWEITERT,
  ...VERLAUF_ANDERE.slice(2),
];
const VORLAGE_ZEILEN = [
  '# Vorlage fuer den naechtlichen Export (fiktive Uebungsdaten)',
  'name=messwerte-nacht',
  'trennzeichen=tab',
  `spalten=${[...ERLAUBT, ...ZUSATZ].join(',')}`,
];

/** Belegdateien dieser Episode; das Setup entfernt nur genau diese, nichts rekursiv. */
const BELEG_IDS = ['anhang-kopf', 'anhang-audit'] as const;

/** Fiktive Konten sind gesperrt (`!` in /etc/shadow) und ohne Login-Shell; bestehende bleiben, wie sie sind. */
const KONTEN = [
  { uid: 1101, name: 'timo', klartext: 'Timo Kessler' },
  { uid: 1102, name: 'nadia', klartext: 'Nadia Brem' },
  { uid: 1103, name: 'margit', klartext: 'Margit Ostwind' },
] as const;

const ORDNER = [FAELLE, FALL, VORLAGE_ORDNER];
const DATEIEN = [FREIGABE, ENTWURF, VERLAUF, SICHERUNG, VORLAGE];

const schreibe = (ziel: string, zeilen: readonly string[]) =>
  `printf '%s\\n' ${zeilen.map(sh).join(' ')} > ${sh(ziel)}`;

/**
 * Im Bildschirm-Image sucht die Taskleiste tint2 endlos nach zwei fehlenden Symbolen ihrer Starter
 * und nimmt dem Gast über die Hälfte der CPU, auch solange niemand den Bildschirm öffnet. Vom
 * Vorwärmen hängt außerdem ein mousepad im Beenden. Ohne die Starter ist die Leiste ruhig, und jede
 * Prüfung läuft mehr als doppelt so schnell. Auf SIGTERM hört die suchende Leiste nicht, daher -9.
 * Die Programme stehen weiter im Menü (Rechtsklick). Entfällt, sobald das Image die Symbole hat.
 */
const LEISTE = '/etc/xdg/tint2/tint2rc';
const LEISTE_ANHALTEN = bash`leiste=
if [ -f ${LEISTE} ] && [[ $(<${LEISTE}) == *launcher_item_app* ]]; then
  ruhig=
  while IFS= read -r z; do
    case $z in
      launcher_item_app*) continue ;;
      panel_items*) z=@{z//L/} ;;
    esac
    ruhig+=$z$'\n'
  done < ${LEISTE}
  printf %s "$ruhig" > ${LEISTE}
  for p in /proc/[0-9]*/comm; do
    read -r name < "$p" 2>/dev/null || continue
    pid=@{p#/proc/}
    pid=@{pid%/comm}
    case $name in
      tint2) if kill -9 "$pid" 2>/dev/null; then leiste=1; fi ;;
      mousepad) kill -9 "$pid" 2>/dev/null || true ;;
    esac
  done
fi
`;
const LEISTE_STARTEN = bash`if [ -n "$leiste" ]; then
  DISPLAY=:0 setsid su -s /bin/sh azubi -c 'exec tint2' </dev/null >/dev/null 2>&1 &
fi
`;

/**
 * Bash als root: legt den fiktiven Ausgangszustand an; jeder Fehler beendet das Skript mit Exit 1.
 * Ein Programmstart kostet auf langsamen Geräten mehrere Sekunden, der Agent bricht nach 55 s ab.
 * Deshalb starten hier nur install, base64 und chown (rm nur nach einem früheren Lauf); Dateien und
 * Konten schreiben Bash-Builtins. Dreimal `adduser` wäre länger als der ganze Rest.
 */
const SETUP = bash`set -eu
export LC_ALL=C
fehler() { echo "Staffel 2, Episode 4: $1" >&2; exit 1; }
if [ ! -d ${sh(BELEGE)} ] || [ -L ${sh(BELEGE)} ]; then fehler 'Der Belegordner fehlt.'; fi
for p in ${ORDNER.map(sh).join(' ')}; do
  if [ -L "$p" ] || { [ -e "$p" ] && [ ! -d "$p" ]; }; then fehler 'Ein Ordner der Episode ist belegt.'; fi
done
${LEISTE_ANHALTEN}reste=()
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
${schreibe(ENTWURF, [KOPF, ...DATEN])}
${schreibe(VERLAUF, VERLAUF_ZEILEN)}
${schreibe(SICHERUNG, VORLAGE_ZEILEN)}
${schreibe(VORLAGE, VORLAGE_ZEILEN)}
base64 -d > ${sh(FREIGABE)} <<'EOF'
${FREIGABE_PNG}
EOF
chown azubi:azubi ${sh(VORLAGE_ORDNER)} ${sh(VORLAGE)}
[ -s ${sh(FREIGABE)} ] || fehler 'Das Bild der Freigabe ist leer.'
${LEISTE_STARTEN}exit 0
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

/** Die Kopfzeile des Entwurfs unverändert, keine Datenzeile daraus. */
const PRUEFE_KOPF = `${belegAnfang('anhang-kopf')}${bash`has ${sh(KOPF)} || exit 1
for z in ${DATEN.map(sh).join(' ')}; do has "$z" && exit 1; done
exit 0
`}`;

/** Beide Zeilen zur Freigabe, keine Zeile einer anderen Kennung; die Kopfzeile stört nicht. */
const PRUEFE_AUDIT = `${belegAnfang('anhang-audit')}${bash`has ${sh(ZEILE_FREIGABE)} && has ${sh(ZEILE_ERWEITERT)} || exit 1
for z in ${VERLAUF_ANDERE.map(sh).join(' ')}; do has "$z" && exit 1; done
exit 0
`}`;

const DIAGNOSE_KOPF = `${diagnoseBelegAnfang(`${BELEGE}/anhang-kopf.txt`)}${bash`daten=
for z in ${DATEN.map(sh).join(' ')}; do [[ $inhalt == *"$z"* ]] && daten=1; done
ohne=@{inhalt//[[:space:]]/}
if [[ $inhalt == *${sh(KOPF)}* ]]; then
  [ -n "$daten" ] && printf '%s\n' ${sh('Im Beleg stehen auch Datenzeilen aus der Tabelle. Sichere nur die erste Zeile.')}
elif [[ $ohne == *${sh(KOPF.replaceAll('\t', ''))}* ]]; then
  printf '%s\n' ${sh('Die Spalten stimmen, aber die Tabulatoren dazwischen fehlen. Leite die Ausgabe des Befehls um, statt sie abzutippen.')}
else
  printf '%s\n' ${sh('Im Beleg fehlt die Kopfzeile des Entwurfs. Sie ist die erste Zeile von entwurf.tsv.')}
fi
exit 0
`}`;

const DIAGNOSE_AUDIT = `${diagnoseBelegAnfang(`${BELEGE}/anhang-audit.txt`)}${bash`da=0; fremd=
for z in ${[ZEILE_FREIGABE, ZEILE_ERWEITERT].map(sh).join(' ')}; do [[ $inhalt == *"$z"* ]] && da=$((da + 1)); done
for z in ${VERLAUF_ANDERE.map(sh).join(' ')}; do [[ $inhalt == *"$z"* ]] && fremd=1; done
if [ "$da" = 0 ]; then
  printf '%s\n' ${sh('Im Beleg fehlen die Zeilen zur Kennung auf Margits Ausdruck.')}
elif [ "$da" = 1 ]; then
  printf '%s\n' ${sh('Zur Kennung auf dem Ausdruck gehören zwei Zeilen. Eine davon fehlt im Beleg.')}
elif [ -n "$fremd" ]; then
  printf '%s\n' ${sh('Im Beleg stehen auch Zeilen zu anderen Kennungen. Sichere nur die Zeilen zu Margits Freigabe.')}
fi
exit 0
`}`;

/** Antwort: Kennung vom Ausdruck, mit oder ohne RW-; der Verlauf muss sie als Freigabe führen. */
const PRUEFE_KENNUNG = bash`export LC_ALL=C
set -f
a=@{ANTWORT//[[:space:]]/}
a=@{a^^}
a=@{a#RW}
a=@{a#-}
[ "$a" = ${ZAHL} ] || exit 1
q=${sh(VERLAUF)}
[ -f "$q" ] && [ ! -L "$q" ] || exit 1
IFS= read -r -d '' inhalt < "$q"
[[ $inhalt == *${sh(ZEILE_FREIGABE)}* ]]
`;

/** Antwort: genau die Spalten des Entwurfs, die nicht freigegeben sind, in beliebiger Reihenfolge. */
const PRUEFE_ZUSATZ = bash`export LC_ALL=C
set -f
q=${sh(ENTWURF)}
[ -f "$q" ] && [ ! -L "$q" ] || exit 1
IFS= read -r kopf < "$q" || exit 1
offen=' '; n=0
for s in $kopf; do
  case $s in ${ERLAUBT.join('|')}) ;; *) offen+="$s "; n=$((n + 1)) ;; esac
done
a=@{ANTWORT,,}
a=@{a//,/ }
for s in $a; do
  [ "$s" = und ] && continue
  [[ $offen == *" $s "* ]] || exit 1
  offen=@{offen/ $s / }
  n=$((n - 1))
done
[ "$n" = 0 ]
`;

/** Antwort: das Konto, das der Verlauf unter der Kennung bei der Erweiterung nennt. */
const PRUEFE_KONTO = bash`export LC_ALL=C
set -f
q=${sh(VERLAUF)}
[ -f "$q" ] && [ ! -L "$q" ] || exit 1
konto=
while IFS=$'\t' read -r k wer was; do
  [ "$k" = ${KENNUNG} ] && [ "$was" = ${ERWEITERT} ] && konto=$wer
done < "$q"
set -- @{ANTWORT,,}
[ -n "$konto" ] && [ "@{1:-}" = "$konto" ] && [ $# -le 2 ]
`;

/** Gemeinsame Zustandslese der Exportvorlage: Zahl der Spaltenzeilen und ihr Inhalt. */
const VORLAGE_LESEN = bash`export LC_ALL=C
set -f
v=${sh(VORLAGE)}
n=0; zuviel=0; fehlt=0; rest=0; wert=
if [ -f "$v" ] && [ ! -L "$v" ]; then
  while IFS= read -r z || [ -n "$z" ]; do
    z=@{z//[[:space:]]/}
    case $z in
      spalten=*) n=$((n + 1)); wert=@{z#spalten=} ;;
      name=messwerte-nacht|trennzeichen=tab) rest=$((rest + 1)) ;;
    esac
  done < "$v"
fi
offen=' ${ERLAUBT.join(' ')} '
for s in @{wert//,/ }; do
  if [[ $offen == *" $s "* ]]; then offen=@{offen/ $s / }; else zuviel=1; fi
done
[ -n "@{offen// /}" ] && fehlt=1
`;

/** Zustand statt Befehl: genau eine Spaltenzeile mit genau den drei freigegebenen Spalten. */
const PRUEFE_VORLAGE = bash`${VORLAGE_LESEN}[ "$n" = 1 ] && [ "$zuviel" = 0 ] && [ "$fehlt" = 0 ] && [ "$rest" = 2 ]
`;

/** Nennt halbe Reparaturen; die unveränderte Vorlage bleibt ohne Meldung. */
const DIAGNOSE_VORLAGE = bash`${VORLAGE_LESEN}original=${sh([...ERLAUBT, ...ZUSATZ].join(','))}
if [ ! -f "$v" ] || [ -L "$v" ] || [ "$rest" -lt 2 ] || [ "$n" = 0 ]; then
  printf '%s\n' ${sh('In der Vorlage fehlen Einstellungen. Hol sie mit cp aus ~/faelle/04/export.conf.sicherung zurück und ändere nur die Spalten.')}
elif [ "$n" -gt 1 ]; then
  printf '%s\n' ${sh('In der Vorlage stehen mehrere Zeilen mit spalten=. Es darf nur eine geben.')}
elif [ "$fehlt" = 1 ]; then
  printf '%s\n' ${sh('In der Vorlage fehlt eine freigegebene Spalte. Margit hat drei erlaubt.')}
elif [ "$zuviel" = 1 ] && [ "$wert" != "$original" ]; then
  printf '%s\n' ${sh('In der Vorlage steht noch etwas, das Margit nicht freigegeben hat.')}
fi
exit 0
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

const schrittKennung: ErmittlungsSchritt = {
  art: 'ablesen',
  id: 'freigabe-id',
  title: 'Lies die Kennung der Freigabe ab',
  pager: [
    'Zwei Uhr nachts bei der Rechenwerk Ostwind GmbH. Margit steht in der Tür, den Mantel über dem Schlafanzug, einen Ausdruck in der Hand. Alex hat sie geweckt. „Das ist meine Freigabe vom April“, sagt sie. „Messwerte. Sonst nichts.“',
    'Alex ist am Telefon: „Sichere, was in dem Export wirklich steht. Auf den Dateinamen verlass dich nicht.“',
    'Alles zum Fall liegt in ~/faelle/04. Belege legst du wie immer als Textdatei in ~/belege/ ab. Geprüft wird beim nächsten Shell-Prompt; auf dem Bildschirm nach „Stand prüfen“.',
    'Schritt 1: Margits Ausdruck ist das Bild freigabe.png. Gib im Terminal bildschirm ein, wechsle oben auf den Reiter „Bildschirm“ und öffne dort das Bild. Trag unten die Kennung der Freigabe ein und merk dir die erlaubten Spalten.',
  ],
  verify: 'false',
  antwort: {
    frage: 'Welche Kennung hat Margits Freigabe? (RW-…)',
    format: 'RW- und vier Ziffern',
    pruefung: PRUEFE_KENNUNG,
  },
  tipps: [
    'Ein Bild öffnet sich nur auf dem Bildschirm, nicht im Terminal. Den Bildschirm startest du mit dem Befehl bildschirm.',
    'Auf dem Bildschirm zeigt der Dateimanager deinen Ordner. Geh dort in faelle, dann in 04. Ein Doppelklick auf freigabe.png öffnet den Ausdruck. Ist kein Fenster offen, hilft ein Rechtsklick auf den Hintergrund.',
    `${LOESUNG}Auf dem Ausdruck steht: Freigabe ${KENNUNG}, nur Messwerte, erlaubte Spalten ${ERLAUBT.join(', ')}.`,
  ],
};

const schrittKopf: ErmittlungsSchritt = {
  art: 'sichern',
  id: 'anhang-kopf',
  title: 'Sichere die Kopfzeile des Entwurfs',
  pager: [
    'Schritt 2: Der Entwurf des Exports heißt entwurf.tsv und liegt im selben Ordner. Eine Tabelle als Textdatei nennt in der ersten Zeile ihre Spalten.',
    'Sichere genau diese erste Zeile unverändert als ~/belege/anhang-kopf.txt. Die Datenzeilen darunter gehören nicht in die Akte.',
  ],
  verify: PRUEFE_KOPF,
  diagnose: DIAGNOSE_KOPF,
  tipps: [
    'Du brauchst nur den Anfang der Datei, nicht die ganze Tabelle.',
    'head zeigt die ersten Zeilen einer Datei, mit -n sagst du, wie viele. Mit > schreibst du die Ausgabe in eine Datei.',
    `${LOESUNG}head -n 1 ~/faelle/04/entwurf.tsv > ~/belege/anhang-kopf.txt`,
  ],
};

const schrittZusatz: ErmittlungsSchritt = {
  art: 'ablesen',
  id: 'zusatzfelder',
  title: 'Finde die Spalten ohne Freigabe',
  pager: [
    'Zweite Spur: die Vorlage. Auf Margits Ausdruck stehen drei erlaubte Spalten. Der Entwurf ~/faelle/04/entwurf.tsv hat fünf.',
    'Vergleiche beide und trag unten die zwei Spalten ein, die Margit nicht freigegeben hat.',
  ],
  verify: 'false',
  antwort: {
    frage: 'Welche zwei Spalten im Entwurf sind nicht freigegeben?',
    format: 'Zwei Spaltennamen, durch Komma getrennt',
    pruefung: PRUEFE_ZUSATZ,
  },
  tipps: [
    'Die Namen der Spalten stehen in der ersten Zeile des Entwurfs, die erlaubten auf dem Ausdruck freigabe.png.',
    'cat zeigt die ganze Tabelle, auf dem Bildschirm geht auch der Editor. Streich in Gedanken die drei erlaubten Spalten, zwei bleiben übrig.',
    `${LOESUNG}Die beiden Spalten heißen ${ZUSATZ.join(' und ')}.`,
  ],
};

const schrittAudit: ErmittlungsSchritt = {
  art: 'sichern',
  id: 'anhang-audit',
  title: 'Sichere den Verlauf zur Freigabe',
  pager: [
    'In ~/faelle/04/aenderungen.tsv steht, wer unter welcher Kennung was getan hat. Margit hat in dem Monat mehrere Exporte freigegeben, also achte auf die Kennung.',
    'Sichere alle Zeilen zur Kennung auf Margits Ausdruck als ~/belege/anhang-audit.txt. Zeilen zu anderen Kennungen gehören nicht hinein.',
  ],
  verify: PRUEFE_AUDIT,
  diagnose: DIAGNOSE_AUDIT,
  tipps: [
    'Jede Zeile beginnt mit einer Kennung. Gesucht ist die vom Ausdruck.',
    'grep sucht alle Zeilen, in denen ein bestimmter Text steht, hier die Kennung. Mit > schreibst du das Ergebnis in eine Datei.',
    `${LOESUNG}grep ${KENNUNG} ~/faelle/04/aenderungen.tsv > ~/belege/anhang-audit.txt`,
  ],
};

const schrittKonto: ErmittlungsSchritt = {
  art: 'ablesen',
  id: 'vorlage-konto',
  title: 'Lies ab, wer die Vorlage erweitert hat',
  pager: [
    'Margit liest über deine Schulter mit. Eine Zeile in deinem Beleg ist ihre Freigabe. Die andere ist nicht von ihr.',
    'Trag unten das Konto ein, das die Exportvorlage erweitert hat.',
  ],
  verify: 'false',
  antwort: {
    frage: 'Welches Konto hat die Exportvorlage erweitert?',
    format: 'Kontoname in Kleinbuchstaben',
    pruefung: PRUEFE_KONTO,
  },
  tipps: [
    'Die Antwort steht in deinem Beleg anhang-audit.txt.',
    'Mit cat liest du den Beleg. In der dritten Spalte steht, was getan wurde, in der zweiten, von welchem Konto.',
    `${LOESUNG}Das Konto heißt timo.`,
  ],
};

const schrittVorlage: ErmittlungsSchritt = {
  art: 'bearbeiten',
  id: 'vorlage-spalten',
  title: 'Stelle die Exportvorlage richtig',
  pager: [
    'Der nächste Export würde die beiden Spalten wieder mitnehmen, denn sie stehen in der Vorlage ~/faelle/04/vorlage/export.conf. Margit gibt dir die Datei zum Ändern frei.',
    'Sorge dafür, dass hinter spalten= nur noch die drei freigegebenen Spalten stehen. Die übrigen Zeilen bleiben, wie sie sind.',
    'Ob du im Terminal arbeitest oder mit dem Editor auf dem Bildschirm, ist egal. Geprüft wird, was in der Datei steht.',
  ],
  verify: PRUEFE_VORLAGE,
  diagnose: DIAGNOSE_VORLAGE,
  tipps: [
    'Die Datei hat eine Zeile, die mit spalten= beginnt. Nur daran musst du etwas ändern.',
    'nano öffnet die Datei im Terminal: Strg+O und Enter speichern, Strg+X beendet. Auf dem Bildschirm geht es mit dem Editor. Zwischen den Namen steht ein Komma, am Ende keins.',
    `${LOESUNG}sed -i 's/,${ZUSATZ.join(',')}//' ~/faelle/04/vorlage/export.conf`,
  ],
};

export const episode4: Ermittlung = {
  nr: 4,
  id: 'falscher-anhang',
  titel: 'Der falsche Anhang',
  hostname: STAFFEL2_HOSTNAME,
  setup: SETUP,
  bildschirm: true,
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
    { id: 'freigabe', titel: 'Freigabe', schritte: [schrittKennung, schrittKopf] },
    {
      id: 'vorlage',
      titel: 'Vorlage',
      schritte: [schrittZusatz, schrittAudit, schrittKonto, schrittVorlage],
    },
  ],
  vorwurf: {
    verdaechtige: [
      {
        id: 'timo',
        name: 'Timo Kessler',
        rolle: 'Systemadministrator, sagt, die Vorlage sei seit Jahren dieselbe',
        portraet: bildUrl(timoBild),
      },
      {
        id: 'nadia',
        name: 'Nadia Brem',
        rolle: 'Datenbankverwaltung, sagt, sie liefere nur die Daten',
        portraet: bildUrl(nadiaBild),
      },
      {
        id: 'margit',
        name: 'Margit Ostwind',
        rolle: 'Geschäftsführerin, hat den Export freigegeben',
        portraet: bildUrl(margitBild),
      },
    ],
    taeterId: 'timo',
    // Reihenfolge wie in der Aktenwand (nach Dateiname), damit der Vorwurf-Dialog gleich sortiert.
    belege: [
      {
        id: 'anhang-audit',
        beschreibung: `Unter ${KENNUNG} stehen zwei Einträge: Margits Freigabe für Messwerte und die Erweiterung der Exportvorlage durch ein anderes Konto.`,
        spurId: 'vorlage',
        stuetzt: 'timo',
        verify: PRUEFE_AUDIT,
      },
      {
        id: 'anhang-kopf',
        beschreibung: 'Der Entwurf enthält fünf Spalten. Margit hat nur drei davon freigegeben.',
        spurId: 'freigabe',
        stuetzt: 'timo',
        verify: PRUEFE_KOPF,
      },
    ],
    mindestBelege: 2,
    jedeSpur: true,
    antworten: {
      richtig: [
        'Das passt zusammen: Margit hat nur Messwerte freigegeben. Unter derselben Kennung hat Timo zwei Spalten angehängt, die Kundenreferenz und den Kontakt.',
        'Dass Margits Name an der Freigabe steht, macht sie nicht verantwortlich. Erst Kopfzeile und Verlauf zusammen zeigen, was sich geändert hat und durch wen.',
      ],
      falschePerson: [
        'Diese Person passt nicht zu deinen Belegen. Wer einen Export freigibt oder die Daten dafür liefert, hat die Vorlage nicht automatisch verändert.',
        'Such das Konto, das der Verlauf bei der Erweiterung nennt.',
      ],
      zuWenigBelege: [
        'Die Person könnte stimmen, aber die Begründung trägt noch nicht. Ein Beleg allein zeigt entweder, was im Export steht, oder wer etwas geändert hat.',
        'Du brauchst Belege aus beiden Spuren: die Kopfzeile des Entwurfs und den Verlauf zur Freigabe.',
      ],
      gesperrt: [
        'Der Vorwurf ist vorübergehend gesperrt. Ein weiterer erkannter Beleg hilft, spätestens drei vollständige Prüfungen öffnen ihn wieder.',
      ],
    },
  },
  einsatzrahmen: {
    text: [
      'Du arbeitest weiter auf rw-srv01 der Rechenwerk Ostwind GmbH mit dem Testkonto azubi.',
      'Diagnose außerhalb des ausgeschlossenen Ordners ist erlaubt, auch auf dem Bildschirm. Für diesen Fall brauchst du kein sudo.',
      'Eigene Belege unter ~/belege/ und die Exportvorlage unter ~/faelle/04/vorlage/ darfst du ändern. Ausdruck, Entwurf und Verlauf darfst du nur lesen.',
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
    id: 'anhang',
    titel: 'Der falsche Anhang',
    beschreibung: `Margits Freigabe ${KENNUNG} erlaubt drei Spalten. Der Entwurf hat fünf, und die zwei zusätzlichen führen zu Timo.`,
    code: 'S2-E4-ANHANG',
  },
  szene: [
    'Margit setzt sich. „Ich habe den Anhang nicht mehr angesehen“, sagt sie. „Ich habe ihm vertraut.“',
    'Am Telefon bleibt es kurz still. „Ich auch“, sagt Alex leise.',
    'Die Vorlage stimmt wieder, und damit ist Episode 4 abgeschlossen. Der alte Entwurf ist aber nicht das Ende der Spur. Als Nächstes prüfst du, was im lokalen Ausgang bereitlag.',
  ],
};

/** Werkzeugkasten der Hilfe; Begriffe und Beispiele stammen aus dem gemeinsamen Glossar. */
export const episode4Werkzeuge = tools('cat', 'head', 'grep', '>', 'nano', 'sed');
