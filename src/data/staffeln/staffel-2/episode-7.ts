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
 * Episode 7 „Die Übergabe“, das Finale von Staffel 2: azubi stellt die freigegebenen Messwerte im
 * Testausgang bereit, hält die Spalten von Freigabe und Paket nebeneinander fest und füllt den
 * Bericht uebergabe.md mit vier Feldern aus. Was niemand belegen kann, steht dort als unbelegt.
 * Die Akte bringt Auszüge aus Episode 1 bis 6 mit, denn jede Episode ist einzeln wählbar. Motive
 * kommen erst in der Schlussszene vor, als Aussagen; belegt ist nur, was in der Akte steht.
 * Ohne Bildschirm: Kein Inhalt steht nur in einem Bild (ADR 0008).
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
const FALL = `${FAELLE}/07`;
const FREIGABE = `${FALL}/freigabe`;
const MESSWERTE = `${FREIGABE}/messwerte.tsv`;
const BETRIEB = `${FALL}/betrieb`;
const TESTAUSGANG = `${BETRIEB}/testausgang`;
const AKTE = `${FALL}/akte`;
const PAKET_TSV = `${AKTE}/05-export-07.tsv`;
/** Eigener Ordner für den Bericht, damit auch `sed -i` und die Sicherung von nano gehen. */
const BERICHT_ORDNER = `${FALL}/bericht`;
const BERICHT = `${BERICHT_ORDNER}/uebergabe.md`;
const SICHERUNG = `${FALL}/uebergabe.md.sicherung`;

const FREIGABE_KENNUNG = 'RW-3074';
const SKRIPT_KENNUNG = 'RW-1051';

/** Dieselben Übungsdaten wie in Episode 4 und 5: drei freigegebene Spalten, zwei weitere. */
const TABELLE = [
  ['sensor_id', 'temperatur_c', 'zeit_utc', 'kunden_ref', 'kontakt'],
  ['OST-14', '22.4', '2026-04-18T00:00:00Z', 'DEMO-07', 'probe@example.invalid'],
  ['OST-15', '21.9', '2026-04-18T00:00:00Z', 'DEMO-11', 'muster@example.invalid'],
];
const PAKET_ZEILEN = TABELLE.map((zeile) => zeile.join('\t'));
const MESSWERTE_ZEILEN = TABELLE.map((zeile) => zeile.slice(0, 3).join('\t'));

/** Aktenauszüge: Zeilen aus den Quellen der früheren Episoden, wörtlich wie dort. */
const AKTENAUSZUEGE: readonly (readonly [string, readonly string[]])[] = [
  [
    '01-rechte.txt',
    [
      '# Fall 1, Audit-Log und sudo-Regel rw-fernwartung',
      '2026-04-17T08:42:00Z timo install-sudoers change=RW-1042 target=/etc/sudoers.d/rw-fernwartung',
      'nadia ALL=(root) NOPASSWD: /usr/bin/id',
    ],
  ],
  [
    '02-abgleich.txt',
    [
      '# Fall 2, Wartungsjournal',
      '2026-04-20T08:47:52Z nadia edit-cron change=RW-2122 target=/etc/crontabs/abgleich',
    ],
  ],
  [
    '03-luecke.txt',
    [
      '# Fall 3, aus dem Anmeldelog entfernte Zeilen',
      '2026-04-18T02:14:21Z nadia login result=ok src=fernwartung',
      '2026-04-18T02:16:48Z margit login result=ok src=konsole',
      '2026-04-18T02:19:05Z margit logout result=ok',
      `2026-04-18T02:21:37Z nadia run-script change=${SKRIPT_KENNUNG} target=/srv/rechenwerk/wartung/bin/logkuerzen.sh`,
      '2026-04-18T03:09:26Z nadia logout result=ok',
    ],
  ],
  [
    '04-vorlage.txt',
    [
      '# Fall 4, Verlauf der Exportvorlage',
      `${FREIGABE_KENNUNG}\tmargit\tfreigabe_messwerte`,
      `${FREIGABE_KENNUNG}\ttimo\texportvorlage_erweitert`,
    ],
  ],
  [
    '05-ausgang.txt',
    [
      '# Fall 5, Status und Empfang im Ausgang',
      'paket=EXPORT-07',
      'status=bereitgestellt',
      'konto=timo',
      'zeit=2026-04-18T00:20:00Z',
      `freigabe=${FREIGABE_KENNUNG}`,
      'uebergabebeleg=offen',
    ],
  ],
  [
    '06-zeitfolge.txt',
    [
      '# Fall 6, Server und Konsole in einer Zeitfolge, alles UTC',
      '2026-04-17T22:41:06Z\tABMELDUNG\tmargit',
      '2026-04-17T23:42:55Z\tANMELDUNG\ttimo',
      '2026-04-18T00:20:00Z\tEXPORT-07\ttimo',
      '2026-04-18T00:48:19Z\tABMELDUNG\ttimo',
      '2026-04-18T02:16:48Z\tANMELDUNG\tmargit',
    ],
  ],
];

