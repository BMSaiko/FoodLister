import * as ts from 'typescript';
import * as fs from 'fs';
import * as path from 'path';

export interface Failure {
  file: string;
  line: number;
  column: number;
  rule: string;
  text: string;
}

export interface Exception {
  text: string;
  reason: string;
  file?: string;
}

export type FileLoader = (rootRelPath: string) => string | null;

type Shape =
  | { kind: 'literal'; text: string; node: ts.Node }
  | { kind: 'array'; elements: Shape[] }
  | { kind: 'object'; props: Map<string, Shape> }
  | { kind: 'union'; shapes: Shape[] }
  | { kind: 'unknown' };

interface ImportSpec {
  moduleSpecifier: string;
  importedName: string;
}

interface ModuleInfo {
  filePath: string;
  sourceFile: ts.SourceFile;
  consts: Map<string, ts.Expression>;
  imports: Map<string, ImportSpec>;
}

interface Binding {
  name: string;
  shape: Shape;
}

interface Scope {
  filePath: string;
  module: ModuleInfo;
  bindings: Binding[];
  loader: FileLoader | null;
  cache: Map<string, ModuleInfo | null>;
  depth: number;
}

interface Options {
  loader?: FileLoader | null;
  consumed?: Set<string>;
  cache?: Map<string, ModuleInfo | null>;
}

const LETTER_RE = /\p{L}/u;

const SCOPE_DIRS = ['app', 'components', 'contexts', 'hooks', 'libs'];

const EXCLUDED_PREFIXES = [
  'app/admin/',
  'app/marketing/',
  'components/admin/',
  'components/skeletons/Admin',
  'components/marketing/',
  'app/auth/debug/',
  'app/api/',
];

const EXCLUDED_FILES = ['libs/languages.ts'];

const SKIP_FILE_RE = /\.(test|spec|stories|d)\.[jt]sx?$/;

const TEXT_ATTRIBUTES = new Set(['placeholder', 'aria-label', 'title', 'alt', 'text']);

const CONFIG_PROPS = new Set([
  'label',
  'title',
  'placeholder',
  'ariaLabel',
  'alt',
  'text',
  'heading',
  'subtitle',
  'caption',
  'tooltip',
]);

const TOAST_METHODS = new Set(['success', 'error', 'warning', 'warn', 'info', 'dark', 'promise']);

const MAP_METHODS = new Set(['map', 'forEach', 'filter', 'some', 'find', 'flatMap', 'every']);

const LOGICAL_OPS = new Set([
  ts.SyntaxKind.AmpersandAmpersandToken,
  ts.SyntaxKind.BarBarToken,
  ts.SyntaxKind.QuestionQuestionToken,
]);

function scriptKind(file: string): ts.ScriptKind {
  if (file.endsWith('.tsx')) return ts.ScriptKind.TSX;
  if (file.endsWith('.jsx')) return ts.ScriptKind.JSX;
  if (file.endsWith('.ts')) return ts.ScriptKind.TS;
  return ts.ScriptKind.JS;
}

function buildModule(filePath: string, content: string): ModuleInfo {
  const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true, scriptKind(filePath));
  const consts = new Map<string, ts.Expression>();
  const imports = new Map<string, ImportSpec>();
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      if (!consts.has(node.name.text)) consts.set(node.name.text, node.initializer);
    }
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier) && node.importClause?.namedBindings) {
      const bindings = node.importClause.namedBindings;
      if (ts.isNamedImports(bindings)) {
        for (const el of bindings.elements) {
          const local = el.propertyName ?? el.name;
          if (ts.isIdentifier(local) && el.propertyName) {
            imports.set(el.name.text, { moduleSpecifier: node.moduleSpecifier.text, importedName: local.text });
          } else if (ts.isIdentifier(el.name)) {
            imports.set(el.name.text, { moduleSpecifier: node.moduleSpecifier.text, importedName: el.name.text });
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return { filePath, sourceFile, consts, imports };
}

function resolveModulePath(specifier: string, fromFile: string): string | null {
  if (specifier.startsWith('@/')) return specifier.slice(2);
  if (!specifier.startsWith('.')) return null;
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), specifier));
  return base;
}

