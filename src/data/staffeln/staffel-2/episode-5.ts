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
 * Episode 5 „Der letzte Export“ von Staffel 2: Die Vorschau zeigt drei Spalten, im Ausgang liegt ein
 * Paket mit fünf. azubi liest die Kennung des Pakets, sichert den Status und die Prüfsumme der Datei
 * und verschiebt sie unverändert in die Quarantäne. Ob jemand das Paket abgeholt hat, bleibt
 * ausdrücklich unbelegt. Ohne Bildschirm: Kein Inhalt steht nur in einem Bild (ADR 0008).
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
const QUARANTAENE = '/home/azubi/quarantaene';
const FAELLE = '/home/azubi/faelle';
const FALL = `${FAELLE}/05`;
const VORSCHAU = `${FALL}/vorschau`;
const VORSCHAU_TSV = `${VORSCHAU}/export-messwerte.tsv`;
const VORSCHAU_INFO = `${VORSCHAU}/info.txt`;
const AUSGANG = `${FALL}/ausgang`;
const EXPORT = `${AUSGANG}/export-07.tsv`;
const STATUS = `${AUSGANG}/info.txt`;
const EMPFANG = `${AUSGANG}/empfang.txt`;

const PAKET = 'EXPORT-07';
const PAKET_VORSCHAU = `${PAKET}-PREVIEW`;

/** Dieselben Übungsdaten wie im Entwurf von Episode 4: drei freigegebene Spalten, zwei weitere. */
const TABELLE = [
  ['sensor_id', 'temperatur_c', 'zeit_utc', 'kunden_ref', 'kontakt'],
  ['OST-14', '22.4', '2026-04-18T00:00:00Z', 'DEMO-07', 'probe@example.invalid'],
  ['OST-15', '21.9', '2026-04-18T00:00:00Z', 'DEMO-11', 'muster@example.invalid'],
];
const EXPORT_ZEILEN = TABELLE.map((zeile) => zeile.join('\t'));
const VORSCHAU_ZEILEN = TABELLE.map((zeile) => zeile.slice(0, 3).join('\t'));
/** SHA-256 der beiden Tabellen samt Zeilenende; der Unit-Test rechnet sie nach. */
const EXPORT_SHA = '3362867bbe68fadfd5111c69b0ad99fb0f6bb125a9da0e7ddea921d43039e97e';
const VORSCHAU_SHA = 'c3b178c526445db37cb32f77ee4fe9110b0667732bac3c047b7b6a8acda5f325';

/** Auch die Dateien im Ausgang tragen diese Zeit, sonst widerspräche `ls -l` dem Status. */
const BEREITGESTELLT = '2026-04-18T00:20:00Z';
const STATUS_ZEILEN = [
  `paket=${PAKET}`,
  'status=bereitgestellt',
  'konto=timo',
  `zeit=${BEREITGESTELLT}`,
  'freigabe=RW-3074',
];
const VORSCHAU_INFO_ZEILE = `paket=${PAKET_VORSCHAU}`;
const EMPFANG_ZEILE = 'uebergabebeleg=offen';

/** Belegdateien dieser Episode; das Setup entfernt nur genau diese, nichts rekursiv. */
const BELEG_IDS = ['export-status', 'export-sha256'] as const;

/** Fiktive Konten sind gesperrt (`!` in /etc/shadow) und ohne Login-Shell; bestehende bleiben, wie sie sind. */
const KONTEN = [
  { uid: 1101, name: 'timo', klartext: 'Timo Kessler' },
  { uid: 1102, name: 'nadia', klartext: 'Nadia Brem' },
  { uid: 1103, name: 'margit', klartext: 'Margit Ostwind' },
] as const;

const ORDNER = [FAELLE, FALL, VORSCHAU];
const DATEIEN = [VORSCHAU_TSV, VORSCHAU_INFO, EXPORT, STATUS, EMPFANG];

const schreibe = (ziel: string, zeilen: readonly string[]) =>
  `printf '%s\\n' ${zeilen.map(sh).join(' ')} > ${sh(ziel)}`;

