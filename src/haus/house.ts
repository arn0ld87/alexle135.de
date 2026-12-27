/** The 3D view as an application: menu, text panel, address and history around the stage. */
import { navigate } from 'astro:transitions/client';
import type { HouseContent, HouseLink, HouseStation, Target } from './content';
import { roomByPath, type RoomId } from './plan';
import { Stage } from './stage';

const DATA = '/haus/daten.json';
/** The list in the menu bar is named after what the room holds. */
const LISTS: Partial<Record<RoomId, string>> = {
  werkstatt: 'Projekte',
  serverraum: 'Infrastruktur',
  bibliothek: 'Artikel',
  wohnzimmer: 'Über mich',
};

export class House {
  private readonly root: HTMLElement;
  private readonly onClose: () => void;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private stage: Stage | null = null;
  private content!: HouseContent;
  private room: RoomId = 'flur';
  /** What the panel tells about at the moment. */
  private shown: Target | null = null;
  /** Room the visitor walked into by foot; the camera then stays where it is. */
  private walkedTo: RoomId | null = null;
  private closed = false;
  private readonly off = new AbortController();

  constructor(root: HTMLElement, onClose: () => void) {
    this.root = root;
    this.onClose = onClose;
  }

  private part<T extends HTMLElement>(name: string): T {
    return this.root.querySelector<T>(`[data-haus-${name}]`)!;
  }

  // ---- opening and closing -------------------------------------------------------------------

  async start(): Promise<void> {
    this.cover(true);
    this.part('ende').addEventListener('click', () => this.close(), { signal: this.off.signal });
    const response = await fetch(DATA);
    if (!response.ok) throw new Error(`${DATA}: ${response.status}`);
    this.content = (await response.json()) as HouseContent;
    this.room = roomByPath(location.pathname)?.id ?? 'flur';
    const stage = new Stage({
      canvas: this.root.querySelector('canvas')!,
      content: this.content,
      calm: this.calm,
      onRoom: (room) => this.walkedInto(room),
      onTarget: (target) => this.open(target),
      onHover: (target, x, y) => this.hover(target, x, y),
      onMoved: () => (this.part('hinweis').hidden = true),
    });
    this.stage = stage;
    this.wire();
    const bar = this.part<HTMLProgressElement>('fortschritt');
    await stage.load(this.room, (share) => (bar.value = share));
    if (this.closed) return;
    stage.setRoom(this.room);
    await stage.enter(this.room, true);
    this.root.dataset.bereit = '';
    this.part('status').textContent = '';
    this.showRoom();
    this.hint();
    stage.playLogo();
    this.welcome();
    // the other rooms follow quietly, so that the doorways do not open onto nothing
    await stage.loadRest().catch((error: unknown) => console.error(error));
  }

  close(): void {
    if (this.closed) return;
    this.leave();
    this.root.hidden = true;
    delete this.root.dataset.bereit;
    delete this.root.dataset.tafel;
    this.part('tafel').hidden = true;
    this.part('status').textContent = '3D-Haus wird geladen';
    this.part<HTMLProgressElement>('fortschritt').value = 0;
    // a canvas gives out only one context in its life, so the next visit gets a new one
    const canvas = this.root.querySelector('canvas')!;
    canvas.replaceWith(canvas.cloneNode() as HTMLCanvasElement);
    this.onClose();
  }

  /** Stop drawing and give the page back, without touching the address. */
  leave(): void {
    this.closed = true;
    this.off.abort();
    this.cover(false);
    this.stage?.dispose();
    this.stage = null;
  }

  /** The page behind the view must not be reachable while it is covered. */
  private cover(on: boolean): void {
    document.documentElement.classList.toggle('haus-offen', on);
    for (
      let node: Element | null = this.root;
      node && node !== document.body;
      node = node.parentElement
    )
      for (const other of node.parentElement?.children ?? [])
        if (
          other !== node &&
          !(other instanceof HTMLScriptElement) &&
          !other.hasAttribute('data-cookie-banner') &&
          !other.contains(this.root)
        )
          other.toggleAttribute('inert', on);
  }