function loadModule(base: string, scope: Scope): ModuleInfo | null {
  if (scope.depth > 5) return null;
  const cached = scope.cache.get(base);
  if (cached !== undefined) return cached;
  if (!scope.loader) {
    scope.cache.set(base, null);
    return null;
  }
  const candidates = [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, `${base}.jsx`, `${base}/index.ts`, `${base}/index.tsx`];
  for (const candidate of candidates) {
    const content = scope.loader(candidate);
    if (content !== null) {
      const mod = buildModule(candidate, content);
      scope.cache.set(base, mod);
      return mod;
    }
  }
  scope.cache.set(base, null);
  return null;
}

function unwrap(expr: ts.Expression): ts.Expression {
  let current = expr;
  for (;;) {
    if (ts.isParenthesizedExpression(current)) {
      current = current.expression;
    } else if (ts.isAsExpression(current) || ts.isSatisfiesExpression(current)) {
      current = current.expression;
    } else if (ts.isNonNullExpression(current)) {
      current = current.expression;
    } else {
      return current;
    }
  }
}

function isObjectEntriesCall(expr: ts.Expression): boolean {
  return (
    ts.isCallExpression(expr) &&
    ts.isPropertyAccessExpression(expr.expression) &&
    expr.expression.name.text === 'entries' &&
    ts.isIdentifier(expr.expression.expression) &&
    expr.expression.expression.text === 'Object'
  );
}

function isObjectKeysCall(expr: ts.Expression): boolean {
  return (
    ts.isCallExpression(expr) &&
    ts.isPropertyAccessExpression(expr.expression) &&
    expr.expression.name.text === 'keys' &&
    ts.isIdentifier(expr.expression.expression) &&
    expr.expression.expression.text === 'Object'
  );
}

function mergeShapes(shapes: Shape[]): Shape {
  if (shapes.some((s) => s.kind === 'unknown')) return { kind: 'unknown' };
  if (shapes.length === 1) return shapes[0];
  return { kind: 'union', shapes };
}

function shapeOfInitializer(expr: ts.Expression, scope: Scope): Shape {
  const node = unwrap(expr);
  if (ts.isSpreadElement(node)) return shapeOfInitializer(node.expression, scope);
  return shapeOf(node, scope);
}

function shapeOf(expr: ts.Expression, scope: Scope): Shape {
  const node = unwrap(expr);
  if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
    return { kind: 'literal', text: node.text, node };
  }
  if (ts.isArrayLiteralExpression(node)) {
    const elements: Shape[] = [];
    for (const el of node.elements) {
      if (ts.isSpreadElement(el)) {
        const s = shapeOf(unwrap(el.expression), scope);
        if (s.kind === 'array') elements.push(...s.elements);
        else elements.push(s);
      } else {
        elements.push(shapeOfInitializer(el, scope));
      }
    }
    return { kind: 'array', elements };
  }
  if (ts.isObjectLiteralExpression(node)) {
    const props = new Map<string, Shape>();
    for (const prop of node.properties) {
      if (ts.isPropertyAssignment(prop) && ts.isIdentifier(prop.name)) {
        props.set(prop.name.text, shapeOfInitializer(prop.initializer, scope));
      }
    }
    return { kind: 'object', props };
  }
  if (ts.isConditionalExpression(node)) {
    return mergeShapes([shapeOf(node.whenTrue, scope), shapeOf(node.whenFalse, scope)]);
  }
  if (ts.isBinaryExpression(node) && LOGICAL_OPS.has(node.operatorToken.kind)) {
    return mergeShapes([shapeOf(node.left, scope), shapeOf(node.right, scope)]);
  }
  if (ts.isIdentifier(node)) {
    for (const binding of scope.bindings) {
      if (binding.name === node.text) return binding.shape;
    }
    const local = scope.module.consts.get(node.text);
    if (local) return shapeOfInitializer(local, scope);
    const imported = scope.module.imports.get(node.text);
    if (imported && scope.loader) {
      const base = resolveModulePath(imported.moduleSpecifier, scope.filePath);
      if (base) {
        const mod = loadModule(base, { ...scope, depth: scope.depth + 1 });
        if (mod) {
          const modScope: Scope = { ...scope, filePath: mod.filePath, module: mod, bindings: [], depth: scope.depth + 1 };
          const expr = mod.consts.get(imported.importedName);
          if (expr) return shapeOfInitializer(expr, modScope);
        }
      }
    }
    return { kind: 'unknown' };
  }
  if (ts.isPropertyAccessExpression(node) && ts.isIdentifier(node.name)) {
    const obj = shapeOf(node.expression, scope);
    return propShape(obj, node.name.text);
  }
  if (ts.isElementAccessExpression(node)) {
    const obj = shapeOf(node.expression, scope);
    if (obj.kind === 'object') return mergeShapes([...obj.props.values()]);
    if (obj.kind === 'array') return mergeShapes(obj.elements);
    if (obj.kind === 'union') return obj;
    return { kind: 'unknown' };
  }
  if (isObjectEntriesCall(node)) {
    const arg = (node as ts.CallExpression).arguments[0];
    if (!arg) return { kind: 'unknown' };
    const obj = shapeOf(unwrap(arg as ts.Expression), scope);
    if (obj.kind === 'object') {
      const elements = [...obj.props.entries()].map(([key, value]) => ({
        kind: 'array' as const,
        elements: [{ kind: 'literal' as const, text: key, node }, value],
      }));
      return { kind: 'array', elements };
    }
    if (obj.kind === 'array') return { kind: 'array', elements: obj.elements };
    return { kind: 'unknown' };
  }
  if (isObjectKeysCall(node)) {
    const arg = (node as ts.CallExpression).arguments[0];
    if (!arg) return { kind: 'unknown' };
    const obj = shapeOf(unwrap(arg as ts.Expression), scope);
    if (obj.kind === 'object') {
      return { kind: 'array', elements: [...obj.props.keys()].map((key) => ({ kind: 'literal' as const, text: key, node })) };
    }
    return { kind: 'unknown' };
  }
  return { kind: 'unknown' };
}