/**
 * Bash als root: legt den fiktiven Ausgangszustand an; jeder Fehler beendet das Skript mit Exit 1.
 * Jeder Programmstart kostet Zeit (Agent: 55 s), deshalb starten nur install, chown und touch, rm nur nach
 * einem früheren Lauf. Der Ausgang trägt das Sticky-Bit: azubi kann dort die eigene Exportdatei
 * verschieben, Status und Empfang (root) aber weder ändern noch löschen. Die Exportdatei bleibt
 * beschreibbar: Sonst fragt `mv` nach, wenn in der Quarantäne schon eine Kopie liegt.
 */
const SETUP = bash`set -eu
export LC_ALL=C
fehler() { echo "Staffel 2, Episode 5: $1" >&2; exit 1; }
if [ ! -d ${sh(BELEGE)} ] || [ -L ${sh(BELEGE)} ]; then fehler 'Der Belegordner fehlt.'; fi
for p in ${[...ORDNER, AUSGANG, QUARANTAENE].map(sh).join(' ')}; do
  if [ -L "$p" ] || { [ -e "$p" ] && [ ! -d "$p" ]; }; then fehler 'Ein Ordner der Episode ist belegt.'; fi
done
reste=()
for p in ${[...BELEG_IDS.map((id) => `${BELEGE}/${id}.txt`), `${QUARANTAENE}/export-07.tsv`, ...DATEIEN].map(sh).join(' ')}; do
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
install -d -o root -g azubi -m 1775 ${sh(AUSGANG)}
install -d -o azubi -g azubi -m 0755 ${sh(QUARANTAENE)}
${schreibe(VORSCHAU_TSV, VORSCHAU_ZEILEN)}
${schreibe(VORSCHAU_INFO, [VORSCHAU_INFO_ZEILE])}
${schreibe(STATUS, STATUS_ZEILEN)}
${schreibe(EMPFANG, [EMPFANG_ZEILE])}
${schreibe(EXPORT, EXPORT_ZEILEN)}
chown azubi:azubi ${sh(EXPORT)}
touch -d ${BEREITGESTELLT} ${[EXPORT, STATUS, EMPFANG].map(sh).join(' ')}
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

/** Alle fünf Angaben zum Paket im Ausgang; die Kennung der Vorschau gehört nicht dazu. */
const PRUEFE_STATUS = `${belegAnfang('export-status')}${bash`has ${sh(PAKET_VORSCHAU)} && exit 1
for z in ${STATUS_ZEILEN.map(sh).join(' ')}; do has "$z" || exit 1; done
exit 0
`}`;

/** Die Prüfsumme der unveränderten Exportdatei, mit oder ohne Dateinamen dahinter. */
const PRUEFE_SHA = `${belegAnfang('export-sha256')}${bash`has ${sh(EXPORT_SHA)}
`}`;

const DIAGNOSE_STATUS = `${diagnoseBelegAnfang(`${BELEGE}/export-status.txt`)}${bash`da=0
for z in ${STATUS_ZEILEN.map(sh).join(' ')}; do [[ $inhalt == *"$z"* ]] && da=$((da + 1)); done
if [[ $inhalt == *${sh(PAKET_VORSCHAU)}* ]]; then
  printf '%s\n' ${sh('Im Beleg steht der Status der Vorschau. Gesucht ist nur der aus dem Ausgang.')}
elif [ "$da" = 0 ]; then
  printf '%s\n' ${sh('Im Beleg fehlt der Status des Pakets. Er steht in info.txt im Ordner ausgang.')}
elif [ "$da" -lt ${String(STATUS_ZEILEN.length)} ]; then
  printf '%s\n' ${sh('Der Status im Beleg ist unvollständig. Die Datei info.txt hat fünf Zeilen, sichere sie ganz.')}
fi
exit 0
`}`;

const DIAGNOSE_SHA = `${diagnoseBelegAnfang(`${BELEGE}/export-sha256.txt`)}${bash`re='(^|[^0-9a-f])[0-9a-f]{64}([^0-9a-f]|$)'
if [[ $inhalt == *${EXPORT_SHA}* ]]; then
  exit 0
elif [[ $inhalt == *${VORSCHAU_SHA}* ]]; then
  printf '%s\n' ${sh('Das ist die Prüfsumme der Vorschau. Gesucht ist die der Exportdatei im Ausgang.')}
elif [[ $inhalt =~ $re ]]; then
  printf '%s\n' ${sh('Die Prüfsumme gehört nicht zur Exportdatei im Ausgang. Prüf, welche Datei du angegeben hast.')}
else
  printf '%s\n' ${sh('Im Beleg steht keine SHA-256-Prüfsumme. Sie hat 64 Zeichen, leite die Ausgabe von sha256sum um.')}
fi
exit 0
`}`;

/** Antwort: die Kennung aus dem Ausgang, mit oder ohne Bindestrich; die der Vorschau zählt nicht. */
const PRUEFE_PAKET = bash`export LC_ALL=C
set -f
q=${sh(STATUS)}
[ -f "$q" ] && [ ! -L "$q" ] || exit 1
paket=
while IFS= read -r z; do
  case $z in paket=*) paket=@{z#paket=} ;; esac
done < "$q"
a=@{ANTWORT//[[:space:]-]/}
[ -n "$paket" ] && [ "@{a^^}" = "@{paket//-/}" ]
`;

/** Antwort: der Wert hinter uebergabebeleg= in empfang.txt. */
const PRUEFE_UEBERGABE = bash`export LC_ALL=C
set -f
q=${sh(EMPFANG)}
[ -f "$q" ] && [ ! -L "$q" ] || exit 1
wert=
while IFS= read -r z; do
  case $z in uebergabebeleg=*) wert=@{z#uebergabebeleg=} ;; esac
done < "$q"
a=@{ANTWORT//[[:space:]]/}
[ -n "$wert" ] && [ "@{a,,}" = "$wert" ]
`;

/**
 * Gemeinsame Zustandslese für Prüfung und Diagnose der Quarantäne. da: der unveränderte Export liegt
 * dort, unter welchem Namen auch immer; fremd: eine andere Datei des Falls; rest: im Ausgang liegt
 * noch ein Exemplar des Exports; weg: unter dem alten Namen liegt nichts mehr.
 */
const QUARANTAENE_LESEN = bash`export LC_ALL=C
q=${sh(QUARANTAENE)}
o=${sh(EXPORT)}
soll=${sh(EXPORT_ZEILEN.map((zeile) => `${zeile}\n`).join(''))}
da=0; fremd=0; rest=0; weg=0; neu=0
if [ -d "$q" ] && [ ! -L "$q" ]; then
  for p in "$q"/*; do
    [ -f "$p" ] && [ ! -L "$p" ] || continue
    IFS= read -r -d '' -n 65536 inhalt < "$p"
    if [[ $inhalt == "$soll" ]]; then da=1
    elif [[ $inhalt == *${sh(VORSCHAU_ZEILEN[0])}$'\n'* || $inhalt == *paket=* || $inhalt == *uebergabebeleg=* ]]; then fremd=1; fi
  done
fi
for p in ${sh(AUSGANG)}/*; do
  [ -f "$p" ] && [ ! -L "$p" ] || continue
  IFS= read -r -d '' -n 65536 inhalt < "$p"
  if [[ $inhalt == "$soll" ]]; then rest=1; elif [ "$p" = "$o" ]; then neu=1; fi
done
[ ! -e "$o" ] && [ ! -L "$o" ] && weg=1
`;

/** Der Export liegt unverändert in ~/quarantaene/, im Ausgang liegt keiner mehr. */
const PRUEFE_QUARANTAENE = bash`${QUARANTAENE_LESEN}[ "$da" = 1 ] && [ "$fremd" = 0 ] && [ "$rest" = 0 ] && [ "$weg" = 1 ]
`;

/** Kopiert statt verschoben, zu viel, verändert oder verschwunden; der Anfang bleibt ohne Meldung. */
const DIAGNOSE_QUARANTAENE = bash`${QUARANTAENE_LESEN}if [ "$neu" = 1 ]; then
  printf '%s\n' ${sh('Die Exportdatei im Ausgang ist nicht mehr im Originalzustand. „Neu starten“ stellt den Fall wieder her.')}
elif [ "$da" = 1 ] && [ "$rest" = 1 ]; then
  printf '%s\n' ${sh('Der Export liegt noch im Ausgang, in der Quarantäne nur eine Kopie. Verschieben, nicht kopieren.')}
elif [ "$da" = 1 ] && [ "$fremd" = 1 ]; then
  printf '%s\n' ${sh('In ~/quarantaene/ liegt noch eine andere Datei aus dem Fall. Nur der Export gehört dorthin.')}
elif [ "$da" = 0 ] && [ "$weg" = 1 ] && [ "$rest" = 0 ]; then
  printf '%s\n' ${sh('Der Export fehlt im Ausgang, liegt aber nicht unverändert in ~/quarantaene/. Verschieb ihn dorthin. Ist er gelöscht, hilft „Neu starten“.')}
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

const schrittPaket: ErmittlungsSchritt = {
  art: 'ablesen',
  id: 'export-paket',
  title: 'Lies die Kennung des Pakets ab',
  pager: [
    'Zehn nach drei. Der Entwurf mit den Kundendaten war kein Versehen, jemand hat daraus ein Paket gemacht. Margit legt ihr Telefon auf den Tisch und stellt Alex laut.',
    '„Um sechs will ich einen Bericht“, sagt sie. „Ist etwas rausgegangen oder nicht?“ Alex antwortet: „Das wissen wir erst, wenn es irgendwo steht. Schau nach, was bereitliegt.“',
    'Alles zum Fall liegt in ~/faelle/05. Im Ordner vorschau zeigt der Export drei Spalten, wie freigegeben. Was zur Abholung bereitliegt, steht im Ordner ausgang. Belege legst du wieder in ~/belege/ ab.',
    'Schritt 1: In beiden Ordnern liegt eine info.txt, und jede nennt eine Kennung hinter paket=. Trag unten die Kennung aus dem Ausgang ein.',
  ],
  verify: 'false',
  antwort: {
    frage: 'Welche Paketkennung steht im Ausgang?',
    format: 'Wert hinter paket=',
    pruefung: PRUEFE_PAKET,
  },
  tipps: [
    'Vorschau und Ausgang haben ähnliche Kennungen. Es zählt die aus dem Ordner ausgang.',
    'ls zeigt, was in einem Ordner liegt, cat den Inhalt einer Datei. Lies ~/faelle/05/ausgang/info.txt.',
    `${LOESUNG}Die Kennung im Ausgang lautet ${PAKET}.`,
  ],
};

const schrittStatus: ErmittlungsSchritt = {
  art: 'sichern',
  id: 'export-status',
  title: 'Sichere den Status des Pakets',
  pager: [
    'Schritt 2: Die info.txt im Ausgang hält auch fest, welches Konto das Paket bereitgestellt hat, wann und unter welcher Freigabe.',
    'Sichere die ganze Datei als ~/belege/export-status.txt. Du kannst sie kopieren oder ihren Inhalt umleiten. Liegt der Beleg schon da, drück im Terminal einmal Enter, dann wird neu geprüft.',
  ],
  verify: PRUEFE_STATUS,
  diagnose: DIAGNOSE_STATUS,
  tipps: [
    'Der Beleg soll dieselben fünf Zeilen haben wie das Original im Ausgang.',
    'cp kopiert eine Datei: erst die Quelle, dann das Ziel. Das Ziel darf anders heißen als die Quelle.',
    `${LOESUNG}cp ~/faelle/05/ausgang/info.txt ~/belege/export-status.txt`,
  ],
};

const schrittUebergabe: ErmittlungsSchritt = {
  art: 'ablesen',
  id: 'uebergabe-status',
  title: 'Prüfe, ob eine Übergabe belegt ist',
  pager: [
    '„Bereitgestellt“, liest Margit vor. „Also ist es weg.“ Alex widerspricht: „Bereitgestellt heißt, es lag da. Ob es jemand abgeholt hat, ist eine andere Frage.“',
    'Im Ausgang liegt dazu die Datei empfang.txt. Trag unten den Wert ein, der dort hinter uebergabebeleg= steht.',
  ],
  verify: 'false',
  antwort: {
    frage: 'Welchen Stand hat der Übergabebeleg?',
    format: 'Wert hinter uebergabebeleg=',
    pruefung: PRUEFE_UEBERGABE,
  },
  tipps: [
    'Die Datei liegt im selben Ordner wie der Status des Pakets.',
    'cat zeigt den Inhalt von ~/faelle/05/ausgang/empfang.txt. Gefragt ist nur das Wort hinter dem Gleichheitszeichen.',
    `${LOESUNG}Der Übergabebeleg steht auf offen.`,
  ],
};

const schrittSha: ErmittlungsSchritt = {
  art: 'sichern',
  id: 'export-sha256',
  title: 'Sichere die Prüfsumme der Exportdatei',
  pager: [
    'Zweite Spur: die Exportdatei selbst. Sie liegt in ~/faelle/05/ausgang und endet auf .tsv. Bevor du sie bewegst, nimmst du ihren Fingerabdruck.',
    'Der Befehl sha256sum berechnet aus dem Inhalt einer Datei eine Prüfsumme mit 64 Zeichen. Ändert sich in der Datei ein einziges Zeichen, kommt eine andere Summe heraus. So kannst du später zeigen, dass niemand die Datei verändert hat.',
    'Sichere die Prüfsumme der Exportdatei als ~/belege/export-sha256.txt. Der Dateiname dahinter darf stehen bleiben.',
  ],
  verify: PRUEFE_SHA,
  diagnose: DIAGNOSE_SHA,
  tipps: [
    'Mit ls findest du den Namen der Exportdatei im Ordner ausgang. Die Tabelle im Ordner vorschau ist eine andere.',
    'Hinter sha256sum steht die Datei, deren Prüfsumme du brauchst. Mit > schreibst du die Ausgabe in den Beleg.',
    `${LOESUNG}sha256sum ~/faelle/05/ausgang/export-07.tsv > ~/belege/export-sha256.txt`,
  ],
};

const schrittQuarantaene: ErmittlungsSchritt = {
  art: 'ordnen',
  id: 'export-quarantaene',
  title: 'Verschiebe den Export in die Quarantäne',
  pager: [
    'Solange die Datei im Ausgang liegt, kann sie jemand abholen. Löschen darfst du sie nicht, sie ist ein Beweis.',
    'Verschiebe die Exportdatei unverändert nach ~/quarantaene/. Status und Empfang bleiben im Ausgang, die Vorschau bleibt, wo sie ist. Liegt der Export schon dort, drück im Terminal einmal Enter, dann wird neu geprüft.',
    'Wenn du magst, lass sha256sum danach noch einmal über die Datei in der Quarantäne laufen. Es muss dieselbe Prüfsumme herauskommen.',
  ],
  verify: PRUEFE_QUARANTAENE,
  diagnose: DIAGNOSE_QUARANTAENE,
  tipps: [
    'Eine Kopie reicht nicht. Im Ausgang darf der Export danach nicht mehr liegen.',
    'mv verschiebt eine Datei: erst die Quelle, dann das Ziel. Das Ziel ist hier der Ordner ~/quarantaene/.',
    `${LOESUNG}mv ~/faelle/05/ausgang/export-07.tsv ~/quarantaene/`,
  ],
};

export const episode5: Ermittlung = {
  nr: 5,
  id: 'letzter-export',
  titel: 'Der letzte Export',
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
    {
      id: 'ausgang',
      titel: 'Ausgang',
      schritte: [schrittPaket, schrittStatus, schrittUebergabe],
    },
    { id: 'sicherung', titel: 'Sicherung', schritte: [schrittSha, schrittQuarantaene] },
  ],
  vorwurf: {
    verdaechtige: [
      {
        id: 'timo',
        name: 'Timo Kessler',
        rolle: 'Systemadministrator, sagt, er habe nur eine Vorschau erzeugt',
        portraet: bildUrl(timoBild),
      },
      {
        id: 'nadia',
        name: 'Nadia Brem',
        rolle: 'Datenbankverwaltung, sagt, sie habe den Ausgang nie geöffnet',
        portraet: bildUrl(nadiaBild),
      },
      {
        id: 'margit',
        name: 'Margit Ostwind',
        rolle: 'Geschäftsführerin, sagt, sie habe nur Messwerte freigegeben',
        portraet: bildUrl(margitBild),
      },
    ],
    taeterId: 'timo',
    // Reihenfolge wie in der Aktenwand (nach Dateiname), damit der Vorwurf-Dialog gleich sortiert.
    belege: [
      {
        id: 'export-sha256',
        beschreibung:
          'Die Prüfsumme hält fest, welche Datei im Ausgang lag. Jede spätere Änderung fällt damit auf.',
        spurId: 'sicherung',
        stuetzt: 'timo',
        verify: PRUEFE_SHA,
      },
      {
        id: 'export-status',
        beschreibung:
          'Der Status nennt das Paket im Ausgang, die Freigabe und das Konto, das es bereitgestellt hat.',
        spurId: 'ausgang',
        stuetzt: 'timo',
        verify: PRUEFE_STATUS,
      },
    ],
    mindestBelege: 2,
    jedeSpur: true,
    antworten: {
      richtig: [
        `Das passt zusammen: Timos Konto hat ${PAKET} im Ausgang bereitgestellt, mit Kundenreferenz und Kontakt. Eine Vorschau war das nicht.`,
        'Ob jemand das Paket abgeholt hat, ist nicht belegt. Der Übergabebeleg steht auf offen, und genau so gehört es in den Bericht.',
      ],
      falschePerson: [
        'Diese Person passt nicht zu deinen Belegen. Eine Freigabe oder die Arbeit mit der Datenbank bringt noch kein Paket in den Ausgang.',
        'Such das Konto, das der Status des Pakets hinter konto= nennt.',
      ],
      zuWenigBelege: [
        'Die Person könnte stimmen, aber die Begründung trägt noch nicht. Ein Beleg allein zeigt entweder, wer ein Paket bereitgestellt hat, oder welche Datei es war.',
        'Du brauchst Belege aus beiden Spuren: den Status aus dem Ausgang und die Prüfsumme der Exportdatei.',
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
      'Eigene Belege unter ~/belege/ und das Verschobene unter ~/quarantaene/ darfst du anlegen und ändern. Aus dem Ausgang darfst du die Exportdatei verschieben, alles andere dort nur lesen.',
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
    id: 'export',
    titel: 'Der letzte Export',
    beschreibung: `${PAKET} lag mit fünf Spalten im Ausgang, bereitgestellt von Timos Konto. Eine Abholung ist nicht belegt.`,
    code: 'S2-E5-EXPORT',
  },
  szene: [
    'Margit schreibt „bereitgestellt“ auf ihren Block und unterstreicht es. Dahinter setzt sie ein Fragezeichen. „Mehr haben wir nicht?“',
    '„Mehr wissen wir nicht“, sagt Alex. „Das ist ein Unterschied, und der muss im Bericht stehen.“',
    'Der Export liegt unverändert in der Quarantäne, der Ausgang ist leer bis auf Status und Empfang. Damit ist Episode 5 abgeschlossen. Bis sechs Uhr bleibt noch Zeit.',
  ],
};

/** Werkzeugkasten der Hilfe; Begriffe und Beispiele stammen aus dem gemeinsamen Glossar. */
export const episode5Werkzeuge = tools('ls', 'cat', 'cp', '>', 'mv');
