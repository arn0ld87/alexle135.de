import type { CompileResult, RunResult, StartTimings, TestCase, WorkerRequest, WorkerResponse } from './protocol.ts';

export type TestOutcome = RunResult | { passed: false; stopped: 'timeout' | 'crash' };

export interface CheckResult {
  compile: CompileResult;
  /** One entry per test that ran. Checking ends after a time limit or crash. */
  tests: TestOutcome[];
}

class RunnerStopped extends Error {
  readonly reason: 'timeout' | 'crash';
  constructor(reason: 'timeout' | 'crash', message: string) {
    super(message);
    this.reason = reason;
  }
}

export interface RunnerOptions {
  startLimitMs?: number;
  compileLimitMs?: number;
  /** The guard inside the player's code ends loops and calls after this time. */
  testLimitMs?: number;
  /** Backup for code the guard cannot stop: the worker is replaced. */
  workerLimitMs?: number;
  frameworkPath?: string;
}

/** Runs C# in a worker. The page stays responsive and can always stop the worker. */
export class CSharpRunner {
  #worker!: Worker;
  #ready!: Promise<StartTimings>;
  #queue: Promise<unknown> = Promise.resolve();
  readonly #limits: Required<RunnerOptions>;

  constructor(options: RunnerOptions = {}) {
    this.#limits = { startLimitMs: 120_000, compileLimitMs: 30_000, testLimitMs: 5_000, workerLimitMs: 15_000, frameworkPath: '/_framework', ...options };
    this.#start();
  }

  get ready(): Promise<StartTimings> {
    return this.#ready;
  }

  check(code: string, tests: TestCase[], requiredSyntax: string[] = []): Promise<CheckResult> {
    const result = this.#queue.then(() => this.#check(code, tests, requiredSyntax));
    this.#queue = result.catch(() => undefined);
    return result;
  }

  dispose(): void {
    this.#worker.terminate();
  }

  async #check(code: string, tests: TestCase[], requiredSyntax: string[]): Promise<CheckResult> {
    try {
      await this.#ready;
    } catch {
      this.#start();
      await this.#ready;
    }
    const compile = await this.#compile(code, requiredSyntax);
    const outcomes: TestOutcome[] = [];
    if (!compile.ok) return { compile, tests: outcomes };
    for (const test of tests) {
      try {
        const answer = await this.#ask(
          { type: 'run', test, limitMs: this.#limits.testLimitMs },
          'ran',
          this.#limits.workerLimitMs,
        );
        outcomes.push(answer.result);
        if (answer.result.error === 'TimeLimit') break;
      } catch (error) {
        if (!(error instanceof RunnerStopped)) throw error;
        this.#restart();
        outcomes.push({ passed: false, stopped: error.reason });
        break;
      }
    }
    return { compile, tests: outcomes };
  }

  async #compile(code: string, requiredSyntax: string[]): Promise<CompileResult> {
    try {
      const request: WorkerRequest = { type: 'compile', code, requiredSyntax };
      return (await this.#ask(request, 'compiled', this.#limits.compileLimitMs)).result;
    } catch (error) {
      this.#restart();
      throw error;
    }
  }

  #start(): void {
    this.#worker = new Worker(new URL('./worker.ts', import.meta.url), {
      type: 'module',
      name: this.#limits.frameworkPath,
    });
    this.#ready = this.#ask(null, 'ready', this.#limits.startLimitMs).then(({ timings }) => timings);
    // Callers see the failure when they await ready; this only avoids an unhandled rejection.
    this.#ready.catch(() => undefined);
  }

  #restart(): void {
    this.#worker.terminate();
    this.#start();
  }

  #ask<T extends WorkerResponse['type']>(
    request: WorkerRequest | null,
    expected: T,
    limitMs: number,
  ): Promise<Extract<WorkerResponse, { type: T }>> {
    const worker = this.#worker;
    return new Promise((resolve, reject) => {
      const finish = (act: () => void): void => {
        clearTimeout(timer);
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
        act();
      };
      const onMessage = ({ data }: MessageEvent<WorkerResponse>): void => {
        if (data.type === expected) finish(() => resolve(data as Extract<WorkerResponse, { type: T }>));
        else if (data.type === 'crashed') finish(() => reject(new RunnerStopped('crash', data.message)));
      };
      const onError = (event: ErrorEvent): void =>
        finish(() => reject(new RunnerStopped('crash', event.message)));
      const timer = setTimeout(
        () => finish(() => reject(new RunnerStopped('timeout', `No answer after ${limitMs} ms`))),
        limitMs,
      );
      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', onError);
      if (request) worker.postMessage(request);
    });
  }
}