const BERICHT_ZEILEN = [
  '# Bericht an Margit Ostwind',
  '# Ein Wert hinter jeden Doppelpunkt. Ohne Beleg: unbelegt',
  'export:',
  'loeschskript:',
  'empfang:',
  'freigabe:',
];

/** Belegdateien dieser Episode; das Setup entfernt nur genau diese, nichts rekursiv. */
const BELEG_IDS = ['finale-spalten', 'finale-uebergabe'] as const;

/** Fiktive Konten sind gesperrt (`!` in /etc/shadow) und ohne Login-Shell; bestehende bleiben, wie sie sind. */
const KONTEN = [
  { uid: 1101, name: 'timo', klartext: 'Timo Kessler' },
  { uid: 1102, name: 'nadia', klartext: 'Nadia Brem' },
  { uid: 1103, name: 'margit', klartext: 'Margit Ostwind' },
] as const;

const ORDNER_ROOT = [FAELLE, FALL, FREIGABE, BETRIEB, AKTE];
const ORDNER_AZUBI = [TESTAUSGANG, BERICHT_ORDNER];
const DATEIEN = [
  MESSWERTE,
  PAKET_TSV,
  ...AKTENAUSZUEGE.map(([name]) => `${AKTE}/${name}`),
  SICHERUNG,
  BERICHT,
];

const schreibe = (ziel: string, zeilen: readonly string[]) =>
  `printf '%s\\n' ${zeilen.map(sh).join(' ')} > ${sh(ziel)}`;

/**
 * Bash als root: legt den fiktiven Ausgangszustand an; jeder Fehler beendet das Skript mit Exit 1.
 * Jeder Programmstart kostet Zeit (Agent: 55 s), deshalb starten nur install und chown, rm nur nach
 * einem früheren Lauf. Schreiben darf azubi nur im Testausgang und im Ordner des Berichts.
 */