  // ---- rooms and address ---------------------------------------------------------------------

  /** A page of the house has been swapped in: by the menu, by walking or by the back button. */
  arrived(): void {
    this.cover(true);
    const room = roomByPath(location.pathname)?.id ?? 'flur';
    const byFoot = this.walkedTo === room;
    this.walkedTo = null;
    if (room !== this.room) this.closePanel();
    this.room = room;
    this.showRoom();
    if (byFoot || !this.stage) return;
    this.stage.setRoom(room);
    void this.goIn(room);
    this.stage.playLogo();
  }

  private walkedInto(room: RoomId): void {
    const page = this.content.rooms.find(({ id }) => id === room);
    if (!page || room === this.room) return;
    this.walkedTo = room;
    void navigate(page.path);
  }

  private goToRoom(id: RoomId): void {
    this.closePanel();
    if (id === this.room) void this.goIn(id);
    else void navigate(this.content.rooms.find((entry) => entry.id === id)!.path);
  }

  private async goIn(id: RoomId): Promise<void> {
    await this.stage?.enter(id);
    if (this.room === id) this.welcome();
  }

  /** Whoever jumps to the letterbox wants to write; those who walk there click on it. */
  private welcome(): void {
    if (this.room === 'briefkasten' && !this.shown) this.open({ kind: 'station', id: 'post' });
  }

  private showRoom(): void {
    const room = this.content.rooms.find(({ id }) => id === this.room)!;
    this.part('ort').textContent = room.title;
    for (const link of this.root.querySelectorAll<HTMLAnchorElement>('[data-raum]')) {
      if (link.dataset.raum === this.room) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    const items = this.items(this.room);
    this.part('liste').hidden = items.length < 2;
    this.part<HTMLDetailsElement>('liste').open = false;
    this.part('liste-titel').textContent = LISTS[this.room] ?? '';
    this.part('objekte').replaceChildren(
      ...items.map((target) => {
        const button = Object.assign(document.createElement('button'), {
          type: 'button',
          textContent: this.nameOf(target),
        });
        button.addEventListener('click', () => this.open(target));
        const item = document.createElement('li');
        item.append(button);
        return item;
      })
    );
    this.centreRoom();
  }

  /** On a narrow screen the menu scrolls sideways; the current room stays in the middle of it. */
  private centreRoom(): void {
    const menu = this.part('zimmer').parentElement!;
    const link = menu.querySelector('[aria-current]')?.getBoundingClientRect();
    if (!link) return;
    const { left, width } = menu.getBoundingClientRect();
    menu.scrollLeft += link.left + link.width / 2 - left - width / 2;
  }

  /** Everything in a room one can read about, in the order of the website. */
  private items(room: RoomId): Target[] {
    const { projects, articles, stations } = this.content;
    if (room === 'werkstatt') return projects.map(({ id }) => ({ kind: 'project', id }));
    if (room === 'bibliothek') return articles.map(({ id }) => ({ kind: 'article', id }));
    return stations
      .filter((station) => station.room === room)
      .map(({ id }) => ({ kind: 'station', id }));
  }

  // ---- menu, panel, hints --------------------------------------------------------------------

  private wire(): void {
    const { signal } = this.off;
    const rooms = this.part('zimmer');
    rooms.replaceChildren(
      ...this.content.rooms.map((room) => {
        const link = Object.assign(document.createElement('a'), {
          href: room.path,
          textContent: room.title,
        });
        link.dataset.raum = room.id;
        link.addEventListener('click', (event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey) return;
          event.preventDefault();
          event.stopPropagation();
          this.goToRoom(room.id);
        });
        const item = document.createElement('li');
        item.append(link);
        return item;
      })
    );
    // also runs once the menu becomes visible
    const watch = new ResizeObserver(() => this.centreRoom());
    watch.observe(rooms.parentElement!);
    signal.addEventListener('abort', () => watch.disconnect());
    this.part('zu').addEventListener('click', () => this.closePanel(true), { signal });
    this.part('vor').addEventListener('click', () => this.step(1), { signal });
    this.part('zurueck').addEventListener('click', () => this.step(-1), { signal });
    this.part('formular').addEventListener('submit', (event) => void this.send(event), { signal });
    addEventListener(
      'keydown',
      (event) => {
        if (event.key !== 'Escape') return;
        const list = this.part<HTMLDetailsElement>('liste');
        if (list.open) list.open = false;
        else if (!this.part('tafel').hidden) this.closePanel(true);
      },
      { signal }
    );
  }

