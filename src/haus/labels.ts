/** Text in the rooms, painted on canvases with the font of the website. */
import { CanvasTexture, SRGBColorSpace } from 'three';
import type { HouseContent, HouseProject } from './content';
import { COMPARTMENTS } from './shelf';

const INK = '#eceeef';
const MUTED = '#a9b0b6';
const ACCENT = '#b9dcee';
/** Print on paper. */
const BLACK = '#1d2124';
const GREY = '#575e63';
const FONT = 'Archivo, system-ui, sans-serif';

type Paint = (c: CanvasRenderingContext2D, width: number, height: number) => void;

export function paint(width: number, height: number, draw: Paint): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d')!;
  context.textBaseline = 'alphabetic';
  draw(context, width, height);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Transparent pixels keep the colour of the text, otherwise its edges turn dark. */
export function font(c: CanvasRenderingContext2D, size: number, weight = 600) {
  c.font = `${weight} ${size}px ${FONT}`;
  if ('fontStretch' in c) c.fontStretch = 'expanded';
}

function fit(c: CanvasRenderingContext2D, text: string, size: number, max: number, weight = 600) {
  font(c, size, weight);
  const width = c.measureText(text).width;
  if (width > max) font(c, (size * max) / width, weight);
}

/** Lines of a text that fit into a width; `c` has its font already. */
export function wrap(c: CanvasRenderingContext2D, text: string, max: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const longer = line ? `${line} ${word}` : word;
    if (line && c.measureText(longer).width > max) {
      lines.push(line);
      line = word;
    } else line = longer;
  }
  return line ? [...lines, line] : lines;
}

/** Paragraphs in the largest size that fits between `top` and the lower margin. */
function text(
  c: CanvasRenderingContext2D,
  paragraphs: readonly string[],
  {
    x,
    top,
    bottom,
    width,
    size,
  }: { x: number; top: number; bottom: number; width: number; size: number }
) {
  for (let s = size; s > 12; s -= 1) {
    font(c, s, 400);
    const blocks = paragraphs.map((paragraph) => wrap(c, paragraph, width));
    const step = s * 1.42;
    const high = blocks.reduce((sum, lines) => sum + lines.length * step + s * 0.7, 0);
    if (high > bottom - top) continue;
    let y = top;
    for (const lines of blocks) {
      for (const line of lines) c.fillText(line, x, (y += step));
      y += s * 0.7;
    }
    return;
  }
}

export const fontsReady = (): Promise<unknown> =>
  Promise.all([document.fonts.load(`600 40px Archivo`), document.fonts.load(`400 40px Archivo`)]);

const DIRECTION: Record<string, string> = {
  werkstatt: '→',
  serverraum: '→',
  bibliothek: '→',
  wohnzimmer: '→',
  briefkasten: '←',
};

