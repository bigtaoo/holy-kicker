// Fails if any module of the engine imports itself back through a chain of relative imports.
// A cycle makes the load order decide which module sees the other's exports as undefined, and
// it hides which part of the simulation depends on which; the engine keeps a one-way graph.
// client/src and server/src are only reported (pass --strict-all to fail on them too).
//
// Type-only imports (`import type`, `export type … from`, or a named list whose every name is
// `type`) are erased by the compiler, and a dynamic `import()` runs only after every module has
// loaded, so neither can cause a load-order bug: both are left out by default. --types counts
// type-only imports as well and --lazy dynamic ones, to see the full picture.
//
// Usage: node build/checkCycles.mjs [--types] [--lazy] [--verbose] [--strict-all]
import { existsSync, readdirSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const STRICT = ['engine'];
const REPORT = ['client/src', 'server/src'];
const args = process.argv.slice(2);
const withTypes = args.includes('--types');
const withLazy = args.includes('--lazy');
const verbose = args.includes('--verbose');
const strictAll = args.includes('--strict-all');

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    // Build output (client/dist, client/dist-ios, …), not a source named like distance.ts.
    if (name === 'node_modules' || name === 'dist' || name.startsWith('dist-')) continue;
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (/\.(ts|mts)$/.test(name) && !/\.d\.m?ts$/.test(name) && !/\.test\.ts$/.test(name)) yield p;
  }
}

/**
 * The relative module specifiers a file loads while the modules load; with `types` also those it
 * imports for types only, with `lazy` also those it loads later through `import()`.
 */
export function importsOf(text, fileName, { types = false, lazy = false } = {}) {
  const sf = ts.createSourceFile(fileName, text, ts.ScriptTarget.Latest, false);
  const out = [];
  const visit = (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const c = node.importClause;
      const typeOnly = !!c && (c.isTypeOnly || (!c.name && !!c.namedBindings
        && ts.isNamedImports(c.namedBindings) && c.namedBindings.elements.length > 0
        && c.namedBindings.elements.every((e) => e.isTypeOnly)));
      if (types || !typeOnly) out.push(node.moduleSpecifier.text);
    } else if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
      const typeOnly = node.isTypeOnly || (!!node.exportClause && ts.isNamedExports(node.exportClause)
        && node.exportClause.elements.length > 0 && node.exportClause.elements.every((e) => e.isTypeOnly));
      if (types || !typeOnly) out.push(node.moduleSpecifier.text);
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword
      && node.arguments.length && ts.isStringLiteral(node.arguments[0])) {
      if (lazy) out.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return out.filter((s) => s.startsWith('.'));
}

function resolveSpec(from, spec) {
  const base = resolve(dirname(from), spec);
  const stem = base.replace(/\.(m?js)$/, '');
  for (const c of [base, `${stem}.ts`, `${stem}.mts`, join(base, 'index.ts')]) {
    if (/\.(ts|mts)$/.test(c) && existsSync(c) && statSync(c).isFile()) return c;
  }
  return null;
}

/** Strongly connected components with more than one module, or a module importing itself. */
export function cycles(graph) {
  let index = 0;
  const idx = new Map(), low = new Map(), onStack = new Set(), stack = [], out = [];
  const strong = (v) => {
    idx.set(v, index); low.set(v, index); index++;
    stack.push(v); onStack.add(v);
    for (const w of graph.get(v) ?? []) {
      if (!idx.has(w)) { strong(w); low.set(v, Math.min(low.get(v), low.get(w))); }
      else if (onStack.has(w)) low.set(v, Math.min(low.get(v), idx.get(w)));
    }
    if (low.get(v) === idx.get(v)) {
      const comp = [];
      let w;
      do { w = stack.pop(); onStack.delete(w); comp.push(w); } while (w !== v);
      if (comp.length > 1 || (graph.get(v) ?? []).includes(v)) out.push(comp.sort());
    }
  };
  for (const v of [...graph.keys()].sort()) if (!idx.has(v)) strong(v);
  return out.sort((a, b) => b.length - a.length || (a[0] < b[0] ? -1 : 1));
}

function graphOf(dir) {
  const graph = new Map();
  for (const file of walk(join(ROOT, dir))) {
    const deps = importsOf(readFileSync(file, 'utf8'), file, { types: withTypes, lazy: withLazy })
      .map((s) => resolveSpec(file, s)).filter(Boolean);
    graph.set(file, [...new Set(deps)]);
  }
  return graph;
}

/** One concrete loop through a component, for the message: start at its first module. */
function sampleLoop(graph, comp) {
  const inComp = new Set(comp);
  const start = comp[0];
  const prev = new Map([[start, null]]);
  const queue = [start];
  while (queue.length) {
    const v = queue.shift();
    for (const w of graph.get(v) ?? []) {
      if (!inComp.has(w)) continue;
      if (w === start) {
        const path = [];
        for (let u = v; u !== null; u = prev.get(u)) path.unshift(u);
        return [...path, start];
      }
      if (!prev.has(w)) { prev.set(w, v); queue.push(w); }
    }
  }
  return [start, start];
}

// Node resolves links in its own module URL but not in argv[1]; compare the real paths, so a
// checkout reached through a junction or symlink still runs the check instead of passing silently.
const real = (p) => { try { return realpathSync.native(p); } catch { return resolve(p); } };
if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) {
  let failed = false;
  for (const dir of [...STRICT, ...REPORT]) {
    const strict = strictAll || STRICT.includes(dir);
    const graph = graphOf(dir);
    const found = cycles(graph);
    const rel = (f) => relative(join(ROOT, dir), f).replaceAll('\\', '/');
    if (!found.length) { console.log(`${dir}: no import cycles (${graph.size} modules)`); continue; }
    const modules = found.reduce((n, c) => n + c.length, 0);
    const say = strict ? console.error : console.log;
    say(`${dir}: ${found.length} import cycle(s) through ${modules} modules${strict ? '' : ' (reported only)'}`);
    for (const comp of found) {
      say(`  ${comp.length} modules: ${sampleLoop(graph, comp).map(rel).join(' -> ')}`);
      if (verbose) say(`    ${comp.map(rel).join(', ')}`);
    }
    if (strict) failed = true;
  }
  if (failed) {
    console.error('Break the cycle: move the shared types or tables into a leaf module, or pass the callback in.');
    process.exit(1);
  }
}
