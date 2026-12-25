/** Text in the rooms, painted on canvases with the font of the website. */
import { CanvasTexture, SRGBColorSpace } from 'three';
import type { HouseContent, HouseProject } from './content';

const INK = '#eceeef';
const MUTED = '#a9b0b6';
const ACCENT = '#b9dcee';
const FONT = 'Archivo, system-ui, sans-serif';

type Paint = (c: CanvasRenderingContext2D, width: number, height: number) => void;

function paint(width: number, height: number, draw: Paint): CanvasTexture {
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
function font(c: CanvasRenderingContext2D, size: number, weight = 600) {
  c.font = `${weight} ${size}px ${FONT}`;
  if ('fontStretch' in c) c.fontStretch = 'expanded';
}

function fit(c: CanvasRenderingContext2D, text: string, size: number, max: number, weight = 600) {
  font(c, size, weight);
  const width = c.measureText(text).width;
  if (width > max) font(c, (size * max) / width, weight);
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