function propShape(shape: Shape, prop: string): Shape {
  if (shape.kind === 'object') return shape.props.get(prop) ?? { kind: 'unknown' };
  if (shape.kind === 'array') return mergeShapes(shape.elements.map((el) => propShape(el, prop)));
  if (shape.kind === 'union') return mergeShapes(shape.shapes.map((s) => propShape(s, prop)));
  return { kind: 'unknown' };
}

function bindingShapeForParam(param: ts.ParameterDeclaration, receiver: Shape): Binding[] {
  const bindings: Binding[] = [];
  if (receiver.kind !== 'array') return bindings;
  const elements = receiver.elements;
  if (ts.isIdentifier(param.name)) {
    bindings.push({ name: param.name.text, shape: mergeShapes(elements) });
  } else if (ts.isObjectBindingPattern(param.name)) {
    for (const el of param.name.elements) {
      if (!ts.isIdentifier(el.name)) continue;
      const name = el.name.text;
      const sourceProp = el.propertyName && ts.isIdentifier(el.propertyName) ? el.propertyName.text : name;
      const shape = mergeShapes(elements.map((s) => propShape(s, sourceProp)));
      if (shape.kind !== 'unknown') bindings.push({ name, shape });
    }
  } else if (ts.isArrayBindingPattern(param.name)) {
    param.name.elements.forEach((el, index) => {
      if (!ts.isIdentifier(el.name)) return;
      const name = el.name.text;
      const shapes = elements
        .map((s) => (s.kind === 'array' && s.elements[index] ? s.elements[index] : undefined))
        .filter((s): s is Shape => s !== undefined);
      if (shapes.length > 0) bindings.push({ name, shape: mergeShapes(shapes) });
    });
  }
  return bindings;
}

function bindingsFor(node: ts.Node, scope: Scope): Binding[] {
  const collected: Binding[] = [];
  let current = scope;
  let ancestor: ts.Node | undefined = node.parent;
  while (ancestor) {
    if ((ts.isArrowFunction(ancestor) || ts.isFunctionExpression(ancestor)) && ancestor.parameters.length > 0) {
      const call = ancestor.parent;
      if (
        ts.isCallExpression(call) &&
        ts.isPropertyAccessExpression(call.expression) &&
        MAP_METHODS.has(call.expression.name.text) &&
        call.arguments.length > 0 &&
        call.arguments[0] === ancestor
      ) {
        const receiver = shapeOf(call.expression.expression, current);
        const newBindings = bindingShapeForParam(ancestor.parameters[0], receiver);
        if (newBindings.length > 0) {
          collected.push(...newBindings);
          current = { ...current, bindings: [...newBindings, ...current.bindings] };
        }
      }
    }
    ancestor = ancestor.parent;
  }
  return collected;
}

