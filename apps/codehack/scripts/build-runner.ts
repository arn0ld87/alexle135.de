// Builds the C# runner for the browser. With "aot" it builds the comparison version, which takes minutes.
import { execFileSync } from 'node:child_process';
import { cpSync, rmSync } from 'node:fs';

const aot = process.argv[2] === 'aot';
const work = aot ? 'build/aot' : 'build/interpreter';
const target = aot ? 'build/framework-aot' : 'public/_framework';

rmSync(`${work}/out`, { recursive: true, force: true });
execFileSync(
  'dotnet',
  ['publish', 'runner/Web', '-c', 'Release', `-p:Aot=${aot}`, '--artifacts-path', `${work}/artifacts`, '-o', `${work}/out`, '--nologo', '-v', 'quiet'],
  { stdio: 'inherit' },
);
rmSync(target, { recursive: true, force: true });
cpSync(`${work}/out/wwwroot/_framework`, target, { recursive: true });
