import type { StartTimings, WorkerRequest, WorkerResponse } from './protocol.ts';

interface Bridge {
  Compile(code: string, requiredSyntaxJson: string): string;
  Run(testJson: string, limitMs: number): string;
}

const reply = (message: WorkerResponse): void => self.postMessage(message);

// The page passes the folder as the worker's name, so different builds can be compared.
// The full address keeps Vite's dev server from rewriting the import.
const runtimeUrl = new URL(`${self.name || '/_framework'}/dotnet.js`, self.location.origin).href;

async function start(): Promise<{ bridge: Bridge; timings: StartTimings }> {
  const { dotnet } = await import(/* @vite-ignore */ runtimeUrl);
  const runtime = await dotnet.create();
  const exports = await runtime.getAssemblyExports(runtime.getConfig().mainAssemblyName);
  const bridge = exports.Bridge as Bridge;
  const runtimeMs = performance.now();
  // Loads the compiler now, so the player's first run does not pay for it.
  bridge.Compile('Console.WriteLine(1 + 1);', '[]');
  bridge.Run('{"expected":"2"}', 5000);
  const files = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
  return {
    bridge,
    timings: {
      loadedMs: Math.round(Math.max(...files.map((file) => file.responseEnd))),
      runtimeMs: Math.round(runtimeMs),
      warmUpMs: Math.round(performance.now() - runtimeMs),
      transferredBytes: files.reduce((sum, file) => sum + file.transferSize, 0),
    },
  };
}

const started = start();
started.then(
  ({ timings }) => reply({ type: 'ready', timings }),
  (error: unknown) => reply({ type: 'crashed', message: String(error) }),
);

self.addEventListener('message', async ({ data }: MessageEvent<WorkerRequest>) => {
  try {
    const { bridge: csharp } = await started;
    if (data.type === 'compile') {
      const json = csharp.Compile(data.code, JSON.stringify(data.requiredSyntax));
      reply({ type: 'compiled', result: JSON.parse(json) });
    } else {
      reply({ type: 'ran', result: JSON.parse(csharp.Run(JSON.stringify(data.test), data.limitMs)) });
    }
  } catch (error) {
    // Stack overflow and out of memory end the whole .NET runtime.
    reply({ type: 'crashed', message: String(error) });
  }
});
