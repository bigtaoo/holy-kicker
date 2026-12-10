import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

// No literal player-facing text in code (CLAUDE.md): a string handed straight to label() or fit(),
// or set as a Text's .text, is text no table translates. Words come from t(); what may stay literal
// is what reads the same in every language: digits, signs and placeholders ('', `+${n}`, `${done}/${n}`, '×').

const SRC = join(import.meta.dirname, '..');
/** Dev-only screens (the fps readout, the recorder) and the tables themselves. */
const SKIP = /^(dev|i18n|testkit)\/|\.test\.ts$|^game\/devReadout\.ts$/;
/** The calls whose first argument is drawn as it is. */
const DRAWN = new Set(['label', 'fit']);
/** A letter of any script. */
const WORD = /\p{L}/u;

function files(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    return e.isDirectory() ? files(path) : e.name.endsWith('.ts') ? [path] : [];
  });
}

/** The literal text of `node` (a string, or a template's fixed parts) when it holds a word. */
function wordy(node: ts.Node): string | null {
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) return WORD.test(node.text) ? node.text : null;
  if (ts.isTemplateExpression(node)) {
    const parts = [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join('…');
    return WORD.test(parts) ? parts : null;
  }
  return null;
}

/** Each literal with a word passed first to label() or fit(), or set as `.text`, in `path`, as "file:line text". */
function literalText(path: string, code: string): string[] {
  const source = ts.createSourceFile(path, code, ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  const report = (at: ts.Node, what: string) => {
    const literal = wordy(at);
    if (literal === null) return;
    const line = source.getLineAndCharacterOfPosition(at.getStart()).line + 1;
    found.push(`${path}:${line} ${what}${JSON.stringify(literal)}`);
  };
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && DRAWN.has(node.expression.text) && node.arguments[0]) {
      report(node.arguments[0], `${node.expression.text} `);
    }
    const setsText = ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken
      && ts.isPropertyAccessExpression(node.left) && node.left.name.text === 'text';
    if (setsText) report(node.right, '.text = ');
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

describe('literal text', () => {
  it('finds a word handed to label() or fit() or set as .text, and lets digits and signs pass', () => {
    const code = [
      "label('Play');",
      'fit(label(`Wave ${n}`), 100);',
      "label('');",
      'label(`+${n}`);',
      "label(t('lobby.play'));",
      "other('Words');",
      "title.text = 'Paused';",
      'count.text = `${n}/${max}`;',
    ].join('\n');
    expect(literalText('x.ts', code)).toEqual(['x.ts:1 label "Play"', 'x.ts:2 label "Wave …"', 'x.ts:7 .text = "Paused"']);
  });

  it('is never drawn in the game', () => {
    const scanned = files(SRC).map((f) => relative(SRC, f).replace(/\\/g, '/')).filter((f) => !SKIP.test(f));
    expect(scanned.length).toBeGreaterThan(100);
    expect(scanned.flatMap((f) => literalText(f, readFileSync(join(SRC, f), 'utf8')))).toEqual([]);
  });
});
