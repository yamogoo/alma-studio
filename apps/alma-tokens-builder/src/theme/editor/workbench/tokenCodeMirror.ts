import { autocompletion } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { search, searchKeymap } from '@codemirror/search';
import { EditorState, StateField, type Range } from '@codemirror/state';
import { Decoration, EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from '@codemirror/view';
import { declaration, parseTokenCode, type TokenCode, type Problem } from './tokenCode';

function highlight(state: EditorState, problems: Problem[]) {
  const marks: Range<Decoration>[] = [];
  for (const { line, message } of problems) {
    marks.push(Decoration.line({ class: 'problem', attributes: { title: message } }).range(state.doc.line(line).from));
  }
  for (let i = 1; i <= state.doc.lines; i++) {
    const { text, from, to } = state.doc.line(i);
    if (/^\s*\/\//.test(text)) {
      marks.push(Decoration.mark({ class: 'comment' }).range(from, to));
      continue;
    }
    const match = declaration.exec(text);
    if (!match?.indices) continue;
    const value = match[4];
    const style = value.startsWith('#') || value.startsWith('opacity/') ? 'string' : /^[+\d.-]/.test(value) ? 'number' : 'keyword';
    ['keyword', 'variable', 'type', style].forEach((name, index) => {
      const [a, b] = match.indices![index + 1];
      if (a < b) marks.push(Decoration.mark({ class: name }).range(from + a, from + b));
    });
  }
  return Decoration.set(marks, true);
}

function adjust(view: EditorView, source: TokenCode, step: number) {
  const { state } = view;
  const line = state.doc.lineAt(state.selection.main.head);
  const match = declaration.exec(line.text);
  if (!match?.indices) return true;
  const [, , path, type, value] = match;
  const field = source.fields.get(path);
  if (!field || type !== field.type) return true;
  const numeric = /^([+-]?(?:\d+\.?\d*|\.\d+))(px|ms|%)?$/.exec(value);
  let next: string | undefined;
  if (numeric) {
    const delta = type === 'scale' ? 0.01 : 1;
    next = String(Number((Number(numeric[1]) + step * delta).toFixed(6))) + (numeric[2] ?? '');
  } else if (field.options?.length) {
    next = field.options[field.options.indexOf(value) + step];
  }
  if (!next || typeof field.parse(next) === 'string') return true;
  const [start, end] = match.indices[4];
  const from = line.from + start;
  view.dispatch({ changes: { from, to: line.from + end, insert: next },
    selection: { anchor: from, head: from + next.length }, scrollIntoView: true, userEvent: 'input' });
  return true;
}

export function tokenEditorState(source: TokenCode, onChange: (text: string, result: ReturnType<typeof parseTokenCode>) => void,
  apply: () => void, anchor = 0) {
  function read(state: EditorState) {
    const text = state.doc.toString();
    const result = parseTokenCode(source, text);
    return { text, result, marks: highlight(state, result.problems) };
  }
  const code = StateField.define({
    create: read,
    update: (value, transaction) => transaction.docChanged ? read(transaction.state) : value,
    provide: field => EditorView.decorations.from(field, value => value.marks),
  });
  return EditorState.create({
    doc: source.text,
    selection: { anchor: Math.min(anchor, source.text.length) },
    extensions: [
      code, lineNumbers(), highlightActiveLine(), highlightActiveLineGutter(), history(), EditorView.lineWrapping,
      EditorView.contentAttributes.of({ 'aria-label': 'Token declarations', spellcheck: 'false', autocapitalize: 'off' }),
      EditorView.updateListener.of(update => {
        if (!update.docChanged) return;
        const { text, result } = update.state.field(code);
        onChange(text, result);
      }),
      search({ top: true }),
      autocompletion({ override: [context => {
        const line = context.state.doc.lineAt(context.pos);
        const match = declaration.exec(line.text);
        if (!match?.indices) return null;
        const [start, end] = match.indices[4];
        if (context.pos < line.from + start) return null;
        const options = source.fields.get(match[2])?.options;
        if (!options?.length) return null;
        return { from: line.from + start, to: line.from + end, filter: false,
          options: options.map(label => ({ label })) };
      }] }),
      keymap.of([
        { key: 'Mod-Enter', run: () => { apply(); return true; } },
        { key: 'Mod-s', run: () => { apply(); return true; } },
        { key: 'Alt-ArrowUp', run: view => adjust(view, source, 1) },
        { key: 'Alt-ArrowDown', run: view => adjust(view, source, -1) },
        ...searchKeymap, ...defaultKeymap.filter(binding => binding.key !== 'Escape'), ...historyKeymap,
      ]),
    ],
  });
}