const SETUP = bash`set -eu
export LC_ALL=C
fehler() { echo "Staffel 2, Episode 7: $1" >&2; exit 1; }
if [ ! -d ${sh(BELEGE)} ] || [ -L ${sh(BELEGE)} ]; then fehler 'Der Belegordner fehlt.'; fi
for p in ${[...ORDNER_ROOT, ...ORDNER_AZUBI].map(sh).join(' ')}; do
  if [ -L "$p" ] || { [ -e "$p" ] && [ ! -d "$p" ]; }; then fehler 'Ein Ordner der Episode ist belegt.'; fi
done
reste=()
for p in ${[...BELEG_IDS.map((id) => `${BELEGE}/${id}.txt`), ...DATEIEN].map(sh).join(' ')} ${sh(TESTAUSGANG)}/*; do
  if [ -f "$p" ] || [ -L "$p" ]; then reste+=("$p"); fi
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
install -d -o root -g root -m 0755 ${ORDNER_ROOT.map(sh).join(' ')}
install -d -o azubi -g azubi -m 0755 ${ORDNER_AZUBI.map(sh).join(' ')}
${schreibe(MESSWERTE, MESSWERTE_ZEILEN)}
${schreibe(PAKET_TSV, PAKET_ZEILEN)}
${AKTENAUSZUEGE.map(([name, zeilen]) => schreibe(`${AKTE}/${name}`, zeilen)).join('\n')}
${schreibe(SICHERUNG, BERICHT_ZEILEN)}
${schreibe(BERICHT, BERICHT_ZEILEN)}
chown azubi:azubi ${sh(BERICHT)}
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

/** Beide Kopfzeilen mit Zeilenende; die der Messwerte steht sonst auch am Anfang der anderen. */
const KOPF_LESEN = bash`frei=${sh(`${MESSWERTE_ZEILEN[0]}\n`)}
paket=${sh(`${PAKET_ZEILEN[0]}\n`)}
f=0; p=0; daten=0
[[ $inhalt == *"$frei"* ]] && f=1
[[ $inhalt == *"$paket"* ]] && p=1
[[ $inhalt == *$'OST-1'[45]$'\t'* ]] && daten=1
`;

const PRUEFE_SPALTEN = `${belegAnfang('finale-spalten')}${KOPF_LESEN}[ "$f$p$daten" = 110 ]
`;

const DIAGNOSE_SPALTEN = `${diagnoseBelegAnfang(`${BELEGE}/finale-spalten.txt`)}${KOPF_LESEN}${bash`if [ "$f$p" = 00 ]; then
  printf '%s\n' ${sh('Im Beleg fehlen beide Kopfzeilen. Leite die Ausgabe des Befehls um, statt sie abzutippen, sonst fehlen die Tabulatoren.')}
elif [ "$f" = 0 ]; then
  printf '%s\n' ${sh('Im Beleg fehlt die Kopfzeile der Messwerte aus dem Testausgang.')}
elif [ "$p" = 0 ]; then
  printf '%s\n' ${sh('Im Beleg fehlt die Kopfzeile des Pakets aus der Akte. Beide gehören in dieselbe Datei.')}
elif [ "$daten" = 1 ]; then
  printf '%s\n' ${sh('Im Beleg stehen auch Datenzeilen. Sichere von beiden Tabellen nur die erste Zeile.')}
fi
exit 0
`}`;

/**
 * Liest den Testausgang: da: die Messwerte liegen unverändert dort; fremd: eine andere Datei;
 * link: eine Verknüpfung statt einer Kopie. Versteckte Dateien (Sicherungen von Editoren) zählen nicht.
 */
const TESTAUSGANG_LESEN = bash`export LC_ALL=C
o=${sh(TESTAUSGANG)}
soll=${sh(MESSWERTE_ZEILEN.map((zeile) => `${zeile}\n`).join(''))}
da=0; fremd=0; paket=0; link=0
if [ -d "$o" ] && [ ! -L "$o" ]; then
  for p in "$o"/*; do
    if [ -L "$p" ]; then link=1; continue; fi
    [ -e "$p" ] || continue
    if [ ! -f "$p" ]; then fremd=1; continue; fi
    IFS= read -r -d '' -n 65536 inhalt < "$p"
    if [[ $inhalt == "$soll" ]]; then da=$((da + 1))
    elif [[ $inhalt == *kunden_ref* ]]; then paket=1
    else fremd=1; fi
  done
fi
`;

/** Genau eine Datei, inhaltlich gleich mit der Freigabe; der Name ist egal. */
const PRUEFE_TESTAUSGANG = `${TESTAUSGANG_LESEN}[ "$da$fremd$paket$link" = 1000 ]
`;

const DIAGNOSE_TESTAUSGANG = `${TESTAUSGANG_LESEN}${bash`if [ "$paket" = 1 ]; then
  printf '%s\n' ${sh('Im Testausgang liegt eine Datei mit Spalten, die Margit nicht freigegeben hat. Nimm sie dort weg.')}
