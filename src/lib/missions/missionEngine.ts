// Missions-Engine: führt eine V86Mission über den Agenten in der VM aus und beantwortet den
// Befehl `mission` (status, hint, check, solve, flag, next) sowie die stille Prüfung nach
// jedem Prompt. Kein DOM, keine Uhr außer der injizierten: testbar mit einem Fake-Runner.
import { activeMarkerScript } from './missionBridge';
import {
  FLAG_PATTERN,
  type MissionCommand,
  type MissionReply,
  type V86Mission,
} from './missionTypes';

export interface MissionRunner {
  run(script: string, timeoutMs?: number): Promise<{ exitCode: number; output: string }>;
}

export type StepState = 'erledigt' | 'aktuell' | 'offen';

export interface MissionSnapshot {
  missionId: string;
  stepIndex: number;
  stepCount: number;
  hintLevel: number;
  withSolution: boolean;
  startedAt: number;
  finishedAt: number | null;
  flag: string | null;
  /** Status je Schritt für die Schrittliste der Seite. */
  stepStates: StepState[];
  /** Letzte Rückmeldung (Erfolg, Fast-Meldung, check) für die Seite. */
  feedback: string | null;
}

/** Ereignisse an die Seite (#396): Pager und Akte reagieren darauf, ohne `mission` abzufragen. */
export type EngineEvent =
  | { type: 'schritt-erledigt'; missionId: string; stepIndex: number; stepId: string }
  | {
      type: 'vorfall-geloest';
      missionId: string;
      flag: string;
      durationMs: number;
      withSolution: boolean;
      hintsUsed: number;
      finishedAt: number;
    }
  /** Ergebnis, das `mission` nicht mehr abwartet: später Fehlschlag oder abgebrochene Prüfung. */
  | { type: 'pruefung-meldung'; missionId: string; text: string };

interface EngineOptions {
  now?: () => number;
  onChange?: (snapshot: MissionSnapshot) => void;
  /** `mission next`: Die Seite startet die nächste Mission und liefert die Antwort. */
  onNext?: () => Promise<MissionReply>;
  onEvent?: (event: EngineEvent) => void;
  /**
   * Die Seite zeigt Erfolge im Pager (#397): Die stille Prüfung schreibt sie dann nicht noch
   * einmal ins Terminal. `mission check` antwortet weiter im Terminal.
   */
  successInPager?: boolean;
}

const HOME = '/home/azubi';
// Prüfungen mit mehreren git-Aufrufen brauchen auf langsamen Geräten deutlich über 10 s.
const VERIFY_TIMEOUT_MS = 45_000;
/**
 * `mission` wartet in der VM 15 s auf eine Antwort (mission.sh). Dauert `mission check` länger,
 * antwortet die Engine vorher, mit Reserve für den Weg zurück in die VM; das Ergebnis kommt danach als Ereignis `pruefung-meldung`.
 */
export const CHECK_ANTWORT_MS = 8_000;
const PRUEFUNG_LAEUFT =
  'Die Prüfung läuft noch, dein Linux ist gerade langsam. Das Ergebnis kommt gleich im Pager.';
const PRUEFUNG_ABGEBROCHEN =
  'Die Prüfung hat zu lange gedauert und wurde abgebrochen. Über deine Lösung sagt das nichts. Tippe `mission check`, dann wird noch einmal geprüft.';
// Beim ersten Start lädt das 9p-Dateisystem jede Datei einzeln nach; ein setup kann dann dauern.
const SETUP_TIMEOUT_MS = 60_000;

/** Exit-Code für eine Prüfung ohne Ergebnis. */
const ABBRUCH = 3;

const ok = (text: string): MissionReply => ({ exitCode: 0, text });
const notYet = (text: string): MissionReply => ({ exitCode: 1, text });

/** Befehle, die nur den Stand der Engine lesen oder ändern, nie die VM. */
const SOFORT = new Set<MissionCommand>(['hint', 'solve', 'flag']);

