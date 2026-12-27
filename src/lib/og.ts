/**
 * SVG → PNG renderer for dynamic Open-Graph images (Systemwerk-Look, D-24).
 *
 * Dunkler Grund, Tinte, Logo und die Schrift Archivo (statische, breite Instanz);
 * die Karten kommen ohne Verlauf, Glow und Filter aus. Das Layout steht in
 * docs/DESIGN_SYSTEM.md (Abschnitt "OG-Bilder").
 *
 * Renders via resvg with fonts loaded explicitly from bundled files. resvg's
 * font loader cannot parse woff2, and the minimal Alpine production container
 * ships no system fonts — relying on `loadSystemFonts` therefore produced
 * text-less (background-only) OG images in production. Bundling the OTF/TTF
 * files makes rendering deterministic in dev and prod alike.
 *
 * Diese Datei bleibt ohne relative Importe und ohne Sprachmittel, die sich nicht
 * durch reines Entfernen der Typen ausführen lassen: Ein Banner-Werkzeug kann sie
 * direkt mit Node laden (`--experimental-strip-types`).
 */

import { Resvg } from '@resvg/resvg-js';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

export type OgCardInput = {
  title: string;
  kicker?: string;
  meta?: string;
};

const WIDTH = 1200;
const HEIGHT = 630;
const MARGIN = 72;
const RIGHT = WIDTH - MARGIN;
const TITLE_WIDTH = WIDTH - 2 * MARGIN;

// Farben: dunkler Grund und Tinte der Karten. Nebentext (--muted) und Linie (--line)
// folgen systemwerk.css; MUTED hat auf PAPER einen Kontrast von über 8:1.
export const PAPER = '#07090b';
export const INK = '#eef1f3';
export const MUTED = '#a9b0b6';
export const LINE = '#2a2e32';

// Family names as embedded in the bundled font files (name table id 1).
// ArchivoOG-Wide.ttf ist eine statische Instanz von Archivo (wdth 115, wght 560).
const DISPLAY_FAMILY = 'Archivo OG Wide';
const MONO_FAMILY = 'Geist Mono';

// Logo: Bogen und Keil, Pfade unverändert aus public/brand/as-mark.svg (Zeichnung 213,4 x 182
// Einheiten ab x = 0,1 und y = -0,4). Orange kommt nur im Logo vor, nie als Akzent.
export const LOGO_ARC = '#eceeef';
export const LOGO_WEDGE = '#ef622e';
const MARK_ARC =
  'M13.2 181.6C6 181.6 0.1 175.7 0.1 168.6L0.1 101.8C0.1 47.6 53.1 -0.4 114.5 -0.4C160.1 -0.4 196.2 19.4 211.6 63C196.4 66.6 179.9 74.8 165.6 83.4C157.9 57.7 140.8 42.8 116.4 42.8C78.7 42.8 48.5 74.7 48.5 112.3L48.5 134.6C48.5 146.4 58 155.8 69.8 155.8L77.9 155.8C84.6 155.8 90 161.2 90 167.9C90 176.2 84.6 181.6 77.9 181.6Z';
const MARK_WEDGE =
  'M132.1 181.5C130.1 181.5 128.5 180 128.5 178L128.5 172.3C128.5 122.5 165.3 86.6 209.3 80.7C211.9 80.3 213.5 81.5 213.5 85L213.5 178C213.5 180 211.9 181.5 209.9 181.5Z';
const MARK_SIZE = 64;
const MARK_SCALE = 0.3;
// Bündig mit dem Titel am linken Rand, in der Höhe mittig im 64-px-Feld.
const MARK_Y = MARGIN + 4.8;

const FALLBACK_TITLE = 'alex-schneider.dev';
const MAX_TITLE_CHARS = 300;
const MAX_KICKER_CHARS = 40;
const MAX_META_CHARS = 52;

// Platz in der Titelzeile: etwas weniger als die volle Breite, damit Rundungen und
// Zeichenüberhänge der Schrift nie bis an den Rand reichen.
const TITLE_FIT = TITLE_WIDTH * 0.98;
const TITLE_TRACKING_EM = -0.02;
const TITLE_FIRST_BASELINE = 280;
const TITLE_LINE_HEIGHT = 1.05;

/**
 * Resolve the bundled OG font files. In the SSR production build
 * (`node ./dist/server/entry.mjs`, cwd `/app`) public assets live under
 * `dist/client`; in dev they live under `public`. Returns [] when no
 * bundled fonts are found so the caller can fall back to system fonts.
 * `exists` und `cwd` sind austauschbar, damit der Zweig ohne Schriften testbar ist.
 */