elif [ "$link" = 1 ]; then
  printf '%s\n' ${sh('Im Testausgang liegt nur eine Verknüpfung. Der Testlauf braucht die Datei selbst, also eine Kopie.')}
elif [ "$da" = 0 ] && [ "$fremd" = 1 ]; then
  printf '%s\n' ${sh('Die Datei im Testausgang gleicht nicht der freigegebenen. Kopiere sie unverändert aus dem Ordner freigabe.')}
elif [ "$da" -gt 0 ] && [ "$fremd" = 1 ]; then
  printf '%s\n' ${sh('Im Testausgang liegt noch etwas anderes. Dort darf nur die freigegebene Datei liegen.')}
elif [ "$da" -gt 1 ]; then
  printf '%s\n' ${sh('Die Messwerte liegen mehrfach im Testausgang. Eine Datei genügt.')}
fi
exit 0
`}`;

/** Antwort: Kennung des Löschskripts, mit oder ohne RW-; die Akte muss sie beim Skript führen. */
const PRUEFE_KENNUNG = bash`export LC_ALL=C
set -f
q=${sh(`${AKTE}/03-luecke.txt`)}
[ -f "$q" ] && [ ! -L "$q" ] || exit 1
soll=
while read -r _ _ was kennung _; do
  [ "$was" = run-script ] && soll=@{kennung#change=RW-}
done < "$q"
a=@{ANTWORT//[[:space:]-]/}
a=@{a^^}
a=@{a#RW}
[ -n "$soll" ] && [ "$a" = "$soll" ]
`;

/**
 * Liest die vier Felder aus $inhalt. Je Feld: 0 leer oder nicht da, 1 richtig, 2 falsch, 3 beides.
 * Leere Felder zählen nicht, damit angehängte Zeilen (`echo … >>`) neben der Vorlage gelten.
 */
const FELDER_LESEN = bash`e=0; l=0; m=0; r=0
name() { gut=0; [[ $w == *"$1"* && $w != *"$2"* && $w != *margit* ]] && gut=1; return 0; }
stand() { if [ "$1" = 0 ]; then s=$2; elif [ "$1" = "$2" ]; then s=$1; else s=3; fi; }
while IFS= read -r z || [ -n "$z" ]; do
  z=@{z//$'\r'/}
  case $z in *:*|*=*) ;; *) continue ;; esac
  k=@{z%%[:=]*}
  w=@{z#*[:=]}
  k=@{k//[[:space:]*-]/}
  w=@{w//[[:space:]*]/}
  w=@{w,,}
  w=@{w%.}
  [ -n "$w" ] || continue
  case @{k,,} in
    export) name timo nadia; stand $e $((2 - gut)); e=$s ;;
    loeschskript|löschskript) name nadia timo; stand $l $((2 - gut)); l=$s ;;
    empfang)
      case $w in *unbelegt*|*nichtbelegt*|*nichtnachgewiesen*|offen|unklar|keinbeleg|ohnebeleg) gut=1 ;; *) gut=0 ;; esac
      stand $m $((2 - gut)); m=$s ;;
    freigabe)
      case @{w//-/} in rw3074|3074) gut=1 ;; *) gut=0 ;; esac
      stand $r $((2 - gut)); r=$s ;;
  esac
done <<< "$inhalt"
`;

const BERICHT_LESEN = bash`export LC_ALL=C
set -f
b=${sh(BERICHT)}
inhalt=; da=0
if [ -f "$b" ] && [ ! -L "$b" ]; then
  da=1
  IFS= read -r -d '' -n 65536 inhalt < "$b"
fi
${FELDER_LESEN}`;

/** Zustand statt Befehl: Jedes Feld nennt genau den belegten Wert. */
const PRUEFE_BERICHT = `${BERICHT_LESEN}[ "$e$l$m$r" = 1111 ]
`;