export class MissionEngine {
  private stepIndex = 0;
  private hintLevel = 0;
  // Abgerufene Tipps über alle Schritte, für Akte und Abzeichen.
  private hintsUsed = 0;
  private withSolution = false;
  private startedAt = 0;
  private finishedAt: number | null = null;
  private flag: string | null = null;
  private feedback: string | null = null;
  // Fingerabdruck des Artefakts bei der letzten Fast-Meldung; je Schritt zurückgesetzt.
  private reportedFingerprint: string | null = null;
  // Prompt-Hook und `mission check` können sich überholen; alles läuft nacheinander.
  private queue: Promise<unknown> = Promise.resolve();
  // Entprellung der stillen Prüfung (#392): Wartet schon eine, verdrängt die neue sie.
  private promptTicket = 0;
  // setup gelaufen: Ab dann beantworten Befehle ohne VM-Lauf den Stand sofort (#421).
  private aufgesetzt = false;
  // Abbruch der stillen Prüfung ist für diesen Schritt schon gemeldet.
  private abbruchGemeldet = false;
  private readonly now: () => number;

  constructor(
    readonly mission: V86Mission,
    private readonly runner: MissionRunner,
    private readonly options: EngineOptions = {}
  ) {
    this.now = options.now ?? Date.now;
  }

  /** Stellt den Ausgangszustand her und startet die Zeit. */
  start(): Promise<void> {
    return this.enqueue(async () => {
      const script = `set -e\ncd ${HOME}\n${this.mission.setup}\n${activeMarkerScript(true)}`;
      const result = await this.runner.run(script, SETUP_TIMEOUT_MS);
      if (result.exitCode !== 0) {
        throw new Error(`Setup von ${this.mission.id} fehlgeschlagen: ${result.output.trim()}`);
      }
      this.stepIndex = 0;
      this.hintLevel = 0;
      this.hintsUsed = 0;
      this.withSolution = false;
      this.finishedAt = null;
      this.flag = null;
      this.feedback = null;
      this.abbruchGemeldet = false;
      this.reportedFingerprint = await this.artefactFingerprint();
      this.startedAt = this.now();
      this.aufgesetzt = true;
      // Stille Prüfungen, die während des setups aufgelaufen sind, prüften den alten Zustand:
      // Sie entfallen, statt den ersten `mission`-Befehl aufzuhalten (#421).
      this.promptTicket += 1;
      this.emit();
    });
  }

  handle(command: MissionCommand): Promise<MissionReply> {
    if (command === '__prompt') {
      const ticket = ++this.promptTicket;
      return this.enqueue(() =>
        ticket === this.promptTicket ? this.dispatch(command) : Promise.resolve(ok(''))
      );
    }
    // Ohne VM-Lauf (#421): `status` sofort, auch während setup oder Prüfung laufen; Tipp, Lösung
    // und Flagge sofort, sobald der Vorfall aufgesetzt ist. Sonst warteten sie hinter einem
    // laufenden Skript in der VM, beim ersten Befehl nach dem Start bis zu drei Sekunden.
    // Ein expliziter Befehl hat Vorrang: Noch wartende stille Prüfungen entfallen.
    this.promptTicket += 1;
    if (command === 'status' || (this.aufgesetzt && SOFORT.has(command))) {
      return this.dispatch(command);
    }
    if (command !== 'check') return this.enqueue(() => this.dispatch(command));
    // Gefragt ist nach dem Schritt von jetzt: Hat ihn die stille Prüfung davor schon abgehakt, wäre
    // ein „noch nicht“ zum nächsten Schritt die falsche Antwort auf eine richtige Lösung.
    const gefragt = this.stepIndex;
    return this.rechtzeitig(
      this.enqueue(async () =>
        !this.finished && this.stepIndex > gefragt
          ? ok(this.erledigtText(gefragt))
          : this.dispatch(command)
      )
    );
  }

  /**
   * Antwortet spätestens nach `CHECK_ANTWORT_MS`, Wartezeit in der Schlange eingerechnet. Ein
   * späterer Fehlschlag geht als Ereignis an die Seite; Erfolge melden sich dort ohnehin.
   */
  private rechtzeitig(antwort: Promise<MissionReply>): Promise<MissionReply> {
    return new Promise((resolve, reject) => {
      let zuSpaet = false;
      const timer = setTimeout(() => {
        zuSpaet = true;
        resolve(notYet(PRUEFUNG_LAEUFT));
      }, CHECK_ANTWORT_MS);
      antwort.then(
        (reply) => {
          clearTimeout(timer);
          if (!zuSpaet) resolve(reply);
          else if (reply.exitCode !== 0) this.meldePruefung(reply.text);
        },
        (error: unknown) => {
          clearTimeout(timer);
          if (!zuSpaet) reject(error);
          else this.meldePruefung(PRUEFUNG_ABGEBROCHEN);
        }
      );
    });
  }

  private meldePruefung(text: string) {
    this.options.onEvent?.({ type: 'pruefung-meldung', missionId: this.mission.id, text });
  }

