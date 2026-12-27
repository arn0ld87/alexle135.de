// Two tiny loops without .NET. They tell a slow device or a browser without JIT apart from a slow runtime.

// (func (export "f") (param $n i32) (result i32)): sums i % 7 for i from 0 to n.
const sumModule = new Uint8Array([
  0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, 0x01, 0x06, 0x01, 0x60, 0x01, 0x7f, 0x01, 0x7f, 0x03, 0x02, 0x01,
  0x00, 0x07, 0x05, 0x01, 0x01, 0x66, 0x00, 0x00, 0x0a, 0x21, 0x01, 0x1f, 0x01, 0x02, 0x7f, 0x03, 0x40, 0x20, 0x02,
  0x20, 0x01, 0x41, 0x07, 0x70, 0x6a, 0x21, 0x02, 0x20, 0x01, 0x41, 0x01, 0x6a, 0x22, 0x01, 0x20, 0x00, 0x49, 0x0d,
  0x00, 0x0b, 0x20, 0x02, 0x0b,
]);
const rounds = 100_000_000;
const expected = 299_999_995;

function sumInJavaScript(n: number): number {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += i % 7;
  return sum;
}

function time(run: () => number): number {
  const began = performance.now();
  if (run() !== expected) throw new Error('Wrong sum in speed test');
  return Math.round(performance.now() - began);
}

export async function measureDevice(): Promise<{ javaScriptMs: number; wasmMs: number }> {
  const { instance } = await WebAssembly.instantiate(sumModule);
  const sum = instance.exports['f'] as (n: number) => number;
  return { javaScriptMs: time(() => sumInJavaScript(rounds)), wasmMs: time(() => sum(rounds)) };
}