export function loadFontFiles(
  exists: (path: string) => boolean = existsSync,
  cwd: string = process.cwd()
): string[] {
  const files = ['ArchivoOG-Wide.ttf', 'GeistMono-Regular.ttf'];
  const dirs = [join(cwd, 'dist/client/fonts/og'), join(cwd, 'public/fonts/og')];
  for (const dir of dirs) {
    const paths = files.map((f) => join(dir, f));
    if (paths.every((p) => exists(p))) return paths;
  }
  // Nicht still auf System-Fonts fallen: in minimalen Prod-Containern (Alpine)
  // gibt es keine, was wieder text-lose OG-Bilder ergäbe. Sichtbar loggen, damit
  // ein fehlgeschlagenes Asset-Copy beim Deploy sofort auffällt.
  console.warn(
    '[og] Keine gebündelten Fonts (ArchivoOG-Wide.ttf, GeistMono-Regular.ttf) unter public/fonts/og bzw. dist/client/fonts/og gefunden — Fallback auf System-Fonts. In minimalen Containern (Alpine) bleibt OG-Text dann leer.'
  );
  return [];
}

/** resvg-Schriftoptionen: gebündelte Dateien, sonst Systemschriften. */
export function fontOptions(files: string[]) {
  return files.length
    ? { loadSystemFonts: false, fontFiles: files, defaultFontFamily: DISPLAY_FAMILY }
    : { loadSystemFonts: true, defaultFontFamily: 'sans-serif' };
}

// Je Prozess einmal aufgelöst.
const FONT_FILES = loadFontFiles();

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function isXmlChar(cp: number): boolean {
  return (
    cp === 0x9 ||
    cp === 0xa ||
    cp === 0xd ||
    (cp >= 0x20 && cp <= 0xd7ff) ||
    (cp >= 0xe000 && cp <= 0xfffd) ||
    (cp >= 0x10000 && cp <= 0x10ffff)
  );
}

/** Entfernt für XML unzulässige Zeichen, fasst Leerraum zusammen und trimmt. */
function cleanText(text: string): string {
  let out = '';
  for (const ch of text) {
    if (isXmlChar(ch.codePointAt(0)!)) out += ch;
  }
  return out.replace(/\s+/g, ' ').trim();
}

/** Schneidet nach Zeichen (nicht nach UTF-16-Einheiten), damit kein Surrogatpaar zerreißt. */
function cut(text: string, count: number): string {
  return Array.from(text).slice(0, Math.max(0, count)).join('');
}

/** Kürzt auf höchstens `max` Zeichen; ein gekürzter Text endet mit "…". */
function clip(text: string, max: number): string {
  const chars = Array.from(text);
  if (chars.length <= max) return text;
  return cut(text, max - 1).trimEnd() + '…';
}

// Vorschubbreiten der Display-Schrift in Tausendstel Em, gemessen an ArchivoOG-Wide.ttf
// (auf 4 gerundet) und nach Breite gruppiert. Zeichen ohne Eintrag: Versalien 800, übrige
// lateinische Zeichen 660, ostasiatische Schriftzeichen und Emoji 1000.
const ADVANCE_GROUPS: ReadonlyArray<readonly [number, string]> = [
  [224, "'"],
  [244, '`'],
  [264, 'ijl'],
  [276, ' |‘’'],
  [300, ',.'],
  [304, '!/\\'],
  [312, ':;'],
  [316, 'I'],
  [324, '[]'],
  [352, '(){}'],
  [372, 'f'],
  [384, '-·'],
  [388, 't'],
  [400, 'r'],
  [420, '"*'],
  [480, '„“”'],
  [576, '_z–'],
  [596, 'vy'],
  [608, '$s'],
  [620, 'kx'],
  [624, '1'],
  [640, '7'],
  [648, '?JLc'],
  [656, 'hnuü'],
  [660, 'aä'],
  [664, '4e'],
  [668, 'bdgpq'],
  [676, '#'],
  [680, '02oö'],
  [684, '+3569<=>^~'],
  [692, '8'],
  [704, 'ß'],
  [716, 'F'],
  [732, 'T'],
  [752, 'Z'],
  [776, 'S'],
  [780, 'PVY'],
  [788, 'E'],
  [816, 'BK'],
  [820, 'X'],
  [824, 'AÄ'],
  [836, '&R'],
  [852, 'D'],
  [856, 'CUÜ'],
  [872, 'HNw'],
  [920, '…'],
  [924, 'OQÖ'],
  [928, 'G'],
  [1000, 'M'],
  [1016, 'm'],
  [1036, '%'],
  [1088, 'W'],
  [1152, '—'],
  [1164, '@'],
];