  snapshot(): MissionSnapshot {
    return {
      missionId: this.mission.id,
      stepIndex: this.stepIndex,
      stepCount: this.mission.steps.length,
      hintLevel: this.hintLevel,
      withSolution: this.withSolution,
      startedAt: this.startedAt,
      finishedAt: this.finishedAt,
      flag: this.flag,
      stepStates: this.mission.steps.map((_, i) =>
        this.finished || i < this.stepIndex
          ? 'erledigt'
          : i === this.stepIndex
            ? 'aktuell'
            : 'offen'
      ),
      feedback: this.feedback,
    };
  }

  private get finished() {
    return this.finishedAt !== null;
  }

  private get step() {
    return this.mission.steps[this.stepIndex];
  }

  private stepLabel(index = this.stepIndex) {
    return `Schritt ${index + 1}/${this.mission.steps.length}`;
  }

  /** Meldung zu einem erledigten Schritt samt Hinweis auf den aktuellen. */
  private erledigtText(index: number) {
    return `${this.stepLabel(index)} erfüllt: ${this.mission.steps[index].title}\nWeiter mit ${this.stepLabel()}: ${this.step.title} (\`mission status\`)`;
  }

  private async dispatch(command: MissionCommand): Promise<MissionReply> {
    switch (command) {
      case 'status':
        return ok(this.status());
      case 'hint':
        return this.hint();
      case 'check':
        return this.check(false);
      case '__prompt':
        return this.check(true);
      case 'solve':
        return this.solve();
      case 'flag':
        return this.finished
          ? ok(this.flag ?? '')
          : notYet(`Noch keine Flagge. ${this.stepLabel()} ist offen.`);
      case 'next':
        return this.options.onNext
          ? this.options.onNext()
          : ok('`mission next` geht nur auf der Missionsseite.');
    }
  }

  private status(): string {
    if (this.finished) {
      return `${this.mission.title}: geschafft. Flagge: ${this.flag}`;
    }
    const { title, description } = this.step;
    return `${this.mission.title} · ${this.stepLabel()}: ${title}\n${description}`;
  }

  private hint(): MissionReply {
    if (this.finished) return ok('Mission geschafft, keine Tipps nötig.');
    const { hints } = this.step;
    if (this.hintLevel >= hints.length) {
      return ok('Keine weiteren Tipps. `mission solve` zeigt einen Lösungsweg.');
    }
    this.hintLevel += 1;
    this.hintsUsed += 1;
    this.emit();
    return ok(`Tipp ${this.hintLevel}/${hints.length}: ${hints[this.hintLevel - 1]}`);
  }

  private solve(): MissionReply {
    if (this.finished) return ok('Mission geschafft.');
    this.withSolution = true;
    this.emit();
    return ok(`Lösungsweg für ${this.stepLabel()}:\n  ${this.step.solution}`);
  }

  // `silent` = Prompt-Hook: Erfolg immer melden, Fehlschlag nur als Fast-Meldung (Artefakt
  // existiert und hat sich seit der letzten Meldung geändert).
  private async check(silent: boolean): Promise<MissionReply> {
    if (this.finished) return silent ? ok('') : ok(this.status());
    // Prüfung, Fingerabdruck des Artefakts und Diagnose in einem Aufruf: Jede Runde zur VM kostet
    // im Browser rund eine Sekunde, die Länge des Skripts kaum (#399).
    const nextTarget = this.mission.steps[this.stepIndex + 1]?.target;
    // Die stille Prüfung meldet nur ein geändertes Artefakt; die Diagnose läuft dann auch nur da.
    const script = checkScript(
      this.step,
      nextTarget,
      silent ? this.reportedFingerprint : undefined
    );
    // Agent-Fehler (Timeout, Protokoll) schluckt nur die stille Prüfung; bei `mission check` gehen
    // sie bis ins Terminal (`mission: …`), statt wie ein fachlicher Fehlschlag auszusehen.
    const run = this.runner.run(script, VERIFY_TIMEOUT_MS);
    const result = await (silent ? run.catch(() => ({ exitCode: ABBRUCH, output: '' })) : run);
    // Das Prüfskript endet nur mit 0 oder 1. Alles andere heißt: Der Gast hat es abgebrochen
    // (Zeitlimit). Das ist kein fachlicher Fehlschlag und darf nicht so aussehen.
    if (result.exitCode > 1) {
      return this.abbruch(silent);
    }
    if (result.exitCode !== 0) {
      const { fingerprint, diagnose } = parseCheckOutput(result.output, !!this.step.target);
      if (silent && (fingerprint === null || fingerprint === this.reportedFingerprint)) {
        return ok('');
      }
      // Auch `mission check` gilt als Meldung: Der Prompt-Hook danach wiederholt sie nicht.
      if (fingerprint !== null) this.reportedFingerprint = fingerprint;
      return this.report(notYet(this.fallback(diagnose)));
    }

    const done = `${this.stepLabel()} erfüllt: ${this.step.title}`;
    if (this.stepIndex + 1 < this.mission.steps.length) {
      this.emitStepDone();
      this.stepIndex += 1;
      this.hintLevel = 0;
      this.abbruchGemeldet = false;
      // Ausgangswert: Ein Artefakt, das beim Betreten schon da ist (etwa ein leerer Zielordner aus
      // dem vorigen Schritt), meldet sich erst, wenn es sich ändert. Das Prüfskript hat ihn schon
      // mitgeliefert.
      this.reportedFingerprint = parseCheckOutput(result.output, !!nextTarget).fingerprint;
      return this.quiet(
        silent,
        this.report(
          ok(`${done}\nWeiter mit ${this.stepLabel()}: ${this.step.title} (\`mission status\`)`)
        )
      );
    }
    const reply = await this.finish(done, silent);
    return reply.exitCode === 0 ? this.quiet(silent, reply) : reply;
  }

