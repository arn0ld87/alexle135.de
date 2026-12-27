import { CSharpRunner } from './runner/client.ts';
import { measureAll } from './measure.ts';

const element = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const status = element('status');
const output = element('output');
const code = element<HTMLTextAreaElement>('code');
const stdin = element<HTMLTextAreaElement>('stdin');
const buttons = [element<HTMLButtonElement>('run'), element<HTMLButtonElement>('measure')] as const;
const setBusy = (busy: boolean): void => buttons.forEach((button) => (button.disabled = busy));

code.value = 'string? name = Console.ReadLine();\nConsole.WriteLine($"Hallo {name}!");\n';

let runner!: CSharpRunner;
const startRunner = (): void => {
  runner = new CSharpRunner();
  Object.assign(window, { runner });
};
startRunner();

try {
  const { runtimeMs, warmUpMs } = await runner.ready;
  status.textContent = `Bereit nach ${runtimeMs + warmUpMs} ms.`;
  setBusy(false);

  buttons[0].addEventListener('click', async () => {
    setBusy(true);
    const result = await runner.check(code.value, [{ stdin: stdin.value, expected: '' }]);
    const test = result.tests[0];
    if (!result.compile.ok)
      output.textContent = result.compile.diagnostics.map((d) => `Zeile ${d.line}: ${d.id} ${d.message}`).join('\n');
    else if (test && 'stopped' in test)
      output.textContent = 'Dein Programm wurde gestoppt.';
    else if (test)
      output.textContent =
        test.output +
        (test.error ? `\n${test.error} in Zeile ${test.errorLine}: ${test.errorMessage ?? ''}` : '');
    setBusy(false);
  });

  buttons[1].addEventListener('click', async () => {
    setBusy(true);
    // A second .NET runtime in the background would slow down everything measured.
    runner.dispose();
    const report = await measureAll((step) => (status.textContent = step)).catch(
      (error: unknown) => ({ failed: String(error) }),
    );
    startRunner();
    output.textContent = JSON.stringify(report, null, 2);
    const sent = await fetch('/measurements', { method: 'POST', body: JSON.stringify(report) }).then((r) => r.ok, () => false);
    status.textContent = sent ? 'Messung fertig und gesendet.' : 'Messung fertig, aber nicht gesendet.';
    setBusy(false);
  });
} catch (error) {
  status.textContent = `C# konnte nicht starten: ${String(error)}`;
}