/** Nennt erst doppelte, dann falsche, dann leere Felder; der unveränderte Bericht bleibt ohne Meldung. */
const DIAGNOSE_FELDER = bash`leer=
[ "$e" = 0 ] && leer+=', export'
[ "$l" = 0 ] && leer+=', loeschskript'
[ "$m" = 0 ] && leer+=', empfang'
[ "$r" = 0 ] && leer+=', freigabe'
if [[ $e$l$m$r == *3* ]]; then
  printf '%s\n' ${sh('Im Bericht steht ein Feld mehrfach, mit verschiedenen Werten. Lass nur den Wert stehen, den die Akte belegt.')}
elif [ "$e" = 2 ]; then
  printf '%s\n' ${sh('Hinter export: gehört das Konto, das das Paket bereitgestellt hat. Lies dazu die Auszüge zu Fall 4 und 5.')}
elif [ "$l" = 2 ]; then
  printf '%s\n' ${sh('Hinter loeschskript: gehört das Konto, das das Skript gestartet hat. Es steht im Auszug zu Fall 3.')}
elif [ "$m" = 2 ]; then
  printf '%s\n' ${sh('Hinter empfang: steht mehr, als die Akte hergibt. Bereitgestellt heißt nicht abgeholt, und nicht abgeholt müsste auch jemand belegen.')}
elif [ "$r" = 2 ]; then
  printf '%s\n' ${sh('Hinter freigabe: gehört die Kennung, unter der Margit die Messwerte freigegeben hat. Sie beginnt mit RW-.')}
elif [ -n "$leer" ] && [ "$e$l$m$r" != 0000 ]; then
  printf 'Im Bericht fehlt noch ein Wert für:%s.\n' "@{leer#,}"
fi
`;

const DIAGNOSE_BERICHT = `${BERICHT_LESEN}${bash`if [ "$da" = 0 ]; then
  printf '%s\n' ${sh('Der Bericht uebergabe.md fehlt. Hol ihn mit cp aus ~/faelle/07/uebergabe.md.sicherung zurück in den Ordner bericht.')}
  exit 0
fi
`}${DIAGNOSE_FELDER}exit 0
`;

/** Der Beleg enthält den fertigen Bericht: dieselben vier Felder mit denselben Regeln. */
const PRUEFE_UEBERGABE = `${belegAnfang('finale-uebergabe')}${FELDER_LESEN}[ "$e$l$m$r" = 1111 ]
`;

const DIAGNOSE_UEBERGABE = `${diagnoseBelegAnfang(`${BELEGE}/finale-uebergabe.txt`)}${FELDER_LESEN}${bash`if [ "$e$l$m$r" != 1111 ]; then
  printf '%s\n' ${sh('Der Beleg enthält nicht den fertigen Bericht. Kopiere uebergabe.md noch einmal, wenn alle vier Felder stimmen.')}
fi
exit 0
`}`;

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

const schrittTestausgang: ErmittlungsSchritt = {
  art: 'ordnen',
  id: 'finale-testausgang',
  title: 'Stelle die freigegebenen Messwerte bereit',
  pager: [
    'Halb sechs. Draußen wird es hell, um sechs beginnt die Frühschicht. Margit will bis dahin zwei Dinge: einen Export, der stimmt, und einen Bericht, in dem nur steht, was belegt ist.',
    'Alex ist inzwischen im Haus. Er setzt sich neben dich und lässt die Hände von der Tastatur. „Das ist dein Bericht“, sagt er. „Ich lese nur mit.“',
    'Alles liegt in ~/faelle/07. Im Ordner akte findest du Auszüge aus den früheren Fällen, falls du etwas nachlesen willst. Belege legst du wie immer in ~/belege/ ab.',
    'Schritt 1: Lege die freigegebene Datei messwerte.tsv aus dem Ordner freigabe unverändert in den Ordner betrieb/testausgang. Außer ihr darf dort nichts liegen.',
  ],
  verify: PRUEFE_TESTAUSGANG,
  diagnose: DIAGNOSE_TESTAUSGANG,
  tipps: [
    'Das Original bleibt im Ordner freigabe. Im Testausgang brauchst du eine Kopie davon.',
    'cp kopiert eine Datei: erst die Quelle, dann das Ziel. Das Ziel ist der Ordner ~/faelle/07/betrieb/testausgang/.',
    `${LOESUNG}cp ~/faelle/07/freigabe/messwerte.tsv ~/faelle/07/betrieb/testausgang/`,
  ],
};