  /** Prüfung ohne Ergebnis: `mission check` erfährt es immer, der Pager einmal je Schritt. */
  private abbruch(silent: boolean): MissionReply {
    if (!silent) {
      this.abbruchGemeldet = true;
      return { exitCode: ABBRUCH, text: PRUEFUNG_ABGEBROCHEN };
    }
    if (!this.abbruchGemeldet) {
      this.abbruchGemeldet = true;
      this.meldePruefung(PRUEFUNG_ABGEBROCHEN);
    }
    return ok('');
  }

  /** Erfolg der stillen Prüfung: im Terminal leer, wenn die Seite ihn im Pager zeigt. */
  private quiet(silent: boolean, reply: MissionReply): MissionReply {
    return silent && this.options.successInPager ? ok('') : reply;
  }

  /** Fingerabdruck des Artefakts oder `null`, wenn der Schritt keins hat oder es fehlt. */
  private async artefactFingerprint(): Promise<string | null> {
    const target = this.step?.target;
    if (!target) return null;
    const result = await this.runner
      .run(fingerprintScript(target), VERIFY_TIMEOUT_MS)
      .catch(() => ({ exitCode: 1, output: '' }));
    return result.exitCode === 0 ? result.output.trim() : null;
  }

  /** Diagnose vor failMessage vor dem allgemeinen Hinweis. */
  private fallback(diagnoseOutput: string): string {
    const text = diagnoseOutput.trim();
    return text || this.step.failMessage || 'Noch nicht erfüllt. `mission hint` hilft weiter.';
  }

  private report(reply: MissionReply): MissionReply {
    this.feedback = reply.text;
    this.emit();
    return reply;
  }

  private async finish(done: string, silent: boolean): Promise<MissionReply> {
    // Die Flagge prüft alle Schritte erneut und kann deshalb ebenso am Zeitlimit scheitern.
    const run = this.runner.run(`cd ${HOME}\n${this.mission.flag}`, VERIFY_TIMEOUT_MS);
    const result = await (silent ? run.catch(() => ({ exitCode: ABBRUCH, output: '' })) : run);
    if (result.exitCode > 1) return this.abbruch(silent);
    const flag = result.output.trim();
    if (result.exitCode !== 0 || !FLAG_PATTERN.test(flag)) {
      // Zielzustand passt nicht zur Flagge: Mission bleibt offen, statt eine falsche auszugeben.
      return notYet(
        `${done}\nDie Flagge ließ sich nicht erzeugen. Prüfe den Zustand mit \`mission check\`.`
      );
    }
    this.flag = flag;
    this.finishedAt = this.now();
    // Erst jetzt: Scheitert die Flagge, bleibt der letzte Schritt offen und meldet sich beim
    // nächsten Versuch nicht doppelt.
    this.emitStepDone();
    const durationMs = this.finishedAt - this.startedAt;
    this.options.onEvent?.({
      type: 'vorfall-geloest',
      missionId: this.mission.id,
      flag,
      durationMs,
      withSolution: this.withSolution,
      hintsUsed: this.hintsUsed,
      finishedAt: this.finishedAt,
    });
    await this.runner.run(activeMarkerScript(false)).catch(() => {});
    const note = this.withSolution ? ' (mit Lösung)' : '';
    const lines = [
      done,
      '',
      `Mission ${this.mission.nr} geschafft · Flagge ${flag} · ${formatClock(durationMs)}${note} · weiter mit \`mission next\``,
    ];
    return this.report(ok(lines.join('\n')));
  }