export function labelTexture(tag: string, content: HouseContent): CanvasTexture {
  const [kind, name] = tag.split(':');
  const room = content.rooms.find(({ id }) => id === name);
  if (kind === 'sign' && room)
    return paint(640, 200, (c, w) => {
      c.fillStyle = INK;
      fit(c, room.title, 84, w - 60);
      c.fillText(room.title, 30, 98);
      c.fillStyle = MUTED;
      fit(c, room.topic, 42, w - 60, 400);
      c.fillText(room.topic, 31, 158);
    });
  if (tag === 'greeting')
    return paint(1536, 210, (c, w) => {
      const text = content.greeting.lines.join(' ');
      c.fillStyle = INK;
      c.textAlign = 'center';
      fit(c, text, 130, w - 40, 600);
      c.fillText(text, w / 2, 148);
    });
  if (tag === 'directory')
    return paint(820, 1200, (c, w) => {
      const rows = content.rooms.filter(({ id }) => id !== 'flur');
      rows.forEach((row, i) => {
        const y = 60 + i * 226;
        c.strokeStyle = '#4a5157';
        c.lineWidth = 2;
        if (i) {
          c.beginPath();
          c.moveTo(50, y - 6);
          c.lineTo(w - 50, y - 6);
          c.stroke();
        }
        c.fillStyle = INK;
        c.textAlign = 'left';
        fit(c, row.title, 88, w - 220);
        c.fillText(row.title, 48, y + 100);
        c.fillStyle = MUTED;
        fit(c, row.topic, 44, w - 220, 400);
        c.fillText(row.topic, 50, y + 162);
        c.fillStyle = ACCENT;
        c.textAlign = 'right';
        font(c, 76, 400);
        c.fillText(DIRECTION[row.id] ?? '', w - 48, y + 104);
      });
    });
  const station = (id: string) => content.stations.find((entry) => entry.id === id);
  if (kind === 'plate')
    return paint(name === 'post' ? 860 : 1100, name === 'post' ? 160 : 100, (c, w, h) => {
      const title = name === 'post' ? 'Alexander Schneider' : (station(name)?.title ?? '');
      c.fillStyle = INK;
      if (name === 'post') c.textAlign = 'center';
      fit(c, title, h * 0.56, w - 40);
      c.fillText(title, name === 'post' ? w / 2 : 20, h * 0.7);
    });
  if (kind === 'print')
    return paint(920, 1360, (c, w, h) => {
      const point = station('grundsaetze')?.points?.[Number(name)];
      if (!point) return;
      c.fillStyle = BLACK;
      let y = 60;
      for (let size = 112; size > 40; size -= 4) {
        font(c, size, 600);
        const lines = wrap(c, point.label ?? '', w - 120);
        if (lines.length > 4 || lines.some((line) => c.measureText(line).width > w - 120)) continue;
        for (const line of lines) c.fillText(line, 60, (y += size * 1.08));
        break;
      }
      c.fillStyle = GREY;
      text(c, [point.text], {
        x: 62,
        top: Math.max(y + 60, h * 0.5),
        bottom: h - 60,
        width: w - 124,
        size: 58,
      });
    });
  if (kind === 'page') {
    const [id, side] = name.split('-');
    const {
      title,
      text: lines,
      points,
    } = station(id) ?? { title: '', text: [], points: undefined };
    const right = side === '2';
    return paint(780, id === 'weg' ? 1053 : 1122, (c, w, h) => {
      c.fillStyle = BLACK;
      if (!right) {
        fit(c, title, 70, w - 96);
        c.fillText(title, 48, 120);
      }
      const body = right
        ? (points?.map((point) => `– ${point.text}`) ?? lines.slice(1))
        : lines.slice(0, 1);
      text(c, body, { x: 48, top: right ? 50 : 150, bottom: h - 40, width: w - 96, size: 46 });
    });
  }
  if (tag === 'terminal')
    return paint(1024, 642, (c, w, h) => {
      c.fillStyle = '#14181a';
      c.fillRect(0, 0, w, h);
      c.font = '500 34px "Geist Mono", ui-monospace, monospace';
      const row = (y: number, command: string) => {
        c.fillStyle = '#4ade80';
        c.fillText('~/haus $', 40, y);
        c.fillStyle = '#e7e4da';
        c.fillText(command, 230, y);
      };
      row(76, 'ls');
      content.rooms.forEach(({ title }, i) =>
        c.fillText(title.toLowerCase(), 40 + (i % 3) * 300, 130 + Math.floor(i / 3) * 50)
      );
      row(240, '');
      c.fillRect(230, 212, 18, 36);
    });
  if (kind.startsWith('fach-')) {
    const at = COMPARTMENTS.findIndex(({ id }) => id === kind);
    const months = content.articles
      .filter(({ book, date }) => book?.compartment === at && date)
      .map(({ date }) => date.replace(/^\d+\.\s*/, ''));
    return paint(1070, 60, (c, w) => {
      const [first, last] = [months[0] ?? '', months.at(-1) ?? ''];
      const line = first === last ? first : `${last} bis ${first}`;
      c.fillStyle = INK;
      c.textAlign = 'center';
      fit(c, line, 44, w - 20);
      c.fillText(line, w / 2, 45);
    });
  }
  if (kind === 'zone')
    return paint(1200, 150, (c, w) => {
      const title = { web: 'Web', ki: 'KI', infrastruktur: 'Infrastruktur' }[name] ?? name;
      c.fillStyle = INK;
      c.textAlign = 'center';
      font(c, 122, 600);
      c.fillText(title, w / 2, 118);
    });
  return paint(360, 90, (c, w) => {
    c.fillStyle = INK;
    font(c, 48, 600);
    c.textAlign = 'center';
    c.fillText(tag === 'archive' ? 'Archiv' : '', w / 2, 62);
  });
}

export const PLATE = { width: 768, height: 144, columns: 2 };
/** Metres. */
export const PLATE_WIDTH = 0.42;

/** All name plates of the workshop in one picture, two columns. */
export function plateTexture(projects: HouseProject[]): CanvasTexture {
  const { width, height, columns } = PLATE;
  const rows = Math.max(1, Math.ceil(projects.length / columns));
  return paint(width * columns, height * rows, (c) => {
    projects.forEach((project, i) => {
      const x = (i % columns) * width;
      const y = Math.floor(i / columns) * height;
      c.save();
      c.beginPath();
      c.rect(x, y, width, height);
      c.clip();
      c.fillStyle = '#16191c';
      c.fillRect(x, y, width, height);
      const [first, second] = splitTitle(project.title);
      const tag = project.schild;
      let right = width - 30;
      if (tag) {
        font(c, 32, 600);
        const w = c.measureText(tag).width + 28;
        right -= w + 16;
        c.strokeStyle = MUTED;
        c.lineWidth = 2.5;
        c.strokeRect(x + width - 28 - w, y + 26, w, 50);
        c.fillStyle = INK;
        c.fillText(tag, x + width - 14 - w, y + 62);
      }
      c.fillStyle = INK;
      fit(c, first, 52, second ? right - 30 : right - 30);
      c.fillText(first, x + 30, y + (second ? 66 : 90));
      if (second) {
        c.fillStyle = MUTED;
        fit(c, second, 38, width - 60, 400);
        c.fillText(second, x + 31, y + 116);
      }
      c.restore();
    });
  });
}

/** Titles here read "name: explanation" or "name – explanation"; long ones get a second line. */
export function splitTitle(title: string): [string, string?] {
  const match = /^(.{3,}?)(?::\s+|\s+[–·]\s+)(.+)$/.exec(title);
  return match ? [match[1], match[2]] : [title];
}
