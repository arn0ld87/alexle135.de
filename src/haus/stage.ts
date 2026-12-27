/** Scene, camera and drawing. Knows rooms and objects, but neither the menu nor the address bar. */
import {
  AgXToneMapping,
  Box3,
  BufferGeometry,
  Color,
  DoubleSide,
  Group as Node,
  LinearFilter,
  MathUtils,
  Matrix4,
  Mesh,
  MirroredRepeatWrapping,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Material,
  PerspectiveCamera,
  PMREMGenerator,
  Raycaster,
  Scene,
  SRGBColorSpace,
  type Texture,
  Vector2,
  Vector3,
  VideoTexture,
  WebGLRenderer,
} from 'three';
import baked from './baked.json';
import { bookMeshes } from './books';
import type { HouseContent, HouseProject, Target } from './content';
import { decode, flat, join, painted, plateGeometry, shade, boxGeometry } from './geometry';
import { readHouseFile, type AmbientCube, type Group, type HouseFile } from './house-file';
import { fontsReady, labelTexture, PLATE, PLATE_WIDTH, plateTexture } from './labels';
import { canSeeRoom, DOORS, EYE, roomAt, roomById, ROOMS, type RoomId, type Stand } from './plan';
import { reflect, roomLight, Surfaces, type RoomLight } from './shading';
import { BOOK_DEPTH } from './shelf';
import type { Slot } from './slots';
import { boxOf, STATIONS, type Place } from './stations';
import { Walk, type Point } from './walk';

export interface View {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
}

export interface StageOptions {
  canvas: HTMLCanvasElement;
  content: HouseContent;
  /** No camera flights, no moving picture on the screens. */
  calm: boolean;
  onRoom: (room: RoomId) => void;
  onTarget: (target: Target | null) => void;
  onHover: (target: Target | null, x: number, y: number) => void;
  onMoved: () => void;
}

interface Hit {
  target: Target;
  box: Box3;
}

const LOGO_VIDEO = '/media/logo/logo-dunkel-f035eeba.mp4';
const LOGO_STILL = '/media/logo/logo-dunkel-b68fb185.webp';
const PORTRAIT = '/media/portrait/alex-portrait-800.webp';
const RAD = Math.PI / 180;
const SPEED = 2.3;
const PLATE_RISE = ((PLATE_WIDTH * PLATE.height) / PLATE.width) * Math.cos(38 * RAD);
const PLATE_RUN = PLATE_RISE * Math.tan(38 * RAD);
/** Front edge of the plate, measured from the middle of its place. */
const PLATE_FRONT = 0.34;
/** Pixels drawn per frame at most; keeps large and dense displays fluid. */
const PIXELS = { fine: 3.2e6, coarse: 1.5e6 };

/** Boxes on the screens that play the logo again when they are clicked. */
const SCREENS: Partial<Record<RoomId, [min: Vector3, max: Vector3]>> = {
  flur: [new Vector3(0.3, 0.9, 0), new Vector3(2.7, 2.25, 0.14)],
  werkstatt: [new Vector3(-7.2, 1.5, 5.2), new Vector3(-7.1, 2.7, 7.3)],
  bibliothek: [new Vector3(5.37, 1.34, 4.33), new Vector3(6.53, 2.02, 4.4)],
  wohnzimmer: [new Vector3(9.5, 0.86, 6.73), new Vector3(9.6, 1.71, 8.21)],
};

const forward = (yaw: number): Point => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });

export class Stage {
  readonly walk = new Walk();
  readonly renderer: WebGLRenderer;
  private readonly options: StageOptions;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(60, 1, 0.05, 80);
  private readonly surfaces: Surfaces;
  private readonly pmrem: PMREMGenerator;
  private readonly ready = new Map<RoomId, Promise<void>>();
  private readonly lights = new Map<RoomId, RoomLight>();
  private readonly rooms = new Map<RoomId, { all: Node; sky: Mesh[] }>();
  private readonly hits: Hit[] = [];
  /** Footprint and height of every object model. */
  private sizes: Record<string, [number, number, number]> = {};
  private readonly plateMaterials: MeshStandardMaterial[] = [];
  private readonly keys = new Set<string>();
  private readonly velocity = { x: 0, z: 0 };
  private readonly view: View;
  /** How far the picture is slid to the left and up, as shares of its size. */
  private shift = { x: 0, y: 0 };
  private shiftTo = { x: 0, y: 0 };
  private readonly aim: { yaw: number; pitch: number };
  private readonly ray = new Raycaster();
  private readonly coarse = matchMedia('(pointer: coarse)').matches;
  private video: HTMLVideoElement | null = null;
  private screen: Texture | null = null;
  private route: Point[] = [];
  private flight: {
    points: View[];
    lengths: number[];
    at: number;
    time: number;
    done: () => void;
  } | null = null;
  private room: RoomId = 'flur';
  private dirty = 4;
  private frame = 0;
  private last = 0;
  private scale = 1;
  private slow: number[] = [];
  private closed = false;
  private readonly cleanup: (() => void)[] = [];
  /** Measured frames, read by the measuring script. */
  readonly stats = { frames: 0, calls: 0, triangles: 0, always: false };