  private emitStepDone() {
    this.options.onEvent?.({
      type: 'schritt-erledigt',
      missionId: this.mission.id,
      stepIndex: this.stepIndex,
      stepId: this.step.id,
    });
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const next = this.queue.then(task, task);
    this.queue = next.catch(() => {});
    return next;
  }

  private emit() {
    this.options.onChange?.(this.snapshot());
  }
}

// Läuft als root über den Agenten; Marker `# artefakt` erkennt der Fake-Runner im Test.
// Inhalt statt Zeitstempel: Ein erneutes Schreiben mit gleichem Inhalt bleibt stumm.
function fingerprintScript(target: string): string {
  const quoted = `'${target.replace(/'/g, `'\\''`)}'`;
  return [
    '# artefakt',
    `cd ${HOME} && t=${quoted}`,
    '[ -e "$t" ] || exit 1',
    'if [ -d "$t" ]; then { find "$t" | sort; find "$t" -type f -exec md5sum {} + | sort; } | md5sum',
    'else md5sum < "$t"; fi',
  ].join('\n');
}

// Kern des Fingerabdrucks: Inhalt statt Zeitstempel, ein erneutes Schreiben mit gleichem Inhalt
// bleibt stumm. Gibt nichts aus, wenn das Artefakt fehlt.
function fingerprintBody(target: string): string[] {
  const quoted = `'${target.replace(/'/g, `'\\''`)}'`;
  return [
    `t=${quoted}`,
    'if [ ! -e "$t" ]; then :',
    'elif [ -d "$t" ]; then { find "$t" | sort; find "$t" -type f -exec md5sum {} + | sort; } | md5sum',
    'else md5sum < "$t"; fi',
  ];
}

const printFingerprint = (target: string) => [
  'fp=$({',
  ...fingerprintBody(target),
  '} 2>/dev/null)',
  'printf "fp=%s\\n" "$fp"',
];

// Ein Aufruf je Prüfung; Marker `# pruefen` erkennt der Fake-Runner. Erfüllt: Exit 0, dazu der
// Fingerabdruck des Artefakts des nächsten Schritts (Ausgangswert). Sonst Exit 1; bei einem
// Artefakt steht dessen Fingerabdruck in der ersten Zeile (`fp=…`, leer = fehlt), danach die
// Ausgabe der Diagnose.
// `silentSince` (nur stille Prüfung): zuletzt gemeldeter Fingerabdruck. Ohne Artefakt oder bei
// unverändertem Artefakt bleibt die Diagnose dann aus, sie würde ohnehin verworfen.
export function checkScript(
  step: { verify: string; target?: string; diagnose?: string },
  nextTarget?: string,
  silentSince?: string | null
): string {
  const silent = silentSince !== undefined;
  const diagnose =
    step.diagnose && (!silent || step.target)
      ? [
          ...(silent && step.target
            ? [`[ "$fp" = '${(silentSince ?? '').replace(/'/g, '')}' ] && exit 1`]
            : []),
          `( ${step.diagnose}`,
          ') 2>/dev/null',
        ]
      : [];
  return [
    '# pruefen',
    `cd ${HOME}`,
    `if ( ${step.verify}`,
    ') >/dev/null 2>&1; then',
    ...(nextTarget ? printFingerprint(nextTarget) : []),
    'exit 0',
    'fi',
    ...(step.target ? printFingerprint(step.target) : []),
    ...diagnose,
    'exit 1',
  ].join('\n');
}

export function parseCheckOutput(
  output: string,
  hasTarget: boolean
): { fingerprint: string | null; diagnose: string } {
  if (!hasTarget) return { fingerprint: null, diagnose: output };
  const [first = '', ...rest] = output.split('\n');
  const fp = first.startsWith('fp=') ? first.slice(3).trim() : '';
  return { fingerprint: fp || null, diagnose: rest.join('\n') };
}

/** mm:ss für den Abschlussblock, z. B. `06:42`. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')} min`;
}