const schrittSpalten: ErmittlungsSchritt = {
  art: 'sichern',
  id: 'finale-spalten',
  title: 'Sichere die Spalten von Messwerten und Paket',
  pager: [
    'Schritt 2: Margit will sehen, worin sich der neue Export von dem Paket aus Fall 5 unterscheidet. Das Paket liegt als 05-export-07.tsv in der Akte.',
    'Sichere die Kopfzeilen beider Tabellen in einem Beleg: die aus dem Testausgang und die des Pakets. Die Datei heißt ~/belege/finale-spalten.txt. Datenzeilen gehören nicht hinein.',
  ],
  verify: PRUEFE_SPALTEN,
  diagnose: DIAGNOSE_SPALTEN,
  tipps: [
    'Die Kopfzeile ist die erste Zeile einer Tabelle. Du brauchst sie von zwei Dateien.',
    'head -n 1 zeigt die erste Zeile und nimmt auch zwei Dateien auf einmal. Mit > schreibst du die Ausgabe in den Beleg, mit >> hängst du etwas an.',
    `${LOESUNG}head -n 1 ~/faelle/07/betrieb/testausgang/messwerte.tsv ~/faelle/07/akte/05-export-07.tsv > ~/belege/finale-spalten.txt`,
  ],
};

const schrittKennung: ErmittlungsSchritt = {
  art: 'ablesen',
  id: 'finale-kennung',
  title: 'Finde die Kennung des Löschskripts',
  pager: [
    'Zweite Spur: der Bericht. Margit blättert in der Akte. „Jemand hat ein Skript gestartet, das Zeilen aus dem Log löscht“, sagt sie. „Unter welcher Kennung lief das?“',
    'Die Auszüge liegen in ~/faelle/07/akte, nummeriert nach den Fällen dieser Staffel. Such den Eintrag zum Löschskript und trag im Feld über dem Terminal seine Kennung ein.',
  ],
  verify: 'false',
  antwort: {
    frage: 'Unter welcher Kennung lief das Löschskript? (RW-…)',
    format: 'RW- und vier Ziffern',
    pruefung: PRUEFE_KENNUNG,
  },
  tipps: [
    'Um die Lücke im Log ging es im dritten Fall.',
    'grep durchsucht auch mehrere Dateien auf einmal, wenn du am Ende akte/* angibst. Im Log heißt ein gestartetes Skript run-script, die Kennung steht hinter change=.',
    `${LOESUNG}Die Kennung lautet ${SKRIPT_KENNUNG}. Du findest sie mit: grep run-script ~/faelle/07/akte/*`,
  ],
};