const ADVANCE = new Map<string, number>();
for (const [width, chars] of ADVANCE_GROUPS) {
  for (const ch of chars) ADVANCE.set(ch, width);
}

function advance(ch: string): number {
  const known = ADVANCE.get(ch);
  if (known !== undefined) return known;
  const cp = ch.codePointAt(0)!;
  if (cp >= 0x2e80) return 1000;
  // Umlaute und Akzente: Breite des Grundbuchstabens.
  const base = ch.normalize('NFD')[0]!;
  if (base !== ch && ADVANCE.has(base)) return ADVANCE.get(base)!;
  return ch !== ch.toLowerCase() ? 800 : 660;
}

/** Breite eines Titeltexts in px bei der Schriftgröße `size` (inklusive Laufweite). */
function measure(text: string, size: number): number {
  let em = 0;
  for (const ch of text) em += advance(ch) / 1000 + TITLE_TRACKING_EM;
  return em * size;
}

const fits = (text: string, size: number) => measure(text, size) <= TITLE_FIT;

/** Bricht an Leerzeichen um; Wörter über der Zeilenbreite werden hart getrennt. */
function wrapAll(text: string, size: number): string[] {
  const lines: string[] = [];
  let current = '';
  for (const raw of text.split(' ')) {
    let word = raw;
    while (!fits(word, size)) {
      if (current) {
        lines.push(current);
        current = '';
      }
      let head = '';
      for (const ch of word) {
        if (!fits(head + ch, size)) break;
        head += ch;
      }
      // Mindestens ein Zeichen je Zeile, sonst käme die Schleife nie voran.
      if (!head) head = Array.from(word)[0]!;
      lines.push(head);
      word = word.slice(head.length);
    }
    if (!word) continue;
    if (!current) current = word;
    else if (fits(`${current} ${word}`, size)) current = `${current} ${word}`;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/** Kürzt eine Zeile so, dass sie samt "…" in die Titelbreite passt. */
function ellipsize(line: string, size: number): string {
  const chars = Array.from(line);
  while (chars.length > 0 && !fits(`${chars.join('').trimEnd()}…`, size)) chars.pop();
  const kept = chars.join('');
  // Am letzten Leerzeichen oder Bindestrich kürzen, nicht mitten im Wort. Eine Zeile aus
  // einem einzigen langen Wort behält den harten Schnitt.
  const inWord =
    kept.length < line.length && /[\s-]/.test(kept) && !/^[\s-]/.test(line.slice(kept.length));
  const whole = inWord ? kept.replace(/[^\s-]*$/, '') : kept;
  return `${whole.replace(/[\s-]+$/, '')}…`;
}

/**
 * Größenleiter (UI-SPEC): 80 px bis zwei Zeilen, 72 px bei drei Zeilen, sonst 64 px mit
 * höchstens drei Zeilen; was nicht passt, endet auf der dritten Zeile mit "…".
 */
function fitTitle(rawTitle: string): { lines: string[]; size: number } {
  const text = cut(cleanText(rawTitle), MAX_TITLE_CHARS).trim() || FALLBACK_TITLE;

  const at80 = wrapAll(text, 80);
  if (at80.length <= 2) return { lines: at80, size: 80 };

  const at72 = wrapAll(text, 72);
  if (at72.length <= 3) return { lines: at72, size: 72 };

  const at64 = wrapAll(text, 64);
  if (at64.length <= 3) return { lines: at64, size: 64 };

  const kept = at64.slice(0, 3);
  kept[2] = ellipsize(kept[2]!, 64);
  return { lines: kept, size: 64 };
}

function num(value: number): string {
  return String(Number(value.toFixed(2)));
}

type Card = {
  /** Art des Eintrags ("Blog", "Projekt"), klein neben der Bildmarke. */
  kind?: string;
  titleLines: string[];
  titleSize: number;
  /** Zeile unter dem Titel; nur das Standard-Banner nutzt sie. */
  subline?: string;
  footerRight?: string;
  /** Foto-URI (data:) für das Standard-Banner; es läuft links in PAPER aus. */
  photo?: string;
};

// Das Foto des Banners ist 16:9 und wird auf Bildhöhe skaliert, rechts angeschnitten.
const PHOTO_X = 290;
const PHOTO_WIDTH = Math.round((HEIGHT * 16) / 9);
const FADE_SOLID_X = 470;
const FADE_END_X = 860;

function buildCard(card: Card): string {
  const { kind, titleLines, titleSize, subline, footerRight, photo } = card;
  const lineStep = titleSize * TITLE_LINE_HEIGHT;
  const tracking = num(TITLE_TRACKING_EM * titleSize);

  const titleSvg = titleLines
    .map(
      (line, i) =>
        `<text x="${MARGIN}" y="${num(TITLE_FIRST_BASELINE + i * lineStep)}" font-family="${DISPLAY_FAMILY}" font-size="${titleSize}" letter-spacing="${tracking}" fill="${INK}">${escapeXml(line)}</text>`
    )
    .join('\n  ');

  const lastBaseline = TITLE_FIRST_BASELINE + (titleLines.length - 1) * lineStep;
  const sublineSvg = subline
    ? `<text x="${MARGIN}" y="${num(lastBaseline + 72)}" font-family="${DISPLAY_FAMILY}" font-size="32" fill="${MUTED}">${escapeXml(subline)}</text>`
    : '';

  const kindSvg = kind
    ? `<text x="${MARGIN + MARK_SIZE + 24}" y="${MARGIN + 42}" font-family="${DISPLAY_FAMILY}" font-size="28" fill="${MUTED}">${escapeXml(kind)}</text>`
    : '';

  const metaSvg = footerRight
    ? `<text x="${RIGHT}" y="582" text-anchor="end" font-family="${DISPLAY_FAMILY}" font-size="24" fill="${MUTED}">${escapeXml(footerRight)}</text>`
    : '';

  const photoSvg = photo
    ? `<image href="${photo}" x="${PHOTO_X}" y="0" width="${PHOTO_WIDTH}" height="${HEIGHT}" preserveAspectRatio="xMidYMid slice"/>
  <defs><linearGradient id="fade" x1="${FADE_SOLID_X}" y1="0" x2="${FADE_END_X}" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${PAPER}"/><stop offset="1" stop-color="${PAPER}" stop-opacity="0"/></linearGradient></defs>
  <rect width="${FADE_END_X}" height="${HEIGHT}" fill="url(#fade)"/>`
    : '';

  // Auf dem Banner steht die Fußzeile ohne Linie, damit sie nicht über das Foto läuft.
  const ruleSvg = photo
    ? ''
    : `<line x1="${MARGIN}" y1="534" x2="${RIGHT}" y2="534" stroke="${LINE}" stroke-width="2"/>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <rect width="${WIDTH}" height="${HEIGHT}" fill="${PAPER}"/>
  ${photoSvg}

  <!-- mark -->
  <g transform="translate(${MARGIN} ${MARK_Y}) scale(${MARK_SCALE})">
    <path d="${MARK_ARC}" fill="${LOGO_ARC}"/>
    <path d="${MARK_WEDGE}" fill="${LOGO_WEDGE}"/>
  </g>
  ${kindSvg}

  <!-- title -->
  ${titleSvg}
  ${sublineSvg}

  <!-- footer -->
  ${ruleSvg}
  <text x="${MARGIN}" y="582" font-family="${MONO_FAMILY}" font-size="24" fill="${INK}">alex-schneider.dev</text>
  ${metaSvg}
</svg>`;
}

function renderCard(card: Card): Buffer {
  const resvg = new Resvg(buildCard(card), {
    background: PAPER,
    fitTo: { mode: 'width', value: WIDTH },
    font: fontOptions(FONT_FILES),
  });
  return resvg.render().asPng();
}

/** "BLOG" → "Blog": die Art des Eintrags steht klein neben der Marke, nicht in Versalien. */
function kindLabel(text: string): string {
  const [first = '', ...rest] = Array.from(text.toLowerCase());
  return first.toUpperCase() + rest.join('');
}

export async function renderOgPng({ title, kicker, meta }: OgCardInput): Promise<Buffer> {
  const { lines, size } = fitTitle(title);
  const kind = kindLabel(clip(cleanText(kicker ?? ''), MAX_KICKER_CHARS));
  const cleanMeta = clip(cleanText(meta ?? ''), MAX_META_CHARS);
  return renderCard({
    kind: kind || undefined,
    titleLines: lines,
    titleSize: size,
    footerRight: cleanMeta || undefined,
  });
}

/**
 * Standard-Banner (`public/media/alexle135-og-banner.png`): Marke, Name und Leitsatz auf
 * dem Hero-Foto, das links in PAPER ausläuft. `photo` ist das Foto als data-URI (JPEG oder
 * PNG; resvg liest dort kein WebP zuverlässig); ohne Foto entsteht die reine Textfläche.
 * Erzeugt wird die Datei einmalig mit einem kleinen Skript, das diese Funktion aufruft.
 */
export async function renderOgBannerPng(photo?: string): Promise<Buffer> {
  return renderCard({
    titleLines: ['Alexander', 'Schneider'],
    titleSize: 80,
    subline: 'Server, Agenten und ein Krimi',
    photo,
  });
}
