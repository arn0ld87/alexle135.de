import type { Diagnostic, RunResult } from '../runner/protocol.ts';

/** Names beginners use, in their correct spelling. */
const known = [
  'Console', 'WriteLine', 'Write', 'ReadLine', 'Parse', 'TryParse', 'ToString', 'Length', 'Count', 'Add', 'Contains',
  'Split', 'Trim', 'Math', 'Round', 'List', 'Dictionary', 'string', 'int', 'double', 'bool', 'char', 'var', 'true', 'false',
  'if', 'else', 'for', 'foreach', 'while', 'return',
];

function spelling(name: string, code: string): string | null {
  const names = [...known, ...(code.match(/[A-Za-z_ÄÖÜäöüß]\w*/g) ?? [])];
  return names.find((other) => other !== name && other.toLowerCase() === name.toLowerCase()) ?? null;
}

/** One letter missing, added or wrong, for names long enough that this is no coincidence. */
function almost(name: string): string | null {
  const differs = (a: string, b: string): boolean => {
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    return a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i + 1);
  };
  const near = (other: string): boolean =>
    Math.abs(other.length - name.length) <= 1 && (name.length < other.length ? differs(name, other) : differs(other, name));
  return name.length < 5 ? null : (known.find((other) => other !== name && near(other)) ?? null);
}

/** `rest` is the rest of the line from the place of the error. */
type Explain = (names: string[], code: string, rest: string) => string;

const semicolon = 'Hier fehlt ein Semikolon `;`. Jede Anweisung endet damit, wie ein Satz mit einem Punkt.';

const missing = (sign: string, extra = ''): Explain => () => `Hier fehlt ${sign}.${extra}`;

const unknownName: Explain = ([name = ''], code) => {
  const right = spelling(name, code);
  if (right) return `C# unterscheidet Groß- und Kleinschreibung: Meinst Du \`${right}\` statt \`${name}\`?`;
  if (['WriteLine', 'ReadLine', 'Write'].includes(name)) return `Vor \`${name}\` fehlt \`Console.\`.`;
  const near = almost(name);
  if (near) return `C# kennt \`${name}\` nicht. Meinst Du \`${near}\`?`;
  return `C# kennt \`${name}\` nicht. Ist es ein Tippfehler? Eine Variable musst Du vorher anlegen, Text gehört in Anführungszeichen.`;
};

const unknownMember: Explain = ([type = '', name = ''], code) => {
  const right = spelling(name, code);
  return right
    ? `C# unterscheidet Groß- und Kleinschreibung: Meinst Du \`${right}\` statt \`${name}\`?`
    : `\`${type}\` hat nichts, das \`${name}\` heißt. Prüfe die Schreibweise.`;
};

const wrongType: Explain = ([from = '', to = '']) => {
  if (from === 'string' && ['int', 'double'].includes(to))
    return `Du hast Text, brauchst aber eine Zahl. \`${to}.Parse(…)\` wandelt Text in eine Zahl um.`;
  if (to === 'string') return 'Du hast eine Zahl oder einen anderen Wert, brauchst aber Text. `$"{wert}"` macht Text daraus.';
  if (to === 'bool') return 'Hier braucht C# etwas, das wahr oder falsch ist. Zum Vergleichen schreibst Du `==`, nicht `=`.';
  return `Ein Wert vom Typ \`${from}\` passt nicht in \`${to}\`.`;
};