const schrittBericht: ErmittlungsSchritt = {
  art: 'bearbeiten',
  id: 'finale-bericht',
  title: 'Fülle den Bericht aus',
  pager: [
    'Der Bericht heißt ~/faelle/07/bericht/uebergabe.md. Er hat vier Felder, und hinter jeden Doppelpunkt gehört ein Wert.',
    'export: das Konto, das das Paket bereitgestellt hat. loeschskript: das Konto, das das Löschskript gestartet hat.',
    'empfang: ob jemand das Paket erhalten hat. freigabe: die Kennung, unter der die Messwerte freigegeben sind.',
    '„Schreib nur, was du belegen kannst“, sagt Alex. „Gibt die Akte auf eine Frage keine Antwort, schreib unbelegt.“',
    'Du kannst nano nehmen, die Felder mit sed ändern oder Zeilen mit echo und >> anhängen. Geprüft wird, was in der Datei steht.',
  ],
  verify: PRUEFE_BERICHT,
  diagnose: DIAGNOSE_BERICHT,
  tipps: [
    'Fall 3 nennt das Konto beim Löschskript, Fall 4 die Freigabe, Fall 5 das Paket und seinen Empfang. cat ~/faelle/07/akte/*.txt zeigt alle Auszüge.',
    'In nano schreibst du den Wert hinter den Doppelpunkt. Strg+O und Enter speichern, Strg+X beendet. Ohne nano geht es Feld für Feld: echo "feld: wert" >> uebergabe.md hängt eine Zeile an.',
    `${LOESUNG}sed -i -e 's/^export:.*/export: timo/' -e 's/^loeschskript:.*/loeschskript: nadia/' -e 's/^empfang:.*/empfang: unbelegt/' -e 's/^freigabe:.*/freigabe: ${FREIGABE_KENNUNG}/' ~/faelle/07/bericht/uebergabe.md`,
  ],
};

const schrittUebergabe: ErmittlungsSchritt = {
  art: 'sichern',
  id: 'finale-uebergabe',
  title: 'Lege den Bericht zu den Belegen',
  pager: [
    'Alex liest den Bericht und nickt. „Jetzt in die Akte damit.“',
    'Sichere den fertigen Bericht als ~/belege/finale-uebergabe.txt. Danach fehlt nur noch der Vorwurf. Margit will wissen, wer den Export verantwortet.',
  ],
  verify: PRUEFE_UEBERGABE,
  diagnose: DIAGNOSE_UEBERGABE,
  tipps: [
    'Der Beleg ist eine Kopie des Berichts unter einem anderen Namen.',
    'cp kopiert eine Datei: erst die Quelle, dann das Ziel. Das Ziel darf anders heißen als die Quelle.',
    `${LOESUNG}cp ~/faelle/07/bericht/uebergabe.md ~/belege/finale-uebergabe.txt`,
  ],
};