function collectValues(shape: Shape): Array<{ text: string; node: ts.Node }> {
  if (shape.kind === 'literal') return [{ text: shape.text, node: shape.node }];
  if (shape.kind === 'array') return shape.elements.flatMap(collectValues);
  if (shape.kind === 'object') return [...shape.props.values()].flatMap(collectValues);
  if (shape.kind === 'union') return shape.shapes.flatMap(collectValues);
  return [];
}

function nodeFileName(node: ts.Node): string {
  return node.getSourceFile().fileName;
}

function isTCall(node: ts.Node): boolean {
  return (
    ts.isCallExpression(node) &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === 't'
  );
}

function insideTCallArguments(node: ts.Node): boolean {
  let current = node.parent;
  while (current && !ts.isSourceFile(current)) {
    if (isTCall(current)) {
      for (const arg of current.arguments) {
        if (node.pos >= arg.pos && node.end <= arg.end) return true;
      }
    }
    current = current.parent;
  }
  return false;
}

function literalText(node: ts.Node): string | null {
  if (ts.isStringLiteral(node)) return node.text;
  if (ts.isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (ts.isTemplateExpression(node)) {
    const parts = node.templateSpans.map((s) => s.literal.text);
    return [node.head.text, ...parts].join(' ');
  }
  return null;
}

function hasLetters(text: string): boolean {
  return LETTER_RE.test(text);
}

function isMetadataContext(node: ts.Node): boolean {
  let current = node.parent;
  while (current && !ts.isSourceFile(current)) {
    if (ts.isVariableDeclaration(current) && ts.isIdentifier(current.name) && current.name.text === 'metadata') return true;
    if (ts.isPropertyAssignment(current) && ts.isIdentifier(current.name) && current.name.text === 'metadata') return true;
    if (ts.isFunctionDeclaration(current) && ts.isIdentifier(current.name) && current.name.text === 'generateMetadata') return true;
    current = current.parent;
  }
  return false;
}

function isToastCall(node: ts.CallExpression): boolean {
  const callee = node.expression;
  if (ts.isIdentifier(callee)) {
    return callee.text === 'toast' || callee.text === 'alert' || callee.text === 'confirm';
  }
  if (ts.isPropertyAccessExpression(callee) && ts.isIdentifier(callee.name)) {
    if (!TOAST_METHODS.has(callee.name.text)) return false;
    return ts.isIdentifier(callee.expression) && callee.expression.text === 'toast';
  }
  return false;
}

function isJsxChildExpression(node: ts.Node): boolean {
  if (!ts.isJsxExpression(node)) return false;
  const parent = node.parent;
  return !!parent && (ts.isJsxElement(parent) || ts.isJsxFragment(parent));
}

function makeScope(filePath: string, content: string, opts: Options): Scope {
  return {
    filePath,
    module: buildModule(filePath, content),
    bindings: [],
    loader: opts.loader ?? null,
    cache: opts.cache ?? new Map(),
    depth: 0,
  };
}

export function collectTResolutions(
  filePath: string,
  content: string,
  en: Record<string, string>,
  opts: Options = {}
): { failures: Failure[]; consumed: string[] } {
  const scope = makeScope(filePath, content, opts);
  const sourceFile = scope.module.sourceFile;
  const failures: Failure[] = [];
  const consumed: string[] = [];

  const push = (node: ts.Node, rule: string, text: string): void => {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
    failures.push({ file: filePath, line: line + 1, column: character + 1, rule, text });
  };

  const visit = (node: ts.Node): void => {
    if (isTCall(node)) {
      const call = node as ts.CallExpression;
      if (call.arguments.length > 0) {
        const first = call.arguments[0];
        if (!ts.isStringLiteral(first) && !ts.isNoSubstitutionTemplateLiteral(first)) {
          const bindings = bindingsFor(call, scope);
          const callScope: Scope = { ...scope, bindings };
          const shape = shapeOf(first, callScope);
          const values = collectValues(shape);
          if (shape.kind === 'unknown' || values.length === 0) {
            push(first, 'dynamic-t', literalText(first) ?? '<expression>');
          } else {
            for (const value of values) {
              if (!Object.prototype.hasOwnProperty.call(en, value.text)) {
                push(call, 'missing-en', value.text);
              }
              consumed.push(`${nodeFileName(value.node)}:${value.node.pos}`);
            }
          }
        }
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return { failures, consumed };
}

export function checkStatic(
  filePath: string,
  content: string,
  en: Record<string, string>,
  exceptions: Exception[] = [],
  opts: Options = {}
): Failure[] {
  const scope = makeScope(filePath, content, opts);
  const sourceFile = scope.module.sourceFile;
  const failures: Failure[] = [];
  const consumed = opts.consumed ?? new Set<string>();

  const allowed = (text: string): boolean =>
    exceptions.some((e) => e.text === text.trim() && (!e.file || e.file === filePath || filePath.startsWith(e.file)));

  const push = (node: ts.Node, rule: string, text: string): void => {
    const trimmed = text.trim();
    if (!trimmed || !hasLetters(trimmed)) return;
    if (allowed(trimmed)) return;
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
    failures.push({ file: filePath, line: line + 1, column: character + 1, rule, text: trimmed });
  };

  const visit = (node: ts.Node): void => {
    if (ts.isJsxText(node)) {
      const parent = node.parent;
      if (parent && (ts.isJsxElement(parent) || ts.isJsxFragment(parent))) {
        push(node, 'jsx-text', node.text);
      }
    }

    if (ts.isJsxAttribute(node) && ts.isIdentifier(node.name) && TEXT_ATTRIBUTES.has(node.name.text)) {
      if (node.initializer && ts.isStringLiteral(node.initializer)) {
        push(node.initializer, 'attribute', node.initializer.text);
      } else if (node.initializer && ts.isJsxExpression(node.initializer) && node.initializer.expression) {
        const expr = node.initializer.expression;
        const direct = literalText(expr);
        if (direct !== null) {
          push(expr, 'attribute', direct);
        } else if (ts.isBinaryExpression(expr) && LOGICAL_OPS.has(expr.operatorToken.kind)) {
          const text = literalText(expr.right);
          if (text !== null) push(expr.right, 'attribute', text);
        } else if (ts.isConditionalExpression(expr)) {
          for (const branch of [expr.whenTrue, expr.whenFalse]) {
            const text = literalText(branch);
            if (text !== null) push(branch, 'attribute', text);
          }
        }
      }
    }

    if (ts.isCallExpression(node) && isToastCall(node) && node.arguments.length > 0) {
      const first = node.arguments[0];
      const text = literalText(first);
      if (text !== null && !insideTCallArguments(first)) push(first, 'toast', text);
    }

    if (ts.isObjectLiteralExpression(node) && !isMetadataContext(node)) {
      for (const prop of node.properties) {
        if (
          ts.isPropertyAssignment(prop) &&
          ts.isIdentifier(prop.name) &&
          CONFIG_PROPS.has(prop.name.text) &&
          !insideTCallArguments(prop)
        ) {
          const text = literalText(prop.initializer);
          if (text !== null && !consumed.has(`${filePath}:${prop.initializer.pos}`)) {
            push(prop.initializer, 'config-object', text);
          }
        }
      }
    }

    if (isJsxChildExpression(node)) {
      const expr = (node as ts.JsxExpression).expression;
      if (!expr) return;
      if (ts.isConditionalExpression(expr)) {
        for (const branch of [expr.whenTrue, expr.whenFalse]) {
          const text = literalText(branch);
          if (text !== null && !insideTCallArguments(branch)) push(branch, 'conditional', text);
        }
      } else if (ts.isBinaryExpression(expr) && LOGICAL_OPS.has(expr.operatorToken.kind)) {
        const text = literalText(expr.right);
        if (text !== null && !insideTCallArguments(expr.right)) push(expr.right, 'conditional', text);
      } else {
        const text = literalText(expr);
        if (text !== null && !insideTCallArguments(expr)) push(expr, 'jsx-text', text);
      }
    }

    if (isTCall(node)) {
      const call = node as ts.CallExpression;
      if (call.arguments.length > 0) {
        const first = call.arguments[0];
        if (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first)) {
          const key = first.text;
          if (!Object.prototype.hasOwnProperty.call(en, key)) {
            push(first, 'missing-en', key);
          }
        }
      }
    }

    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return failures;
}

export function checkSource(
  filePath: string,
  content: string,
  en: Record<string, string>,
  exceptions: Exception[] = [],
  opts: Options = {}
): Failure[] {
  const consumed = opts.consumed ?? new Set<string>();
  const resolutions = collectTResolutions(filePath, content, en, { ...opts, consumed });
  for (const c of resolutions.consumed) consumed.add(c);
  return [...resolutions.failures, ...checkStatic(filePath, content, en, exceptions, { ...opts, consumed })];
}

export function inScope(relPath: string): boolean {
  if (EXCLUDED_FILES.includes(relPath)) return false;
  if (EXCLUDED_PREFIXES.some((p) => relPath.startsWith(p))) return false;
  if (SKIP_FILE_RE.test(relPath)) return false;
  return SCOPE_DIRS.some((dir) => relPath.startsWith(dir + '/'));
}

export function collectFiles(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      const rel = path.relative(root, abs).split(path.sep).join('/');
      if (entry.isDirectory()) {
        if (entry.name === 'node_modules' || entry.name === '.next') continue;
        walk(abs);
      } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name) && inScope(rel)) {
        out.push(rel);
      }
    }
  };
  for (const dir of SCOPE_DIRS) {
    const abs = path.join(root, dir);
    if (fs.existsSync(abs)) walk(abs);
  }
  return out.sort();
}