const compiler: Record<string, Explain> = {
  CS1001: () =>
    'Hier erwartet C# einen Namen. Ein Name beginnt mit einem Buchstaben. Meinst Du eine Kommazahl, schreib sie mit Punkt: `2.5`.',
  CS1002: (_names, _code, rest) => {
    if (rest.startsWith(')')) return 'Hier steht eine schließende Klammer `)` zu viel.';
    if (rest.startsWith('"')) return 'Vor dem Text fehlt eine öffnende Klammer `(`.';
    return semicolon;
  },
  CS1026: missing('eine schließende Klammer `)`', ' Zu jeder `(` gehört eine `)`.'),
  CS1513: missing('eine schließende geschweifte Klammer `}`', ' Zu jeder `{` gehört eine `}`.'),
  CS1514: missing('eine öffnende geschweifte Klammer `{`'),
  CS1003: ([sign = 'ein Zeichen'], _code, rest) => {
    if (sign !== ',') return `C# erwartet hier \`${sign}\`. Oft fehlt kurz davor etwas.`;
    if (rest === '') return semicolon;
    if (rest.startsWith('==')) return 'Beim Anlegen steht nur ein `=`. Zwei davon vergleichen etwas.';
    return 'Hier stehen zwei Dinge nebeneinander, die C# nicht verbinden kann. Namen haben keine Leerzeichen, und Text steht in Anführungszeichen `"`.';
  },
  CS1010: missing('das schließende Anführungszeichen `"`', ' Text muss in derselben Zeile enden, in der er beginnt.'),
  CS1039: missing('das schließende Anführungszeichen `"`'),
  CS1012: () => 'Einfache Anführungszeichen `\'` sind nur für ein einzelnes Zeichen da. Text steht in doppelten: `"…"`.',
  CS1056: ([sign = '']) =>
    sign === '$' ? 'Direkt hinter dem `$` muss ein Anführungszeichen stehen: `$"…"`.' : `Das Zeichen \`${sign}\` versteht C# hier nicht. Kopierte Anführungszeichen wie „ und “ musst Du durch \`"\` ersetzen.`,
  CS1009: () => 'Nach einem `\\` im Text erwartet C# ein bestimmtes Zeichen. Für einen echten Backslash schreibst Du `\\\\`.',
  CS1022: () => 'Hier steht eine Klammer zu viel, oder weiter oben fehlt eine.',
  CS1525: () => 'An dieser Stelle fehlt ein Wert, oder ein Zeichen steht zu viel.',
  CS8076: () => 'Einer Lücke im Text fehlt die schließende Klammer `}`. So sieht sie aus: `{name}`.',
  CS0723: ([type = '']) => `Hinter \`${type}\` gehört ein Punkt, zum Beispiel \`Console.WriteLine(…)\`.`,
  CS1733: () => 'Hier fehlt ein Wert.',
  CS0103: unknownName,
  CS0246: unknownName,
  CS0117: unknownMember,
  CS1061: unknownMember,
  CS0029: wrongType,
  CS0266: ([from = '', to = '']) =>
    from === 'double' && to === 'int'
      ? 'Eine Kommazahl passt nicht in ein `int`, dabei ginge etwas verloren. Nimm für das Ergebnis `double`.'
      : wrongType([from, to], '', ''),
  CS1503: (names) =>
    names.at(-1)?.includes('ReadOnlySpan')
      ? '`Parse` erwartet Text. Was schon eine Zahl ist, musst Du nicht umwandeln.'
      : wrongType(names.slice(-2), '', ''),
  CS0019: ([sign = '', left = '', right = '']) =>
    left === 'string' || right === 'string'
      ? `Mit Text kann C# nicht \`${sign}\` rechnen. Wandle ihn vorher mit \`int.Parse(…)\` in eine Zahl um.`
      : `\`${sign}\` funktioniert nicht zwischen \`${left}\` und \`${right}\`.`,
  CS0023: ([sign = '', type = '']) => `\`${sign}\` funktioniert nicht mit \`${type}\`.`,
  CS0128: ([name = '']) => `\`${name}\` gibt es schon. Schreib den Typ nur beim ersten Mal davor, danach reicht der Name.`,
  CS0136: ([name = '']) => `\`${name}\` gibt es außen schon. Nimm hier einen anderen Namen.`,
  CS0165: ([name = '']) => `\`${name}\` hat noch keinen Wert. Gib der Variable zuerst einen.`,
  CS0841: ([name = '']) => `Du benutzt \`${name}\`, bevor Du es anlegst. C# liest von oben nach unten.`,
  CS0818: () => 'Mit `var` braucht die Variable sofort einen Wert.',
  CS0815: () => 'Aus diesem Wert kann C# keinen Typ ableiten. Schreib den Typ statt `var` hin.',
  CS0131: () => 'Links vom `=` muss eine Variable stehen, rechts der neue Wert.',
  CS0201: () => 'Diese Zeile tut nichts. Willst Du etwas ausgeben, brauchst Du `Console.WriteLine(…)`. Rufst Du etwas auf, fehlen die Klammern `()`.',
  CS0428: ([name = '']) => `Hinter \`${name}\` fehlen die Klammern \`()\`. Erst damit wird es ausgeführt.`,
  CS8917: () => 'Hinter dem Namen fehlen die Klammern `()`. Erst damit wird die Methode ausgeführt.',
  CS1501: ([name = '']) => `\`${name}\` bekommt hier zu viele oder zu wenige Werte in den Klammern.`,
  CS7036: ([name = '']) => `In den Klammern fehlt ein Wert für \`${name}\`.`,
  CS0161: ([name = '']) => `\`${name}\` muss auf jedem Weg etwas mit \`return\` zurückgeben. Mindestens einer fehlt.`,
  CS0127: () => 'Diese Methode gibt nichts zurück (`void`), also darf hinter `return` nichts stehen.',
  CS0126: () => 'Hinter `return` fehlt der Wert, den die Methode zurückgeben soll.',
  CS0021: () => 'Eckige Klammern `[]` gehen nur bei Sammlungen und Text.',
  CS0120: ([name = '']) => `\`${name}\` gehört zu einem Objekt. Du brauchst zuerst eins, zum Beispiel mit \`new\`.`,
  CS0122: ([name = '']) => `\`${name}\` ist privat und von hier aus nicht erreichbar.`,
  CS0200: ([name = '']) => `\`${name}\` kannst Du nur lesen, nicht ändern.`,
  CS0535: ([type = '', member = '']) => `\`${type}\` hält seinen Vertrag nicht ein: \`${member}\` fehlt.`,
  CS1729: ([type = '']) => `\`${type}\` braucht in den Klammern andere Werte. Schau Dir den Konstruktor an.`,
  CS8803: () => 'Klassen müssen ganz unten stehen, unter Deinen Anweisungen.',
};