  private step(by: number): void {
    const items = this.items(this.room);
    const at = items.findIndex((item) => same(item, this.shown));
    this.open(items[(at + by + items.length) % items.length]);
  }

  private open(target: Target | null): void {
    if (!target) return this.closePanel();
    const { projects, articles, stations } = this.content;
    if (target.kind === 'door') this.goToRoom(target.room);
    else if (target.kind === 'project') {
      const project = projects.find(({ id }) => id === target.id);
      if (!project) return;
      const parts: Node[] = [];
      if (project.schild) {
        const line = document.createElement('p');
        const sign = { className: 'haus__schild', textContent: project.schild };
        line.append(Object.assign(document.createElement('span'), sign));
        parts.push(line);
      }
      parts.push(
        paragraph(project.summary),
        paragraph(project.meinTeil, 'Mein Teil: '),
        links(project.links)
      );
      this.show(target, project.title, parts);
    } else if (target.kind === 'article') {
      const article = articles.find(({ id }) => id === target.id);
      if (!article) return;
      const time = `${article.minutes} Minuten Lesezeit`;
      this.show(target, article.title, [
        paragraph(article.date ? `${article.date}, ${time}` : time),
        paragraph(article.summary),
        links([{ label: 'Artikel lesen', href: `/blog/${article.id}/` }]),
      ]);
    } else if (target.kind === 'station') {
      const station = stations.find(({ id }) => id === target.id);
      if (station) this.show(target, station.title, stationParts(station));
    } else if (target.kind === 'archive') {
      const rest = projects.filter(({ slot }) => !slot);
      this.shown = null;
      this.panel('Archiv', [
        paragraph(
          rest.length
            ? 'Diese Projekte haben auf den Werkbänken keinen Platz mehr:'
            : 'Alle Projekte stehen auf den Werkbänken, der Schrank ist leer.'
        ),
        links(rest.map(({ title, id }) => ({ label: title, href: `/projekte/${id}/` }))),
      ]);
    }
  }

  /** Open the panel and take the camera to what it tells about. */
  private show(target: Target, title: string, parts: Node[]): void {
    this.shown = target;
    this.part<HTMLDetailsElement>('liste').open = false;
    const steps = this.items(this.room).length > 1;
    this.panel(title, parts, steps, target.kind === 'station' && target.id === 'post');
    const area = this.root.getBoundingClientRect();
    const text = this.part('tafel').getBoundingClientRect();
    const beside = text.width < area.width * 0.7;
    void this.stage?.focus(target, {
      top: beside ? 0 : 60 / area.height,
      right: beside ? text.width / area.width : 0,
      bottom: beside ? 0 : (text.height + 52) / area.height,
    });
  }

  private panel(title: string, parts: Node[], steps = false, form = false): void {
    const panel = this.part('tafel');
    this.part('hinweis').hidden = true;
    this.part('name').hidden = true;
    this.part('titel').textContent = title;
    this.part('text').replaceChildren(...parts);
    this.part('weiter').hidden = !steps;
    this.part('formular').hidden = !form;
    this.part('gesendet').hidden = true;
    panel.hidden = false;
    panel.scrollTop = 0;
    this.root.dataset.tafel = '';
    this.part('titel').focus({ preventScroll: true });
  }

  private closePanel(refocus = false): void {
    if (this.part('tafel').hidden) return;
    this.part('tafel').hidden = true;
    delete this.root.dataset.tafel;
    this.shown = null;
    this.stage?.setHot(null);
    if (refocus)
      this.root
        .querySelector<HTMLElement>('[data-raum][aria-current]')
        ?.focus({ preventScroll: true });
  }