  constructor(options: StageOptions) {
    this.options = options;
    this.renderer = new WebGLRenderer({
      canvas: options.canvas,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.toneMapping = AgXToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.setClearColor('#08090a');
    this.camera.rotation.order = 'YXZ';
    this.surfaces = new Surfaces(this.renderer.capabilities.getMaxAnisotropy());
    this.pmrem = new PMREMGenerator(this.renderer);
    this.view = this.standOf('flur');
    this.aim = { yaw: this.view.yaw, pitch: this.view.pitch };
    this.listen();
    this.resize();
  }

  private standOf(id: RoomId): View {
    const { stand } = roomById(id);
    return this.toView(stand);
  }

  private toView({ x, z, yaw, pitch }: Stand): View {
    // a tall phone screen shows less to the sides, so take a step back where there is room
    return { x, y: EYE, z, yaw: yaw * RAD, pitch: pitch * RAD };
  }

  // ---- loading -------------------------------------------------------------------------------

  load(id: RoomId, progress: (share: number) => void = () => {}): Promise<void> {
    const known = this.ready.get(id);
    if (known) return known;
    const loading = this.build(id, progress);
    this.ready.set(id, loading);
    return loading;
  }

  /** Fetch the other rooms one after the other, nearest first. */
  async loadRest(): Promise<void> {
    const { x, z } = this.view;
    const far = ({ bounds }: (typeof ROOMS)[number]) =>
      Math.hypot(MathUtils.clamp(x, ...bounds.x) - x, MathUtils.clamp(z, ...bounds.z) - z);
    const rest = [...ROOMS].sort((a, b) => far(a) - far(b));
    for (const { id } of rest) {
      if (this.closed) return;
      await this.load(id);
    }
    // windows whose sky is switched off still look like dusk
    if (!this.closed) this.renderer.setClearColor('#41608a');
  }

  private async build(id: RoomId, progress: (share: number) => void): Promise<void> {
    const files = baked[id];
    const parts = id === 'werkstatt' ? 2 : 1;
    let done = 0;
    const step = <T>(value: T): T => {
      progress(++done / (parts + 3));
      return value;
    };
    const [file, map, objects] = await Promise.all([
      this.fetch(files.geometry).then(step),
      this.surfaces.load(files.light).then(step),
      id === 'werkstatt' ? this.fetch(baked.objekte.geometry).then(step) : null,
      fontsReady().then(step),
      this.logo(),
    ]);
    const { bounds } = roomById(id);
    const light = roomLight(
      new Box3(
        new Vector3(bounds.x[0], 0, bounds.z[0]),
        new Vector3(bounds.x[1], bounds.h, bounds.z[1])
      )
    );
    this.lights.set(id, light);
    map.channel = 1;
    map.generateMipmaps = false;
    map.minFilter = LinearFilter;
    const added: Mesh[] = [];
    const sky: Mesh[] = [];
    for (const group of file.header.groups) {
      const material = this.roomMaterial(group, light);
      // lamps and the sky shine by themselves
      if (material instanceof MeshStandardMaterial) {
        material.lightMap = map;
        material.lightMapIntensity = file.header.lightScale;
      }
      const mesh = new Mesh(decode(file, group, 'map'), material);
      if (group.tag === 'portrait') this.portrait(mesh);
      if (group.surface === 'sky') sky.push(mesh);
      added.push(mesh);
    }
    if (objects) added.push(...this.projects(objects, file.header.ambient, light));
    if (id === 'bibliothek')
      added.push(
        ...bookMeshes(
          this.options.content.articles,
          file.header.ambient,
          light,
          this.surfaces,
          () => this.touch()
        )
      );
    await Promise.all(this.surfaces.pending);
    if (this.closed) return;
    const all = new Node();
    for (const mesh of added) mesh.matrixAutoUpdate = false;
    all.add(...added);
    this.scene.add(all);
    this.rooms.set(id, { all, sky });
    this.walk.addObstacles(file.header.obstacles);
    this.targets(id);
    // reflections: look around once from the middle of the finished room
    this.showFrom(light.eye.value, id);
    const around = this.pmrem.fromScene(this.scene, 0, 0.05, 60, {
      size: 256,
      position: light.eye.value,
    });
    reflect(
      added.map((mesh) => mesh.material as Material),
      around.texture
    );
    await this.renderer.compileAsync(this.scene, this.camera);
    progress(1);
    this.touch();
  }

  private async fetch(url: string): Promise<HouseFile> {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${url}: ${response.status}`);
    return readHouseFile(await response.arrayBuffer());
  }

  private roomMaterial({ surface, tag }: Group, light: RoomLight): Material {
    if (surface === 'screen') return this.surfaces.screen(this.screen!, light);
    if (surface === 'label' && tag) {
      const [kind] = tag.split(':');
      const glow =
        { directory: 0.25, sign: 0.32, greeting: 0.3, plate: 0.35, terminal: 0.9 }[kind] ?? 0.06;
      return this.surfaces.text(labelTexture(tag, this.options.content), light, 'map', glow);
    }
    if (tag === 'dusk')
      return new MeshBasicMaterial({ map: duskTexture(), color: new Color(1.25, 1.25, 1.25) });
    if (tag === 'meadow')
      return new MeshBasicMaterial({ color: new Color('#18222d').multiplyScalar(1.25) });
    if (tag === 'evening')
      return new MeshBasicMaterial({ color: new Color('#2b4468').multiplyScalar(1.25) });
    if (tag === 'zenith')
      return new MeshBasicMaterial({ color: new Color('#7f9fce').multiplyScalar(0.85) });
    return this.surfaces.create(surface, light, 'map');
  }

  private portrait(mesh: Mesh): void {
    const material = mesh.material as MeshStandardMaterial;
    void this.surfaces.loadLate(PORTRAIT).then(
      (texture) => {
        texture.colorSpace = SRGBColorSpace;
        texture.anisotropy = 8;
        const { width, height } = texture.image as HTMLImageElement;
        cover(texture, mesh.geometry, width / height);
        material.map = texture;
        material.color.set('#ffffff');
        material.roughness = 0.5;
        material.needsUpdate = true;
        this.touch();
      },
      () => {}
    );
  }

  // ---- logo on the screens -------------------------------------------------------------------

  private async logo(): Promise<void> {
    if (this.screen) return;
    if (this.options.calm) {
      this.screen = await this.surfaces.load(LOGO_STILL);
      this.screen.colorSpace = SRGBColorSpace;
      return;
    }
    const video = document.createElement('video');
    Object.assign(video, { src: LOGO_VIDEO, muted: true, playsInline: true, preload: 'auto' });
    this.video = video;
    const texture = new VideoTexture(video);
    texture.colorSpace = SRGBColorSpace;
    this.screen = texture;
    await new Promise<void>((resolve) => {
      const go = () => resolve();
      video.addEventListener('loadeddata', go, { once: true });
      video.addEventListener('error', go, { once: true });
      setTimeout(go, 6000);
      video.load();
    });
  }

  /** Plays once and then rests on the finished logo. */
  playLogo(): void {
    if (!this.video) return;
    this.video.currentTime = 0;
    // a browser that refuses to play still shows the first picture
    this.video.play().catch(() => {});
    this.touch();
  }

  // ---- projects ------------------------------------------------------------------------------

  private projects(
    file: HouseFile,
    ambient: Record<string, AmbientCube>,
    light: RoomLight
  ): Mesh[] {
    const placed = this.options.content.projects.filter(
      (project): project is HouseProject & { slot: Slot } => project.slot !== undefined
    );
    const { groups, sizes } = file.header;
    this.sizes = sizes;
    const merged = new Map<string, BufferGeometry[]>();
    const meshes: Mesh[] = [];
    const shadows: BufferGeometry[] = [];
    const plates: BufferGeometry[] = [];
    placed.forEach((project, index) => {
      const { slot } = project;
      const model = sizes[project.objekt] ? project.objekt : 'bildtafel';
      const cube = ambient[slot.id];
      const at = new Matrix4().makeRotationY(slot.turn * RAD).setPosition(slot.x, slot.y, slot.z);
      for (const group of groups.filter(({ tag }) => tag === model)) {
        const geometry = shade(decode(file, group, 'openness'), at, cube, index);
        if (group.surface === 'picture') meshes.push(this.picture(geometry, project, light));
        else {
          const list = merged.get(group.surface) ?? [];
          list.push(geometry);
          merged.set(group.surface, list);
        }
      }
      const [w, h, d] = sizes[model];
      shadows.push(
        flat(
          w * 1.22 + 0.04,
          d * 1.25 + 0.04,
          at.clone().multiply(new Matrix4().makeTranslation(0, 0.0015, 0))
        )
      );
      // name plate at the front edge
      const plate = plateGeometry(index, placed.length);
      const lean = new Matrix4()
        .makeRotationX(-38 * RAD)
        .setPosition(0, 0.006 + PLATE_RISE / 2, PLATE_FRONT - 0.006 - PLATE_RUN / 2);
      plates.push(shade(plate, at.clone().multiply(lean), cube, index));
      const foot = new BufferGeometry().copy(boxGeometry(PLATE_WIDTH, 0.009, 0.012));
      const footAt = at.clone().multiply(new Matrix4().makeTranslation(0, 0, PLATE_FRONT - 0.006));
      const steel = merged.get('steel') ?? [];
      steel.push(shade(foot, footAt, cube, index));
      merged.set('steel', steel);
      const box = new Box3(
        new Vector3(-0.35, 0, -d / 2 - 0.02),
        new Vector3(0.35, h + 0.03, 0.36)
      ).applyMatrix4(at);
      this.hits.push({ target: { kind: 'project', id: project.id }, box });
    });
    for (const [name, list] of merged)
      meshes.push(
        new Mesh(join(list), this.surfaces.create(name as Group['surface'], light, 'corners'))
      );
    if (placed.length) {
      const texture = plateTexture(placed);
      const plate = this.surfaces.text(texture, light, 'corners', 0.1);
      plate.transparent = false;
      plate.depthWrite = true;
      this.plateMaterials.push(plate);
      meshes.push(new Mesh(join(plates), plate));
      const shadow = new Mesh(
        join(shadows),
        new MeshBasicMaterial({
          map: shadowTexture(),
          color: '#000',
          transparent: true,
          depthWrite: false,
        })
      );
      shadow.renderOrder = -1;
      meshes.push(shadow);
    }
    return meshes;
  }

  private picture(geometry: BufferGeometry, project: HouseProject, light: RoomLight): Mesh {
    const material = this.surfaces.screen(blackTexture(), light);
    patchPicture(material);
    material.emissiveIntensity = 0;
    if (project.image) {
      const { src, width, height } = project.image;
      // arrives after the room itself, so it does not hold up the first view
      void this.surfaces.loadLate(src).then(
        (texture) => {
          texture.colorSpace = SRGBColorSpace;
          texture.anisotropy = 8;
          cover(texture, geometry, width / height);
          material.emissiveMap = texture;
          material.emissiveIntensity = 0.62;
          this.touch();
        },
        () => {}
      );
    }
    return new Mesh(geometry, material);
  }

  /** Everything one can point at in a room. */
  private targets(id: RoomId): void {
    const add = (target: Target, min: Vector3, max: Vector3) =>
      this.hits.push({ target, box: new Box3(min, max) });
    const around = (target: Target, place: Place, depth: number) => {
      const { min, max } = boxOf({ place, depth });
      add(target, new Vector3(...min), new Vector3(...max));
    };
    const screen = SCREENS[id];
    if (screen) add({ kind: 'screen' }, ...screen);
    if (id === 'flur')
      for (const { room, side, span, height } of DOORS) {
        const target: Target = { kind: 'door', room };
        if (side === 'S')
          add(target, new Vector3(1, height + 0.1, 8.9), new Vector3(2, height + 0.4, 9));
        else {
          const x = side === 'W' ? 0 : 2.25;
          add(
            target,
            new Vector3(x, 2.05, span[1] + 0.06),
            new Vector3(x + 0.75, 2.4, span[1] + 0.18)
          );
        }
      }
    if (id === 'werkstatt')
      add({ kind: 'archive' }, new Vector3(-0.66, 0, 3.94), new Vector3(-0.2, 1.9, 4.9));
    if (id === 'bibliothek')
      for (const { id: article, book } of this.options.content.articles)
        if (book) around({ kind: 'article', id: article }, book.place, BOOK_DEPTH);
    for (const { id: station, room, place, depth } of STATIONS)
      if (room === id) around({ kind: 'station', id: station }, place, depth);
  }

  /** Draw only rooms that can be seen from a point; a sky only where it belongs to the view. */
  private showFrom(p: Point, from: RoomId): void {
    for (const [id, { all, sky }] of this.rooms) {
      all.visible = canSeeRoom(p, from, id);
      for (const mesh of sky) mesh.visible = from === id || from === 'flur';
    }
  }

  // ---- moving --------------------------------------------------------------------------------

  /** Go to the usual place in a room. */
  async enter(id: RoomId, instant = false): Promise<void> {
    await this.load(id);
    await this.goTo(this.standOf(id), instant);
  }

  /** Where something stands and what has to fit into the picture: widths and how far in front. */
  private placeOf(
    target: Target
  ): { room: RoomId; place: Place; parts: [number, number][] } | null {
    const { projects, articles } = this.options.content;
    if (target.kind === 'project') {
      const project = projects.find(({ id }) => id === target.id);
      if (!project?.slot) return null;
      const [w, h] = this.sizes[project.objekt] ?? this.sizes.bildtafel;
      return {
        room: 'werkstatt',
        place: { ...project.slot, w, h, front: PLATE_FRONT },
        parts: [
          [w, 0],
          [PLATE_WIDTH, PLATE_FRONT],
        ],
      };
    }
    const station = target.kind === 'station' && STATIONS.find(({ id }) => id === target.id);
    const book = target.kind === 'article' && articles.find(({ id }) => id === target.id)?.book;
    const place = station ? station.place : book ? book.place : null;
    if (!place) return null;
    return {
      room: station ? station.room : 'bibliothek',
      place,
      parts: [[place.w, place.front]],
    };
  }

  /** Stand in front of something; `cover` is the share of the picture the text takes. */
  async focus(
    target: Target,
    cover: { top: number; right: number; bottom: number },
    instant = false
  ): Promise<void> {
    if (target.kind === 'project') await this.load('werkstatt');
    const found = this.placeOf(target);
    this.setHot(target);
    if (!found) {
      if (target.kind === 'project')
        await this.goTo({ x: -1.9, y: EYE, z: 4.75, yaw: -78 * RAD, pitch: -4 * RAD }, instant);
      return;
    }
    await this.load(found.room);
    const { place, parts } = found;
    const { bounds } = roomById(found.room);
    const a = place.turn * RAD;
    const rise = place.rise ?? 0.42;
    // things that lie flat reach as far behind their middle as in front of it
    const back = place.rise ? place.front : 0;
    // as close as the thing allows in the part of the picture without text
    const tall = Math.tan((this.camera.fov / 2) * RAD);
    const wide = tall * this.camera.aspect * (1 - cover.right) * 0.9;
    const high = Math.atan(tall * (1 - cover.top - cover.bottom) * 0.84);
    let goal: View | null = null;
    for (let away = 0.64; away < 3.4; away += 0.03) {
      const [x, z] = [place.x + Math.sin(a) * away, place.z + Math.cos(a) * away];
      const free =
        x > bounds.x[0] + 0.2 &&
        x < bounds.x[1] - 0.2 &&
        z > bounds.z[0] + 0.2 &&
        z < bounds.z[1] - 0.2;
      if (goal && !free) break;
      const y = Math.min(EYE, place.y + place.h / 2 + away * rise);
      const top = Math.atan2(place.y + place.h - y, away + back);
      const bottom = Math.atan2(place.y - y, away - place.front);
      goal = { x, y, z, yaw: a, pitch: (top + bottom) / 2 };
      const fits = parts.every(([w, front]) => w / 2 / (away - front) < wide);
      if (fits && (top - bottom) / 2 < high) break;
    }
    const arriving = this.goTo(goal!, instant);
    // move the picture instead of turning the head, so that the object is still seen from the front
    this.slide(cover.right, cover.bottom - cover.top, instant);
    await arriving;
  }

  /** Slide the picture out from under the text; the shares are those the text covers. */
  private slide(x: number, y: number, instant = false): void {
    this.shiftTo = { x, y };
    if (instant || this.options.calm) this.shift = { x, y };
    this.touch();
  }

  /** Light up a project or a book. */
  setHot(target: Target | null): void {
    const { projects, articles } = this.options.content;
    const index = (kind: Target['kind'], list: { id: string }[]) =>
      target && 'id' in target && target.kind === kind
        ? list.findIndex(({ id }) => id === target.id)
        : -1;
    const show = (room: RoomId, value: number) => {
      const light = this.lights.get(room);
      if (light) light.hot.value = value;
    };
    show(
      'werkstatt',
      index(
        'project',
        projects.filter(({ slot }) => slot)
      )
    );
    show(
      'bibliothek',
      index(
        'article',
        articles.filter(({ book }) => book)
      )
    );
    if (!target) this.slide(0, 0);
    this.touch();
  }

  /** Fly along the free floor, or cut when motion is unwanted or the way is long. */
  private goTo(goal: View, instant: boolean): Promise<void> {
    this.route = [];
    this.velocity.x = this.velocity.z = 0;
    this.flight?.done();
    this.flight = null;
    const way = this.walk.path(this.view, goal);
    const yaw =
      this.view.yaw +
      MathUtils.euclideanModulo(goal.yaw - this.view.yaw + Math.PI, 2 * Math.PI) -
      Math.PI;
    const points: View[] = [{ ...this.view }];
    const stops = way ?? [];
    let length = 0;
    let from: Point = this.view;
    const lengths = [0];
    for (const stop of [...stops.slice(0, -1), goal]) {
      length += Math.hypot(stop.x - from.x, stop.z - from.z);
      lengths.push(length);
      from = stop;
    }
    if (instant || this.options.calm || length > 11 || !way) {
      Object.assign(this.view, goal);
      this.aim.yaw = goal.yaw;
      this.aim.pitch = goal.pitch;
      this.arrive();
      return Promise.resolve();
    }
    // turn towards the way first and towards the goal at the end
    stops.slice(0, -1).forEach((stop, i) => {
      const t = lengths[i + 1] / Math.max(length, 1e-3);
      points.push({
        ...stop,
        y: MathUtils.lerp(this.view.y, goal.y, t),
        yaw: MathUtils.lerp(this.view.yaw, yaw, MathUtils.smoothstep(t, 0, 1)),
        pitch: MathUtils.lerp(this.view.pitch, goal.pitch, t),
      });
    });
    points.push({ ...goal, yaw });
    const turn = Math.abs(yaw - this.view.yaw);
    const time = MathUtils.clamp(0.45 + length * 0.24 + turn * 0.22, 0.6, 2.4);
    return new Promise((resolve) => {
      this.flight = {
        points,
        lengths:
          length > 1e-3
            ? lengths.map((l) => l / length)
            : lengths.map((_, i) => i / (lengths.length - 1)),
        at: 0,
        time,
        done: resolve,
      };
      this.touch();
    });
  }

  walkTo(point: Point): void {
    const way = this.walk.path(this.view, point);
    if (!way?.length) return;
    this.setHot(null);
    this.flight?.done();
    this.flight = null;
    if (this.options.calm) {
      const end = way[way.length - 1];
      this.view.x = end.x;
      this.view.z = end.z;
      this.arrive();
      return;
    }
    this.route = way;
    this.touch();
  }

  private arrive(): void {
    const room = roomAt(this.view.x, this.view.z, this.room);
    if (room !== this.room) {
      this.room = room;
      this.options.onRoom(room);
      void this.load(room).catch(() => {});
      this.playLogo();
    }
    this.touch();
  }

  /** Tell the stage which room the address already shows. */
  setRoom(id: RoomId): void {
    this.room = id;
  }

  private advance(dt: number): boolean {
    const { view, aim } = this;
    let moving = false;
    if (this.flight) {
      const f = this.flight;
      f.at = Math.min(1, f.at + dt / f.time);
      const t = f.at < 0.5 ? 4 * f.at ** 3 : 1 - (-2 * f.at + 2) ** 3 / 2;
      let i = 1;
      while (i < f.lengths.length - 1 && f.lengths[i] < t) i++;
      const k = MathUtils.clamp(
        (t - f.lengths[i - 1]) / Math.max(1e-6, f.lengths[i] - f.lengths[i - 1]),
        0,
        1
      );
      const [a, b] = [f.points[i - 1], f.points[i]];
      for (const c of ['x', 'y', 'z', 'yaw', 'pitch'] as const)
        view[c] = MathUtils.lerp(a[c], b[c], k);
      aim.yaw = view.yaw;
      aim.pitch = view.pitch;
      if (f.at >= 1) {
        this.flight = null;
        f.done();
      }
      moving = true;
    }
    const { shift, shiftTo } = this;
    if (Math.abs(shiftTo.x - shift.x) + Math.abs(shiftTo.y - shift.y) > 1e-4) {
      const near = 1 - Math.exp(-dt * 5);
      shift.x += (shiftTo.x - shift.x) * near;
      shift.y += (shiftTo.y - shift.y) * near;
      moving = true;
    }
    // keys: letters move, arrows turn left and right
    const on = (...names: string[]) => names.some((name) => this.keys.has(name));
    const ahead = Number(on('KeyW', 'ArrowUp')) - Number(on('KeyS', 'ArrowDown'));
    const side = Number(on('KeyD')) - Number(on('KeyA'));
    const turn = Number(on('ArrowLeft', 'KeyQ')) - Number(on('ArrowRight', 'KeyE'));
    if (turn) aim.yaw += turn * dt * 1.7;
    let want = { x: 0, z: 0 };
    if (ahead || side) {
      this.route = [];
      const f = forward(view.yaw);
      const n = Math.hypot(ahead, side);
      want = {
        x: ((f.x * ahead - f.z * side) / n) * SPEED,
        z: ((f.z * ahead + f.x * side) / n) * SPEED,
      };
    } else if (this.route.length) {
      const [next] = this.route;
      const d = Math.hypot(next.x - view.x, next.z - view.z);
      if (d < 0.06) this.route.shift();
      else {
        const pace = Math.min(SPEED, this.route.length === 1 ? 0.35 + d * 3.2 : SPEED);
        want = { x: ((next.x - view.x) / d) * pace, z: ((next.z - view.z) / d) * pace };
      }
      moving = true;
    }
    const ease = 1 - Math.exp(-dt * 11);
    this.velocity.x += (want.x - this.velocity.x) * ease;
    this.velocity.z += (want.z - this.velocity.z) * ease;
    if (Math.hypot(this.velocity.x, this.velocity.z) > 0.01) {
      const next = this.walk.move(view, this.velocity.x * dt, this.velocity.z * dt);
      if (next.x === view.x && next.z === view.z && !ahead && !side) this.route = [];
      view.x = next.x;
      view.z = next.z;
      moving = true;
    }
    if (!this.flight) {
      const soft = 1 - Math.exp(-dt * 16);
      const [dy, dp, dh] = [aim.yaw - view.yaw, aim.pitch - view.pitch, EYE - view.y];
      if (Math.abs(dy) + Math.abs(dp) > 1e-4) {
        view.yaw += dy * soft;
        view.pitch += dp * soft;
        moving = true;
      }
      if ((ahead || side || this.route.length) && Math.abs(dh) > 1e-3) view.y += dh * ease;
    }
    return moving;
  }

  // ---- input ---------------------------------------------------------------------------------

  private listen(): void {
    const { canvas } = this.options;
    const on = <K extends keyof WindowEventMap>(
      target: EventTarget,
      name: K,
      handler: (event: WindowEventMap[K]) => void,
      options?: AddEventListenerOptions
    ) => {
      target.addEventListener(name, handler as EventListener, options);
      this.cleanup.push(() => target.removeEventListener(name, handler as EventListener, options));
    };
    let grip: { id: number; x: number; y: number; far: number; at: number } | null = null;
    on(canvas, 'pointerdown', (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      grip = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        far: 0,
        at: event.timeStamp,
      };
      canvas.setPointerCapture(event.pointerId);
    });
    on(canvas, 'pointermove', (event) => {
      if (grip?.id === event.pointerId) {
        const [dx, dy] = [event.clientX - grip.x, event.clientY - grip.y];
        grip.x = event.clientX;
        grip.y = event.clientY;
        grip.far += Math.hypot(dx, dy);
        if (grip.far < 6) return;
        // the picked point stays under the finger
        const angle = (this.camera.fov * RAD) / canvas.clientHeight;
        this.flight?.done();
        this.flight = null;
        this.aim.yaw += dx * angle * 1.15;
        this.aim.pitch = MathUtils.clamp(this.aim.pitch + dy * angle * 1.15, -1.2, 1.1);
        this.options.onMoved();
        this.touch();
      } else if (event.pointerType === 'mouse') {
        const hit = this.pick(event.clientX, event.clientY);
        canvas.style.cursor = hit.target ? 'pointer' : 'grab';
        if (!this.flight) this.options.onHover(hit.target, event.clientX, event.clientY);
      }
    });
    on(canvas, 'pointerup', (event) => {
      if (grip?.id !== event.pointerId) return;
      const tap = grip.far < 8 && event.timeStamp - grip.at < 600;
      grip = null;
      if (!tap) return;
      const { target, floor } = this.pick(event.clientX, event.clientY);
      this.options.onHover(null, 0, 0);
      if (target?.kind === 'screen') this.playLogo();
      else if (target) this.options.onTarget(target);
      else if (floor) {
        this.options.onTarget(null);
        this.options.onMoved();
        this.walkTo(floor);
      }
    });
    on(canvas, 'pointercancel', () => (grip = null));
    on(canvas, 'pointerleave', () => this.options.onHover(null, 0, 0));
    const moves = /^(Key[WASDQE]|Arrow(Up|Down|Left|Right))$/;
    on(window, 'keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || !moves.test(event.code)) return;
      const focus = document.activeElement;
      if (focus instanceof HTMLElement && focus.closest('input, textarea')) return;
      // arrows still scroll an open list or text
      if (
        focus instanceof HTMLElement &&
        focus.closest('[data-haus-scroll]') &&
        event.code.startsWith('Arrow')
      )
        return;
      event.preventDefault();
      if (!this.keys.size) this.setHot(null);
      this.flight?.done();
      this.flight = null;
      this.keys.add(event.code);
      this.options.onMoved();
      this.touch();
    });
    on(window, 'keyup', (event) => this.keys.delete(event.code));
    on(window, 'blur', () => this.keys.clear());
    on(window, 'resize', () => this.resize());
    on(canvas, 'webglcontextlost' as keyof WindowEventMap, (event) => event.preventDefault());
    on(canvas, 'webglcontextrestored' as keyof WindowEventMap, () => this.touch());
  }

  private pick(clientX: number, clientY: number): { target: Target | null; floor: Point | null } {
    const area = this.options.canvas.getBoundingClientRect();
    const spot = new Vector2(
      ((clientX - area.left) / area.width) * 2 - 1,
      1 - ((clientY - area.top) / area.height) * 2
    );
    this.ray.setFromCamera(spot, this.camera);
    const { ray } = this.ray;
    const point = new Vector3();
    let best: { target: Target; distance: number } | null = null;
    for (const { target, box } of this.hits) {
      if (!ray.intersectBox(box, point)) continue;
      const distance = point.distanceTo(ray.origin);
      if (best && distance >= best.distance) continue;
      // step back a little: doors sit inside the wall
      const near = point.clone().addScaledVector(ray.direction, -0.2);
      if (this.walk.sees(ray.origin, near)) best = { target, distance };
    }
    if (best) return { target: best.target, floor: null };
    if (ray.direction.y > -0.02) return { target: null, floor: null };
    point
      .copy(ray.direction)
      .multiplyScalar(-ray.origin.y / ray.direction.y)
      .add(ray.origin);
    return {
      target: null,
      floor: this.walk.sees(ray.origin, point) ? { x: point.x, z: point.z } : null,
    };
  }

  // ---- drawing -------------------------------------------------------------------------------

  private resize(): void {
    const { canvas } = this.options;
    const width = canvas.clientWidth || innerWidth;
    const height = canvas.clientHeight || innerHeight;
    const budget = this.coarse ? PIXELS.coarse : PIXELS.fine;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(budget / (width * height)));
    this.renderer.setPixelRatio(ratio * this.scale);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    // about 78 degrees from left to right on a laptop, a taller cut on a phone held upright
    const wide = 2 * Math.atan(Math.tan(39 * RAD) / this.camera.aspect);
    this.camera.fov = MathUtils.clamp(wide / RAD, 46, 74);
    this.camera.updateProjectionMatrix();
    this.touch();
  }

  touch(): void {
    this.dirty = Math.max(this.dirty, 2);
    if (!this.frame && !this.closed) this.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number): void => {
    this.frame = 0;
    if (this.closed) return;
    const gap = now - this.last;
    this.last = now;
    const moving = this.advance(Math.min(gap / 1000, 0.05));
    // a flight passes through rooms on its way, only its end counts
    if (moving && !this.flight) this.arrive();
    const playing = this.video && !this.video.paused && !this.video.ended;
    if (moving || playing || this.stats.always) this.dirty = 2;
    if (this.dirty > 0) {
      this.dirty--;
      const { view, camera } = this;
      camera.position.set(view.x, view.y, view.z);
      camera.rotation.set(view.pitch, view.yaw, 0);
      const { clientWidth: w, clientHeight: h } = this.options.canvas;
      camera.setViewOffset(w, h, (this.shift.x * w) / 2, (this.shift.y * h) / 2, w, h);
      this.showFrom(view, roomAt(view.x, view.z, this.room));
      this.renderer.render(this.scene, camera);
      this.stats.frames++;
      this.stats.calls = this.renderer.info.render.calls;
      this.stats.triangles = this.renderer.info.render.triangles;
      if (moving && gap < 250) this.adapt(gap);
      // touch() may have asked for the next picture already; a second request would double every frame
      this.frame ||= requestAnimationFrame(this.tick);
    }
  };

  /** Fewer pixels when the device cannot keep up; the change is small enough not to be noticed. */
  private adapt(gap: number): void {
    this.slow.push(gap);
    if (this.slow.length < 45) return;
    const typical = [...this.slow].sort((a, b) => a - b)[30];
    this.slow = [];
    if (typical > (this.coarse ? 30 : 21) && this.scale > 0.6) {
      this.scale *= 0.85;
      this.resize();
    }
  }

  /** Picture settings used by the measuring scripts. */
  look(view: Partial<View>): void {
    Object.assign(this.view, view);
    this.aim.yaw = this.view.yaw;
    this.aim.pitch = this.view.pitch;
    this.touch();
  }

  dispose(): void {
    this.closed = true;
    cancelAnimationFrame(this.frame);
    this.flight?.done();
    for (const undo of this.cleanup) undo();
    this.video?.pause();
    this.video?.removeAttribute('src');
    this.scene.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      node.geometry.dispose();
      const material = node.material as MeshStandardMaterial;
      for (const map of [material.map, material.lightMap, material.normalMap, material.emissiveMap])
        map?.dispose();
      material.dispose();
    });
    this.pmrem.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}

// ---- pictures ----------------------------------------------------------------------------------

/** Crop a picture to the shape of the surface it is shown on. */
function cover(texture: Texture, geometry: BufferGeometry, ratio: number): void {
  const { position, uv } = geometry.attributes;
  const corner = (u: number, v: number) => {
    let best = 0;
    const off = (i: number) => Math.abs(uv.getX(i) - u) + Math.abs(uv.getY(i) - v);
    for (let i = 1; i < uv.count; i++) if (off(i) < off(best)) best = i;
    return new Vector3().fromBufferAttribute(position, best);
  };
  const origin = corner(0, 0);
  const w = origin.distanceTo(corner(1, 0));
  const h = origin.distanceTo(corner(0, 1));
  const share = w / h / ratio;
  if (share < 1) {
    texture.repeat.set(share, 1);
    texture.offset.set((1 - share) / 2, 0);
  } else {
    texture.repeat.set(1, 1 / share);
    texture.offset.set(0, 1 - 1 / share);
  }
}

function patchPicture(material: MeshStandardMaterial): void {
  material.roughness = 0.3;
  material.side = DoubleSide;
}

const blackTexture = () => painted([2, 2], (c) => c.fillRect(0, 0, 2, 2));

/** Soft shadow where an object touches the bench. */
const shadowTexture = () =>
  painted([64, 64], (c) => {
    const image = c.createImageData(64, 64);
    for (let y = 0; y < 64; y++)
      for (let x = 0; x < 64; x++) {
        const [u, v] = [Math.abs(x - 31.5) / 32, Math.abs(y - 31.5) / 32];
        const d = Math.hypot(Math.max(0, u - 0.62), Math.max(0, v - 0.62)) / 0.38;
        image.data[(x + y * 64) * 4 + 3] = 105 * (1 - Math.min(1, d)) ** 1.7;
      }
    c.putImageData(image, 0, 0);
  });

let dusk: Texture | undefined;

/** Late dusk behind the windows: sky, haze, two rows of trees and a few lights far away. */
const duskTexture = () => {
  if (dusk) return dusk;
  const [w, h] = [2048, 640];
  dusk = painted([w, h], (c) => {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#2b4468');
    sky.addColorStop(0.45, '#5f82a8');
    sky.addColorStop(0.64, '#a9bfd0');
    sky.addColorStop(0.73, '#d8d3c8');
    c.fillStyle = sky;
    c.fillRect(0, 0, w, h);
    let seed = 5;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const fir = (x: number, base: number, size: number) => {
      const wide = size * (0.15 + random() * 0.07);
      c.beginPath();
      c.moveTo(x, base - size);
      const steps = 15;
      const side = (k: number) => wide * (k / steps) ** 0.9 * (0.75 + random() * 0.4);
      for (let k = 1; k <= steps; k++) {
        const y = base - size + (size * k) / steps;
        const out = side(k);
        c.lineTo(x + out, y + size * 0.012);
        c.lineTo(x + out * 0.55, y - size * 0.006);
      }
      for (let k = steps; k > 0; k--) {
        const y = base - size + (size * k) / steps;
        const out = side(k);
        c.lineTo(x - out * 0.55, y - size * 0.006);
        c.lineTo(x - out, y + size * 0.012);
      }
      c.fill();
    };
    const broadleaf = (x: number, base: number, size: number) => {
      const [rx, ry] = [size * (0.24 + random() * 0.12), size * 0.34];
      const middle = base - size + ry;
      c.fillRect(x - size * 0.018, middle, size * 0.036, base - middle);
      for (let k = 0; k < 130; k++) {
        const [a, r] = [random() * Math.PI * 2, Math.sqrt(random())];
        c.beginPath();
        c.ellipse(
          x + Math.cos(a) * r * rx,
          middle + Math.sin(a) * r * ry,
          size * (0.03 + random() * 0.05),
          size * (0.02 + random() * 0.035),
          random() * 3,
          0,
          7
        );
        c.fill();
      }
    };
    const trees = (base: number, tall: number, count: number, colour: string) => {
      c.fillStyle = colour;
      c.fillRect(0, base - tall * 0.12, w, h);
      for (let i = 0; i < count; i++) {
        const x = ((i + random()) / count) * w;
        const size = tall * (0.5 + random() * 0.6);
        (random() < 0.55 ? fir : broadleaf)(x, base, size);
      }
    };
    trees(470, 62, 150, '#6d8398');
    trees(480, 78, 110, '#41566a');
    c.fillStyle = '#ffdca6';
    for (let i = 0; i < 14; i++) c.fillRect(90 + i * 137 + random() * 70, 466 + random() * 8, 3, 3);
    trees(506, 104, 84, '#18222d');
  });
  dusk.wrapS = MirroredRepeatWrapping;
  return dusk;
};