export function explainDiagnostic(diagnostic: Diagnostic, code: string): string {
  const names = [...diagnostic.message.matchAll(/'([^']*)'/g)].map((match) => match[1]!);
  const rest = (code.split('\n')[diagnostic.line - 1] ?? '').slice(diagnostic.column - 1).trim();
  return (
    compiler[diagnostic.id]?.(names, code, rest) ??
    'Zu dieser Meldung habe ich noch keine Erklärung. Schau Dir die Zeile und die Zeile darüber genau an.'
  );
}

const runtime: Record<string, string> = {
  FormatException: 'Der Text ließ sich nicht in eine Zahl umwandeln. `int.Parse` versteht nur Ziffern, zum Beispiel `"42"`.',
  ArgumentNullException: 'Hier kam gar kein Wert an. Vielleicht liest Du mehr Zeilen ein, als es Eingaben gibt.',
  NullReferenceException: 'Du benutzt etwas, das leer ist (`null`). Vielleicht liest Du mehr Zeilen ein, als es Eingaben gibt.',
  DivideByZeroException: 'Hier wird durch 0 geteilt. Das geht auch in C# nicht.',
  OverflowException: 'Die Zahl ist zu groß oder zu klein für ihren Typ.',
  IndexOutOfRangeException: 'Diesen Platz gibt es nicht. Das Zählen beginnt bei 0, der letzte Platz ist also Länge minus 1.',
  ArgumentOutOfRangeException: 'Diesen Platz gibt es nicht. Das Zählen beginnt bei 0.',
  KeyNotFoundException: 'Diesen Schlüssel gibt es im Dictionary nicht. Prüfe vorher mit `ContainsKey` oder `TryGetValue`.',
  InvalidOperationException: 'Das geht in diesem Zustand nicht, zum Beispiel bei einer leeren Liste.',
  InvalidCastException: 'Dieser Wert lässt sich nicht in den gewünschten Typ umwandeln.',
  TimeLimit: 'Dein Programm lief länger als fünf Sekunden, deshalb habe ich es angehalten. Wahrscheinlich endet eine Schleife nie.',
  StackLimit: 'Eine Methode ruft sich immer wieder selbst auf und findet kein Ende. Ich habe sie angehalten.',
  OutputLimit: 'Dein Programm hat mehr als 100.000 Zeichen ausgegeben, deshalb habe ich es angehalten. Wahrscheinlich endet eine Schleife nie.',
  timeout: 'Dein Programm hat nicht mehr reagiert. Ich habe C# neu gestartet, Dein Code ist noch da.',
  crash: 'Dein Programm hat C# zum Absturz gebracht, vielleicht durch zu viel Speicher. Ich habe C# neu gestartet, Dein Code ist noch da.',
};

export function explainFailure(result: Pick<RunResult, 'error' | 'errorMessage'> | { stopped: 'timeout' | 'crash' }): string {
  if ('stopped' in result) return runtime[result.stopped]!;
  if (result.error === 'GivenMissing')
    return `Ich finde die Variable \`${result.errorMessage}\` nicht. Leg sie mit genau diesem Namen an und gib ihr sofort einen Wert.`;
  if (result.error === 'HarnessCompile')
    return 'Der Test passt nicht zu Deinem Code. Namen und Typen müssen genau so heißen wie in der Aufgabe. Eine Methode darf außerdem keine Variablen benutzen, die außerhalb von ihr stehen.';
  return runtime[result.error ?? ''] ?? 'Dein Programm ist mit einem Fehler abgebrochen.';
}
