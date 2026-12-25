/** The 3D view as an application: menu, text panel, address and history around the stage. */
import { navigate } from 'astro:transitions/client';
import type { HouseContent, HouseProject, Target } from './content';
import { roomByPath, type RoomId } from './plan';
import { Stage } from './stage';

const DATA = '/haus/daten.json';

export class House {
  private readonly root: HTMLElement;
  private readonly onClose: () => void;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private stage: Stage | null = null;
  private content!: HouseContent;
  private room: RoomId = 'flur';
  private project: string | null = null;
  /** Room the visitor walked into by foot; the camera then stays where it is. */
  private walkedTo: RoomId | null = null;
  /** Closed room asked for from another address; shown once the hall is reached. */
  private waiting: RoomId | null = null;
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
    const furnished = this.room === 'werkstatt' ? 'werkstatt' : 'flur';
    await stage.load(furnished, (share) => (bar.value = share));
    if (this.closed) return;
    stage.setRoom(this.room);
    await stage.enter(this.room, true);
    this.root.dataset.bereit = '';
    this.part('status').textContent = '';
    this.showRoom();
    this.hint();
    stage.playLogo();
    // the other room follows quietly, so that the doorway does not open onto nothing
    await stage.load(furnished === 'flur' ? 'werkstatt' : 'flur');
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
    const waiting = this.waiting;
    this.waiting = null;
    void this.stage.enter(waiting ?? room, waiting !== null).then(() => {
      if (waiting) this.open({ kind: 'door', room: waiting });
    });
    this.stage.playLogo();
  }

  private walkedInto(room: RoomId): void {
    const page = this.content.rooms.find(({ id }) => id === room);
    if (!page || room === this.room) return;
    this.walkedTo = room;
    void navigate(page.path);
  }

  private goToRoom(id: RoomId): void {
    const room = this.content.rooms.find((entry) => entry.id === id)!;
    this.closePanel();
    if (!room.open) {
      // no own address before it is furnished: stand in front of its door in the hall
      if (this.room === 'flur')
        void this.stage?.enter(id).then(() => this.open({ kind: 'door', room: id }));
      else {
        this.waiting = id;
        void navigate(this.content.rooms.find((entry) => entry.id === 'flur')!.path);
      }
    } else if (id === this.room) void this.stage?.enter(id);
    else void navigate(room.path);
  }

  private showRoom(): void {
    const room = this.content.rooms.find(({ id }) => id === this.room)!;
    this.part('ort').textContent = room.title;
    for (const link of this.root.querySelectorAll<HTMLAnchorElement>('[data-raum]')) {
      if (link.dataset.raum === this.room) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
    this.part('liste').hidden = this.room !== 'werkstatt';
  }

  // ---- menu, panel, hints --------------------------------------------------------------------

  private wire(): void {
    const { signal } = this.off;
    const rooms = this.part('zimmer');
    rooms.replaceChildren(
      ...this.content.rooms.map((room) => {
        const link = Object.assign(document.createElement('a'), {
          href: room.open ? room.path : room.page,
          textContent: room.title,
        });
        link.dataset.raum = room.id;
        if (!room.open) link.dataset.zu = '';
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
    this.part('objekte').replaceChildren(
      ...this.content.projects.map((project) => {
        const button = Object.assign(document.createElement('button'), {
          type: 'button',
          textContent: project.title,
        });
        button.addEventListener('click', () => this.open({ kind: 'project', id: project.id }));
        const item = document.createElement('li');
        item.append(button);
        return item;
      })
    );
    this.part('zu').addEventListener('click', () => this.closePanel(true), { signal });
    this.part('vor').addEventListener('click', () => this.step(1), { signal });
    this.part('zurueck').addEventListener('click', () => this.step(-1), { signal });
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
    const { projects } = this.content;
    const at = projects.findIndex(({ id }) => id === this.project);
    this.open({ kind: 'project', id: projects[(at + by + projects.length) % projects.length].id });
  }

  private open(target: Target | null): void {
    if (!target) return this.closePanel();
    if (target.kind === 'project') {
      const project = this.content.projects.find(({ id }) => id === target.id);
      if (project) this.showProject(project);
    } else if (target.kind === 'door') {
      const room = this.content.rooms.find(({ id }) => id === target.room)!;
      if (room.open) return this.goToRoom(room.id);
      this.project = null;
      this.panel(room.title, [
        paragraph(
          `Hier geht es um: ${room.topic}. Dieses Zimmer wird noch eingerichtet, die Inhalte stehen schon auf der normalen Seite.`
        ),
        links([{ label: `${room.topic} ansehen`, href: room.page }]),
      ]);
    } else if (target.kind === 'archive') {
      const rest = this.content.projects.filter(({ slot }) => !slot);
      this.project = null;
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

  private showProject(project: HouseProject): void {
    this.project = project.id;
    this.part<HTMLDetailsElement>('liste').open = false;
    const parts: Node[] = [];
    if (project.schild) {
      const line = document.createElement('p');
      line.append(
        Object.assign(document.createElement('span'), {
          className: 'haus__schild',
          textContent: project.schild,
        })
      );
      parts.push(line);
    }
    parts.push(
      paragraph(project.summary),
      paragraph(project.meinTeil, 'Mein Teil: '),
      links(project.links)
    );
    this.panel(project.title, parts, true);
    const area = this.root.getBoundingClientRect();
    const text = this.part('tafel').getBoundingClientRect();
    const beside = text.width < area.width * 0.7;
    void this.stage?.focus(project.id, {
      top: beside ? 0 : 60 / area.height,
      right: beside ? text.width / area.width : 0,
      bottom: beside ? 0 : (text.height + 52) / area.height,
    });
  }

  private panel(title: string, parts: Node[], steps = false): void {
    const panel = this.part('tafel');
    this.part('hinweis').hidden = true;
    this.part('name').hidden = true;
    this.part('titel').textContent = title;
    this.part('text').replaceChildren(...parts);
    this.part('weiter').hidden = !steps;
    panel.hidden = false;
    panel.scrollTop = 0;
    this.root.dataset.tafel = '';
    this.part('titel').focus({ preventScroll: true });
  }

  private closePanel(refocus = false): void {
    if (this.part('tafel').hidden) return;
    this.part('tafel').hidden = true;
    delete this.root.dataset.tafel;
    this.project = null;
    this.stage?.setHot(null);
    if (refocus)
      this.root
        .querySelector<HTMLElement>('[data-raum][aria-current]')
        ?.focus({ preventScroll: true });
  }

  private hover(target: Target | null, x: number, y: number): void {
    const label = this.part('name');
    const text = this.nameOf(target);
    if (!this.project) this.stage?.setHot(target?.kind === 'project' ? target.id : null);
    label.hidden = !text;
    if (!text) return;
    label.textContent = text;
    const left = Math.min(x + 16, innerWidth - label.offsetWidth - 8);
    label.style.transform = `translate(${left}px, ${Math.max(8, y - label.offsetHeight - 12)}px)`;
  }

  private nameOf(target: Target | null): string {
    if (target?.kind === 'project')
      return this.content.projects.find(({ id }) => id === target.id)?.title ?? '';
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
}

function paragraph(text: string, lead?: string): HTMLParagraphElement {
  const element = document.createElement('p');
  if (lead) element.append(Object.assign(document.createElement('strong'), { textContent: lead }));
  element.append(text);
  return element;
}

function links(list: { label: string; href: string }[]): HTMLUListElement {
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