  /** The same protected address as the form on the website, with the same trap for robots. */
  private async send(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const form = this.part<HTMLFormElement>('formular');
    const button = form.querySelector<HTMLButtonElement>('[type="submit"]')!;
    const problem = this.part('fehler');
    if (button.disabled) return;
    const data = Object.fromEntries(
      ['name', 'email', 'message', 'website'].map((key) => [
        key,
        String(new FormData(form).get(key) ?? ''),
      ])
    );
    const done = () => {
      form.reset();
      form.hidden = true;
      this.part('gesendet').hidden = false;
      this.part('gesendet').focus({ preventScroll: true });
    };
    if (data.website.trim()) return done();
    button.disabled = true;
    problem.hidden = true;
    let message = 'Netzwerkfehler. Bitte später erneut versuchen.';
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (response.ok) {
        window.gtag?.('event', 'generate_lead', { form: 'haus' });
        done();
        return;
      }
      const body = (await response.json().catch(() => ({}))) as { error?: string };
      message = body.error || 'Nachricht konnte nicht gesendet werden.';
    } catch {
      // keep the message about the network
    } finally {
      button.disabled = false;
    }
    problem.textContent = message;
    problem.hidden = false;
  }

  private hover(target: Target | null, x: number, y: number): void {
    const label = this.part('name');
    const text = this.nameOf(target);
    if (!this.shown) this.stage?.setHot(target);
    label.hidden = !text;
    if (!text) return;
    label.textContent = text;
    const left = Math.min(x + 16, innerWidth - label.offsetWidth - 8);
    label.style.transform = `translate(${left}px, ${Math.max(8, y - label.offsetHeight - 12)}px)`;
  }

  private nameOf(target: Target | null): string {
    const { projects, articles, stations } = this.content;
    const list = { project: projects, article: articles, station: stations };
    if (target && 'id' in target)
      return list[target.kind].find(({ id }) => id === target.id)?.title ?? '';
    if (target?.kind === 'door')
      return this.content.rooms.find(({ id }) => id === target.room)?.title ?? '';
    if (target?.kind === 'archive') return 'Archiv';
    return target?.kind === 'screen' ? 'Logo noch einmal abspielen' : '';
  }

  private hint(): void {
    const hint = this.part('hinweis');
    hint.textContent = matchMedia('(pointer: coarse)').matches
      ? 'Wischen zum Umsehen, auf den Boden tippen zum Gehen'
      : 'Ziehen zum Umsehen, W A S D oder Klick auf den Boden zum Gehen';
    hint.hidden = false;
  }

  /** Handles for scripts/haus/shots.mjs and measure.mjs. */
  get view(): Stage | null {
    return this.stage;
  }

  get projects(): string[] {
    return this.content.projects.map(({ id }) => id);
  }

  show3d(target: Target): void {
    this.open(target);
  }
}

function paragraph(text: string, lead?: string): HTMLParagraphElement {
  const element = document.createElement('p');
  if (lead) element.append(Object.assign(document.createElement('strong'), { textContent: lead }));
  element.append(text);
  return element;
}

const same = (a: Target, b: Target | null): boolean =>
  b !== null && 'id' in a && 'id' in b && a.kind === b.kind && a.id === b.id;

function stationParts({ text, points, links: list }: HouseStation): Node[] {
  const parts: Node[] = text.map((line) => paragraph(line));
  if (points?.some(({ label }) => label))
    parts.push(...points.map((point) => paragraph(point.text, `${point.label}. `)));
  else if (points) {
    const element = document.createElement('ul');
    element.className = 'haus__punkte';
    for (const point of points)
      element.append(Object.assign(document.createElement('li'), { textContent: point.text }));
    parts.push(element);
  }
  if (list.length) parts.push(links(list));
  return parts;
}

function links(list: HouseLink[]): HTMLUListElement {
  const element = document.createElement('ul');
  for (const { label, href } of list) {
    const link = Object.assign(document.createElement('a'), { href, textContent: label });
    if (/^https?:/.test(href))
      Object.assign(link, { target: '_blank', rel: 'noopener noreferrer' });
    const item = document.createElement('li');
    item.append(link);
    element.append(item);
  }
  return element;
}
