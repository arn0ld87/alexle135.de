export interface TestCase {
  expected: string;
  /** Text the program reads with Console.ReadLine. */
  stdin?: string;
  /** Replaces initial values of variables: name to C# expression. */
  given?: Record<string, string>;
  /** C# statements that call the player's methods or types. */
  probe?: string;
}

export interface Diagnostic {
  id: string;
  message: string;
  line: number;
  column: number;
  endLine: number;
  endColumn: number;
}

export interface CompileResult {
  ok: boolean;
  diagnostics: Diagnostic[];
  missingSyntax: string[];
}

export interface RunResult {
  passed: boolean;
  output: string;
  /** Exception type, or TimeLimit, StackLimit, OutputLimit, HarnessCompile, or GivenMissing with the variable as message. */
  error: string | null;
  errorMessage: string | null;
  errorLine: number | null;
}

/** Where the start time goes. All values in milliseconds, except the size. */
export interface StartTimings {
  /** Until the last file of the runtime has arrived. */
  loadedMs: number;
  /** Until .NET runs. */
  runtimeMs: number;
  /** First compile and first run. */
  warmUpMs: number;
  /** 0 when everything came from the cache. */
  transferredBytes: number;
}

export type WorkerRequest =
  | { type: 'compile'; code: string; requiredSyntax: string[] }
  | { type: 'run'; test: TestCase; limitMs: number };

export type WorkerResponse =
  | { type: 'ready'; timings: StartTimings }
  | { type: 'compiled'; result: CompileResult }
  | { type: 'ran'; result: RunResult }
  | { type: 'crashed'; message: string };