export function scanRepo(
  root: string,
  en: Record<string, string>,
  exceptions: Exception[] = [],
  loader: FileLoader | null = null
): Failure[] {
  const resolvedLoader: FileLoader | null =
    loader ??
    ((rel: string) => {
      const abs = path.join(root, rel);
      return fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : null;
    });
  const cache = new Map<string, ModuleInfo | null>();
  const consumed = new Set<string>();
  const failures: Failure[] = [];
  const files = collectFiles(root);
  const contents = new Map<string, string>();
  for (const rel of files) {
    const abs = path.join(root, rel);
    contents.set(rel, fs.readFileSync(abs, 'utf8'));
  }
  for (const rel of files) {
    const res = collectTResolutions(rel, contents.get(rel)!, en, { loader: resolvedLoader, cache, consumed });
    failures.push(...res.failures);
    for (const c of res.consumed) consumed.add(c);
  }
  for (const rel of files) {
    failures.push(...checkStatic(rel, contents.get(rel)!, en, exceptions, { loader: resolvedLoader, cache, consumed }));
  }
  return failures.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line || a.column - b.column);
}

function main(): void {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const root = path.resolve(args.find((a) => !a.startsWith('--')) ?? process.cwd());
  const { EN } = require('../../libs/languages') as { EN: Record<string, string> };
  const { EXCEPTIONS } = require('./exceptions') as { EXCEPTIONS: Exception[] };
  const failures = scanRepo(root, EN, EXCEPTIONS);

  if (json) {
    process.stdout.write(JSON.stringify({ total: failures.length, failures }, null, 2) + '\n');
  } else {
    const byFile = new Map<string, number>();
    const byRule = new Map<string, number>();
    for (const f of failures) {
      byFile.set(f.file, (byFile.get(f.file) ?? 0) + 1);
      byRule.set(f.rule, (byRule.get(f.rule) ?? 0) + 1);
    }
    const sorted = [...byFile.entries()].sort((a, b) => b[1] - a[1]);
    for (const [file, count] of sorted) {
      process.stdout.write(`${String(count).padStart(4)}  ${file}\n`);
    }
    process.stdout.write(`\ntotal: ${failures.length} failures in ${sorted.length} files\n`);
    for (const [rule, count] of [...byRule.entries()].sort((a, b) => b[1] - a[1])) {
      process.stdout.write(`  ${rule}: ${count}\n`);
    }
  }
  process.exitCode = failures.length > 0 ? 1 : 0;
}

if (require.main === module) {
  main();
}
