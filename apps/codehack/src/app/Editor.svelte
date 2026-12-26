<script lang="ts">
  import { closeBrackets, closeBracketsKeymap, insertBracket } from '@codemirror/autocomplete';
  import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
  import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, StreamLanguage, syntaxHighlighting } from '@codemirror/language';
  import { csharp } from '@codemirror/legacy-modes/mode/clike';
  import { lintGutter, setDiagnostics } from '@codemirror/lint';
  import { EditorState } from '@codemirror/state';
  import { drawSelection, EditorView, highlightActiveLine, keymap, lineNumbers } from '@codemirror/view';
  import { tags } from '@lezer/highlight';
  import { untrack } from 'svelte';
  import type { Attachment } from 'svelte/attachments';
  import { inUse } from '../rules/shop.ts';
  import { game } from './game.svelte.ts';

  export interface Mark { line: number; column: number; endLine: number; endColumn: number; text: string }

  let { code, label, describedBy, marks, onchange, onsubmit }: {
    code: string;
    label: string;
    describedBy: string;
    marks: Mark[];
    onchange: (code: string) => void;
    onsubmit: () => void;
  } = $props();

  let view: EditorView | undefined = $state.raw();

  const theme = EditorView.theme(
    {
      '&': { backgroundColor: 'var(--panel)', color: 'var(--panel-text)', fontSize: '1rem' },
      '&.cm-focused': { outline: '2px solid var(--accent)', outlineOffset: '1px' },
      '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '1.6', minHeight: '13rem' },
      '.cm-content': { padding: '12px 0', caretColor: 'var(--panel-accent)' },
      '.cm-cursor': { borderLeftColor: 'var(--panel-accent)', borderLeftWidth: '2px' },
      '.cm-gutters': { backgroundColor: 'var(--panel)', color: 'var(--panel-muted)', border: 'none' },
      '.cm-activeLine': { backgroundColor: 'color-mix(in srgb, var(--panel-text) 5%, transparent)' },
      '&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground, .cm-selectionBackground': {
        backgroundColor: 'color-mix(in srgb, var(--panel-accent) 28%, transparent)',
      },
      // The defaults are data: images, which the CSP forbids.
      '.cm-lintRange-error': { backgroundImage: 'none', textDecoration: 'underline wavy var(--danger)', textUnderlineOffset: '3px' },
      '.cm-lint-marker-error': { content: 'none', width: '8px', height: '8px', margin: '8px 3px', backgroundColor: 'var(--danger)' },
      '.cm-tooltip': { backgroundColor: 'var(--paper)', color: 'var(--ink)', border: '1px solid var(--panel-edge)', maxWidth: '40ch' },
      '.cm-matchingBracket, &.cm-focused .cm-matchingBracket': { backgroundColor: 'transparent', outline: '1px solid var(--panel-edge)' },
    },
    { dark: true },
  );

  const colors = HighlightStyle.define([
    { tag: [tags.keyword, tags.typeName, tags.standard(tags.typeName)], fontWeight: '700' },
    { tag: [tags.string, tags.character, tags.number, tags.bool], color: 'var(--panel-accent)' },
    { tag: tags.comment, color: 'var(--panel-muted)', fontStyle: 'italic' },
  ]);

  // Phones replace " with curly quotes and -- with a dash. C# understands neither.
  const plainSigns = EditorView.inputHandler.of((target, from, to, text) => {
    if (/^[„“”]$/.test(text)) {
      target.dispatch(insertBracket(target.state, '"') ?? target.state.replaceSelection('"'));
      return true;
    }
    if (text !== '—') return false;
    target.dispatch({ changes: { from, to, insert: '--' }, selection: { anchor: from + 2 }, userEvent: 'input.type' });
    return true;
  });

  const attach: Attachment<HTMLElement> = (parent) =>
    untrack(() => {
      const editor = new EditorView({
        parent,
        doc: code,
        extensions: [
          keymap.of([
            { key: 'Mod-Enter', run: () => (onsubmit(), true) },
            ...closeBracketsKeymap, ...defaultKeymap, ...historyKeymap, indentWithTab,
          ]),
          lineNumbers(), history(), drawSelection(), highlightActiveLine(), indentOnInput(), indentUnit.of('    '),
          bracketMatching(), plainSigns, closeBrackets(), StreamLanguage.define(csharp), syntaxHighlighting(colors), lintGutter(), theme,
          EditorView.lineWrapping,
          EditorState.phrases.of({ 'Control character': 'Steuerzeichen' }),
          EditorView.contentAttributes.of({ 'aria-label': label, 'aria-describedby': describedBy, spellcheck: 'false' }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onchange(update.state.doc.toString());
          }),
        ],
      });
      view = editor;
      return () => editor.destroy();
    });

  $effect(() => {
    const editor = view;
    if (!editor) return;
    const { doc } = editor.state;
    const position = (line: number, column: number): number => {
      const at = doc.line(Math.min(Math.max(line, 1), doc.lines));
      return Math.min(at.from + column - 1, at.to);
    };
    const diagnostics = marks.map((mark) => ({
      from: position(mark.line, mark.column),
      to: position(mark.endLine, mark.endColumn),
      severity: 'error' as const,
      message: mark.text.replaceAll('`', ''),
    }));
    editor.dispatch(setDiagnostics(editor.state, diagnostics.sort((a, b) => a.from - b.from)));
  });

  export function goToLine(line: number): void {
    if (!view) return;
    const target = view.state.doc.line(Math.min(line, view.state.doc.lines));
    view.dispatch({ selection: { anchor: target.to }, effects: EditorView.scrollIntoView(target.from, { y: 'center' }) });
    view.focus();
  }

  /** Can be undone like any other edit. */
  export function replaceAll(text: string): void {
    view?.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
  }

  const insert = (sign: string): void => {
    if (!view) return;
    view.dispatch(view.state.replaceSelection(sign), { userEvent: 'input.type' });
    view.focus();
  };
</script>

<div class="editor" data-skin={inUse(game.save, 'editor').id} data-cursor={inUse(game.save, 'cursor').id} {@attach attach}></div>
<div class="signs" role="group" aria-label="Zeichen einfügen">
  {#each ['"', ';', '(', ')', '{', '}', '$', '=', '+', '-', '*', '/'] as sign (sign)}
    <button type="button" onpointerdown={(event) => event.preventDefault()} onclick={() => insert(sign)}>{sign}</button>
  {/each}
</div>

<style>
  .editor { border: 1px solid var(--panel-edge); }
  .editor[data-cursor='block'] :global(.cm-cursor) { width: 0.6em; border-left: 0; background: color-mix(in srgb, var(--panel-accent) 55%, transparent); }
  .editor[data-cursor='line'] :global(.cm-cursor) { width: 0.6em; border-left: 0; border-bottom: 2px solid var(--panel-accent); }
  .signs { display: none; }
  @media (pointer: coarse) {
    .signs { display: grid; grid-template-columns: repeat(6, 1fr); border: 1px solid var(--line); border-top: 0; }
    .signs button {
      min-height: 44px; border: 0; background: var(--paper); color: var(--ink);
      font: 1.0625rem var(--font-mono); touch-action: manipulation;
    }
    .signs button:active { background: var(--panel); }
  }
</style>