export const episode7: Ermittlung = {
  nr: 7,
  id: 'uebergabe',
  titel: 'Die Übergabe',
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
    { id: 'testlauf', titel: 'Testlauf', schritte: [schrittTestausgang, schrittSpalten] },
    {
      id: 'bericht',
      titel: 'Bericht',
      schritte: [schrittKennung, schrittBericht, schrittUebergabe],
    },
  ],
  vorwurf: {
    verdaechtige: [
      {
        id: 'timo',
        name: 'Timo Kessler',
        rolle: 'Systemadministrator, geht seit der Nacht nicht mehr ans Telefon',
        portraet: bildUrl(timoBild),
      },
      {
        id: 'nadia',
        name: 'Nadia Brem',
        rolle: 'Datenbankverwaltung, will mit Margit sprechen',
        portraet: bildUrl(nadiaBild),
      },
      {
        id: 'margit',
        name: 'Margit Ostwind',
        rolle: 'Geschäftsführerin, wartet auf deinen Bericht',
        portraet: bildUrl(margitBild),
      },
    ],
    taeterId: 'timo',
    // Reihenfolge wie in der Aktenwand (nach Dateiname), damit der Vorwurf-Dialog gleich sortiert.
    belege: [
      {
        id: 'finale-spalten',
        beschreibung:
          'Die Kopfzeilen zeigen, welche zwei Spalten im Paket standen, ohne dass Margit sie freigegeben hat.',
        spurId: 'testlauf',
        stuetzt: 'timo',
        verify: PRUEFE_SPALTEN,
      },
      {
        id: 'finale-uebergabe',
        beschreibung:
          'Der Bericht nennt die Konten hinter Export und Löschskript und hält fest, was offen bleibt.',
        spurId: 'bericht',
        stuetzt: 'timo',
        verify: PRUEFE_UEBERGABE,
      },
    ],
    mindestBelege: 2,
    jedeSpur: true,
    antworten: {
      richtig: [
        'Das passt zusammen: Timo hat die Vorlage erweitert und das Paket bereitgestellt. Kundenreferenz und Kontakt standen darin, freigegeben waren sie nie.',
        'Nadia hat Zeilen im Log gelöscht. Das steht ebenfalls im Bericht, es ist aber eine andere Tat. Ob jemand das Paket erhalten hat, bleibt unbelegt.',
      ],
      falschePerson: [
        'Diese Person passt nicht zu deinen Belegen. Gefragt ist, wer den Export verantwortet. Wer Spuren löscht oder Messwerte freigibt, hat kein Paket gepackt.',
        'Lies in deinem Bericht nach, was hinter export: steht.',
      ],
      zuWenigBelege: [
        'Die Person könnte stimmen, aber die Begründung trägt noch nicht. Ein Beleg allein zeigt entweder, was im Paket stand, oder wer dahintersteckt.',
        'Du brauchst Belege aus beiden Spuren: die Kopfzeilen der Tabellen und den fertigen Bericht.',
      ],
      gesperrt: [
        'Der Vorwurf ist vorübergehend gesperrt. Ein weiterer erkannter Beleg hilft, spätestens drei vollständige Prüfungen öffnen ihn wieder.',
      ],
    },
  },
  einsatzrahmen: {
    text: [
      'Du arbeitest ein letztes Mal auf rw-srv01 der Rechenwerk Ostwind GmbH mit dem Testkonto azubi.',
      'Diagnose außerhalb des ausgeschlossenen Ordners ist erlaubt. Für diesen Fall brauchst du kein sudo.',
      'Ändern darfst du deine Belege unter ~/belege/, den Testausgang und den Bericht unter ~/faelle/07/bericht/. Freigabe und Akte darfst du nur lesen.',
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
    id: 'uebergabe',
    titel: 'Die Übergabe',
    beschreibung:
      'Ein Bericht mit vier Feldern: drei Antworten mit Beleg und eine Frage, die offen bleibt.',
    code: 'S2-E7-UEBERGABE',
  },
  szene: [
    'Margit liest den Bericht zweimal. Bei „unbelegt“ hält sie an. „Das ist keine schöne Antwort“, sagt sie. „Aber die einzige, die stimmt“, sagt Alex.',
    'Nadia steht in der Tür, noch in der Jacke. „Das Skript war ich.“ Ihr Abgleich hatte im April zwei Spalten zu viel im Export gemeldet. Sie sah über den Fernzugang nach und stieß auf die sudo-Regel, die auf ihren Namen lief. Aus Angst, dass man ihr den Export anhängt, löschte sie ihre Spuren. Den Abgleich hielt sie am Leben, weil sonst niemand die zwei Spalten bemerkt hätte.',
    'Kurz vor sechs kommt Timo, um seine Sachen zu holen. Ein Dienstleister hatte ihm eine Stelle angeboten und wollte wissen, welcher Kunde an welchem Sensor hängt. Mit der Regel auf Nadias Namen hätte es nach ihr ausgesehen. Ob das Paket je abgeholt wurde? „Keine Ahnung“, sagt er und legt den Schlüssel auf den Tisch.',
    'Margit schreibt beides unter den Bericht, als Aussagen, getrennt von den Belegen. Darunter setzt sie ihre eigene: Sie sah in jener Nacht den offenen Fernzugang und fragte nicht nach. Die betroffenen Kunden ruft sie heute selbst an. Künftig liest bei jeder Freigabe eine zweite Person mit.',
    'Sechs Uhr. Der Testlauf startet, mit drei Spalten. Alex stellt dir einen Kaffee hin. „Vom Automaten“, sagt er. „Das Wechselgeld habe ich nachgezählt.“',
    'Der letzte Fall ist gelöst. Staffel 2 ist zu Ende.',
  ],
};

/** Werkzeugkasten der Hilfe; Begriffe und Beispiele stammen aus dem gemeinsamen Glossar. */
export const episode7Werkzeuge = tools('cp', 'head', 'grep', '>', '>>', 'nano', 'sed');
