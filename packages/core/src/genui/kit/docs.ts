/**
 * The kit's docs, generated from its TypeScript types: each exported component, its props (name,
 * type, required, JSDoc description, `@default`) and the element whose native attributes it also
 * takes — so the model writes the props the components really have.
 *
 * Two TypeScript backends are supported: the classic JavaScript compiler API (TypeScript 5/6) and
 * TypeScript 7's `typescript/sync` API (`typescript/unstable/sync` in 7.0; its main entry ships no compiler API). `typescript`
 * is an optional peer dependency; callers may pass the module they loaded themselves.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { SandboxKitComponentDoc, SandboxKitPropDoc } from '../sandbox-kit.js';
import {
  resolveSandboxKitFiles,
  type SandboxKitFiles,
  type SandboxKitSourceOptions,
} from './files.js';

export interface GenerateSandboxKitDocsOptions extends SandboxKitSourceOptions {
  /** The project root. Default `process.cwd()`. */
  root?: string;
  /** The tsconfig the kit compiles under. Default: the nearest to the kit's first file. */
  tsconfig?: string;
  /** Already resolved files (skips `components`). */
  files?: SandboxKitFiles;
  /** Most components documented (a whole package can export hundreds). Default 120. */
  maxComponents?: number;
  /**
   * The TypeScript module to read the types with. Default: the project's own `typescript` — its
   * JavaScript compiler API when it has one (5.x/6.x), otherwise TypeScript 7's sync API.
   */
  typescript?: unknown;
}

/** React's own DOM props a component inherits — listed only when they say something. */
const KEPT_DOM_PROPS = new Set([
  'children',
  'className',
  'disabled',
  'value',
  'defaultValue',
  'onChange',
  'onClick',
  'placeholder',
  'type',
  'checked',
  'defaultChecked',
  'min',
  'max',
  'step',
  'href',
]);

const ELEMENT_OF_INTERFACE: Record<string, string> = {
  ButtonHTMLAttributes: 'button',
  InputHTMLAttributes: 'input',
  AnchorHTMLAttributes: 'a',
  TextareaHTMLAttributes: 'textarea',
  SelectHTMLAttributes: 'select',
  LabelHTMLAttributes: 'label',
  ImgHTMLAttributes: 'img',
  FormHTMLAttributes: 'form',
  TableHTMLAttributes: 'table',
  TdHTMLAttributes: 'td',
  ThHTMLAttributes: 'th',
  OptionHTMLAttributes: 'option',
};

const ELEMENT_OF_CLASS: Record<string, string> = {
  Div: 'div',
  Span: 'span',
  Button: 'button',
  Input: 'input',
  Anchor: 'a',
  Paragraph: 'p',
  Heading: 'h3',
  TextArea: 'textarea',
  Select: 'select',
  Label: 'label',
  Image: 'img',
  Form: 'form',
  Table: 'table',
  TableRow: 'tr',
  TableCell: 'td',
  TableSection: 'tbody',
  UList: 'ul',
  OList: 'ol',
  LI: 'li',
};

// The classic compiler API is structurally untyped here: the package builds against TypeScript 7,
// whose `typescript` entry exposes only its version. Every member below is read from the module the
// caller (or the project) provides at runtime.
type LegacyTs = any;

/** TypeScript 7's sync API plus the AST helpers its checker symbols resolve to. */
interface Ts7Modules {
  sync: any;
  ast: any;
}

type LoadedTypescript = { kind: 'legacy'; ts: LegacyTs } | { kind: 'ts7'; modules: Ts7Modules };

const unwrap = (mod: any): any => mod?.default ?? mod;

function hasCompilerApi(mod: any): boolean {
  return typeof mod?.createProgram === 'function';
}

function hasTs7Api(mod: any): boolean {
  return typeof mod?.API === 'function' && mod.SymbolFlags !== undefined;
}

async function loadTs7(root: string): Promise<Ts7Modules | undefined> {
  const requireFromRoot = createRequire(resolve(root, 'package.json'));
  // TypeScript 7.1 moved the API out of `unstable/`.
  for (const base of ['typescript', 'typescript/unstable']) {
    try {
      const syncPath = requireFromRoot.resolve(`${base}/sync`);
      const astPath = requireFromRoot.resolve(`${base}/ast`);
      const [syncMod, astMod] = await Promise.all([
        import(pathToFileURL(syncPath).href),
        import(pathToFileURL(astPath).href),
      ]);
      const sync = unwrap(syncMod);
      const ast = unwrap(astMod);
      if (hasTs7Api(sync) && ast.SyntaxKind !== undefined) return { sync, ast };
    } catch {
      // Not this version's path; TypeScript 5/6 has neither.
    }
  }
  return undefined;
}

async function loadTypescript(root: string, given: unknown): Promise<LoadedTypescript> {
  if (given !== undefined) {
    const mod = unwrap(given);
    if (hasCompilerApi(mod)) return { kind: 'legacy', ts: mod };
    const ts7 = await loadTs7(root);
    if (ts7 !== undefined) return { kind: 'ts7', modules: ts7 };
    throw new TypeError(
      'genui: `typescript` must be the TypeScript module (with createProgram) or one exposing the TypeScript 7 sync API',
    );
  }
  let found: any;
  try {
    const requireFromRoot = createRequire(resolve(root, 'package.json'));
    found = unwrap(await import(requireFromRoot.resolve('typescript')));
  } catch {
    found = undefined;
  }
  if (hasCompilerApi(found)) return { kind: 'legacy', ts: found };
  const ts7 = await loadTs7(root);
  if (ts7 !== undefined) return { kind: 'ts7', modules: ts7 };
  throw new Error(
    found === undefined
      ? 'genui: generating the sandbox kit docs needs `typescript` (npm i -D typescript)'
      : "genui: the project's `typescript` has neither the JavaScript compiler API (TypeScript 5/6) nor TypeScript 7's sync API",
  );
}

function findTsconfig(
  start: string,
  configured: string | undefined,
  root: string,
): string | undefined {
  if (configured !== undefined) {
    const path = resolve(root, configured);
    return existsSync(path) ? path : undefined;
  }
  let dir = resolve(start);
  for (;;) {
    const candidate = join(dir, 'tsconfig.json');
    if (existsSync(candidate)) return candidate;
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

function compilerOptionsForLegacy(
  ts: LegacyTs,
  files: SandboxKitFiles,
  tsconfig: string | undefined,
  root: string,
): any {
  const defaults: any = {
    jsx: ts.JsxEmit.ReactJSX,
    allowJs: true,
    strict: true,
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    skipLibCheck: true,
    noEmit: true,
    esModuleInterop: true,
  };
  const start = dirname(files.files[0] ?? resolve(root, 'index.ts'));
  const path =
    tsconfig !== undefined
      ? resolve(root, tsconfig)
      : ts.findConfigFile(start, ts.sys.fileExists, 'tsconfig.json');
  if (path === undefined || !existsSync(path)) return defaults;
  const read = ts.readConfigFile(path, ts.sys.readFile);
  if (read.error !== undefined) return defaults;
  const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, dirname(path));
  return {
    ...parsed.options,
    noEmit: true,
    allowJs: true,
    skipLibCheck: true,
    jsx: parsed.options.jsx ?? ts.JsxEmit.ReactJSX,
  };
}

const fromReactTypes = (fileName: string) =>
  /[\\/]node_modules[\\/](?:\.pnpm[\\/][^\\/]+[\\/]node_modules[\\/])?(?:@types[\\/]react|react)[\\/]/.test(
    fileName,
  );

// Classic TypeScript `TypeFormatFlags`: NoTruncation | UseAliasDefinedOutsideCurrentScope |
// WriteArrowStyleSignature. Numeric so both backends print identical types.
const FORMAT_FLAGS = 1 | 16384 | 262144;

async function generateWithLegacy(
  ts: LegacyTs,
  roots: string[],
  options: GenerateSandboxKitDocsOptions,
  files: SandboxKitFiles,
  root: string,
): Promise<SandboxKitComponentDoc[]> {
  const program = ts.createProgram(
    roots,
    compilerOptionsForLegacy(ts, files, options.tsconfig, root),
  );
  const checker = program.getTypeChecker();
  const format = FORMAT_FLAGS;
  return collectDocs({
    maxComponents: options.maxComponents ?? 120,
    roots,
    optionalFlag: ts.SymbolFlags.Optional,
    isInterface: (node: any) => ts.isInterfaceDeclaration(node),
    getSourceFile: (file: string) => program.getSourceFile(file),
    moduleSymbolOf: (source: any) => checker.getSymbolAtLocation(source),
    exportsOf: (symbol: any) => checker.getExportsOfModule(symbol),
    isAlias: (symbol: any) => (symbol.flags & ts.SymbolFlags.Alias) !== 0,
    aliased: (symbol: any) => checker.getAliasedSymbol(symbol),
    declarationOf: (symbol: any) => symbol.valueDeclaration ?? symbol.declarations?.[0],
    declarationsOf: (symbol: any) => symbol.declarations ?? [],
    typeOf: (symbol: any, node: any) => checker.getTypeOfSymbolAtLocation(symbol, node),
    callSignatureOf: (type: any) => type.getCallSignatures()[0],
    returnTypeOf: (signature: any) => signature.getReturnType(),
    parametersOf: (signature: any) => signature.getParameters(),
    propertiesOf: (type: any) => checker.getPropertiesOfType(checker.getApparentType(type)),
    typeToString: (type: any) => checker.typeToString(type, undefined, format),
    nonNullable: (type: any) => checker.getNonNullableType(type),
    descriptionOf: (symbol: any) =>
      ts.displayPartsToString(symbol.getDocumentationComment(checker)),
    jsDocTagsOf: (symbol: any) => symbol.getJsDocTags(checker),
    tagText: (tag: any) => (tag?.text === undefined ? '' : ts.displayPartsToString(tag.text)),
    nameOf: (symbol: any) => symbol.getName(),
    fileNameOf: (node: any) => node.getSourceFile().fileName,
    parentOf: (node: any) => node.parent,
    nodeNameText: (node: any) => node.name?.text,
  });
}

async function generateWithTs7(
  modules: Ts7Modules,
  roots: string[],
  options: GenerateSandboxKitDocsOptions,
  files: SandboxKitFiles,
  root: string,
): Promise<SandboxKitComponentDoc[]> {
  const { sync, ast } = modules;
  const cacheDir = join(root, 'node_modules', '.cache', 'genui-sandbox-kit');
  mkdirSync(cacheDir, { recursive: true });
  const tempDir = mkdtempSync(join(cacheDir, 'tsconfig-'));
  const configPath = join(tempDir, 'tsconfig.json');
  const start = dirname(files.files[0] ?? resolve(root, 'index.ts'));
  const baseConfig = findTsconfig(start, options.tsconfig, root);
  const toRelative = (file: string) => {
    const rel = relative(tempDir, resolve(file)).split(sep).join('/');
    return rel.startsWith('.') ? rel : `./${rel}`;
  };
  const config = {
    ...(baseConfig !== undefined ? { extends: baseConfig } : {}),
    compilerOptions: {
      ...(baseConfig === undefined
        ? {
            target: 'ES2022',
            module: 'ESNext',
            moduleResolution: 'Bundler',
            strict: true,
            esModuleInterop: true,
          }
        : {}),
      jsx: 'react-jsx',
      allowJs: true,
      skipLibCheck: true,
      noEmit: true,
    },
    files: roots.map(toRelative),
    include: [],
  };
  writeFileSync(configPath, JSON.stringify(config, null, 2));
  const api = new sync.API({ cwd: root });
  try {
    const changes = { openProjects: [configPath] };
    // TypeScript 7.1 splits opening (`createSnapshot`) from updating an existing snapshot.
    const snapshot =
      typeof api.createSnapshot === 'function'
        ? api.createSnapshot(changes)
        : api.updateSnapshot(changes);
    const project =
      snapshot.getProject(configPath) ??
      snapshot
        .getProjects()
        .find(
          (candidate: any) =>
            candidate.configFileName === configPath || candidate.rootFiles?.length > 0,
        );
    if (project === undefined) return [];
    const checker = project.checker;
    const program = project.program;
    const format = FORMAT_FLAGS;
    const resolveHandle = (handle: any) => handle?.resolve?.(project);
    const declarationNodes = (symbol: any): any[] =>
      (symbol.declarations ?? [])
        .map((handle: any) => resolveHandle(handle))
        .filter((node: any) => node !== undefined);
    return collectDocs({
      maxComponents: options.maxComponents ?? 120,
      roots: roots.map((file) => resolve(file)),
      optionalFlag: sync.SymbolFlags.Optional,
      isInterface: (node: any) => ast.isInterfaceDeclaration(node),
      getSourceFile: (file: string) => program.getSourceFile(file),
      moduleSymbolOf: (source: any) => checker.getSymbolAtLocation(source),
      exportsOf: (symbol: any) => checker.getExportsOfModule(symbol),
      isAlias: (symbol: any) => (symbol.flags & sync.SymbolFlags.Alias) !== 0,
      aliased: (symbol: any) => {
        const target = checker.getAliasedSymbol(symbol);
        return checker.isUnknownSymbol?.(target) === true ? undefined : target;
      },
      declarationOf: (symbol: any) =>
        resolveHandle(symbol.valueDeclaration) ?? declarationNodes(symbol)[0],
      declarationsOf: declarationNodes,
      typeOf: (symbol: any, node: any) => checker.getTypeOfSymbolAtLocation(symbol, node),
      callSignatureOf: (type: any) => checker.getSignaturesOfType(type, sync.SignatureKind.Call)[0],
      returnTypeOf: (signature: any) => checker.getReturnTypeOfSignature(signature),
      parametersOf: (signature: any) => signature.getParameters(),
      propertiesOf: (type: any) =>
        checker.getPropertiesOfType(checker.getApparentType(type) ?? type),
      typeToString: (type: any) => checker.typeToString(type, undefined, format),
      nonNullable: (type: any) => checker.getNonNullableType(type),
      descriptionOf: (symbol: any) => symbol.getDocumentationComment(checker),
      jsDocTagsOf: (symbol: any) => symbol.getJsDocTags(checker),
      tagText: (tag: any) => (typeof tag?.text === 'string' ? tag.text : ''),
      nameOf: (symbol: any) => symbol.name,
      fileNameOf: (node: any) => node.getSourceFile().fileName,
      parentOf: (node: any) => node.parent,
      nodeNameText: (node: any) => node.name?.text,
    });
  } finally {
    api.close();
    rmSync(tempDir, { recursive: true, force: true });
  }
}

interface CollectContext {
  maxComponents: number;
  roots: string[];
  optionalFlag: number;
  isInterface: (node: any) => boolean;
  getSourceFile: (file: string) => any;
  moduleSymbolOf: (source: any) => any;
  exportsOf: (symbol: any) => readonly any[];
  isAlias: (symbol: any) => boolean;
  aliased: (symbol: any) => any;
  declarationOf: (symbol: any) => any;
  declarationsOf: (symbol: any) => readonly any[];
  typeOf: (symbol: any, node: any) => any;
  callSignatureOf: (type: any) => any;
  returnTypeOf: (signature: any) => any;
  parametersOf: (signature: any) => readonly any[];
  propertiesOf: (type: any) => readonly any[];
  typeToString: (type: any) => string;
  nonNullable: (type: any) => any;
  descriptionOf: (symbol: any) => string;
  jsDocTagsOf: (symbol: any) => readonly any[];
  tagText: (tag: any) => string;
  nameOf: (symbol: any) => string;
  fileNameOf: (node: any) => string;
  parentOf: (node: any) => any;
  nodeNameText: (node: any) => string | undefined;
}

async function collectDocs(ctx: CollectContext): Promise<SandboxKitComponentDoc[]> {
  const docs: SandboxKitComponentDoc[] = [];
  const seen = new Set<string>();
  for (const file of ctx.roots) {
    if (docs.length >= ctx.maxComponents) break;
    const source = ctx.getSourceFile(file);
    if (source === undefined) continue;
    const moduleSymbol = ctx.moduleSymbolOf(source);
    if (moduleSymbol === undefined) continue;
    for (const exported of ctx.exportsOf(moduleSymbol)) {
      if (docs.length >= ctx.maxComponents) break;
      const name = ctx.nameOf(exported);
      if (!/^[A-Z][A-Za-z0-9]*$/.test(name) || seen.has(name)) continue;
      const symbol = ctx.isAlias(exported) ? ctx.aliased(exported) : exported;
      if (symbol === undefined) continue;
      const declaration = ctx.declarationOf(symbol);
      if (declaration === undefined) continue;
      const type = ctx.typeOf(symbol, declaration);
      const signature = ctx.callSignatureOf(type);
      if (signature === undefined) continue;
      const returnType = ctx.returnTypeOf(signature);
      if (returnType === undefined) continue;
      const returns = ctx.typeToString(returnType);
      if (!/Element|ReactNode|ReactElement|JSX|null/.test(returns)) continue;
      const param = ctx.parametersOf(signature)[0];
      const propsType = param === undefined ? undefined : ctx.typeOf(param, declaration);
      const props: SandboxKitPropDoc[] = [];
      const inheritedFrom = new Map<string, number>();
      let elementHint: string | undefined;
      const properties = propsType === undefined ? [] : ctx.propertiesOf(propsType);
      for (const prop of properties) {
        const propName = ctx.nameOf(prop);
        if (propName === 'ref' || propName === 'key' || propName === 'asChild') continue;
        const declarations = ctx.declarationsOf(prop);
        const propDeclaration = ctx.declarationOf(prop) ?? declarations[0] ?? declaration;
        const inherited =
          declarations.length > 0 &&
          declarations.every((each) => fromReactTypes(ctx.fileNameOf(each)));
        if (inherited) {
          for (const each of declarations) {
            const parent = ctx.parentOf(each);
            if (parent !== undefined && ctx.isInterface(parent)) {
              const iface = ctx.nodeNameText(parent) ?? '';
              inheritedFrom.set(iface, (inheritedFrom.get(iface) ?? 0) + 1);
            }
          }
          if (elementHint === undefined && (propName === 'onClick' || propName === 'onChange')) {
            const text = ctx.typeToString(ctx.typeOf(prop, propDeclaration));
            const match = /HTML(\w+?)Element/.exec(text);
            if (match?.[1] !== undefined) elementHint = ELEMENT_OF_CLASS[match[1]];
          }
          const specific = declarations.some((each) => {
            const parent = ctx.parentOf(each);
            return (
              parent !== undefined &&
              ctx.isInterface(parent) &&
              ELEMENT_OF_INTERFACE[ctx.nodeNameText(parent) ?? ''] !== undefined
            );
          });
          if (
            !KEPT_DOM_PROPS.has(propName) ||
            !(specific || propName === 'children' || propName === 'className')
          )
            continue;
        }
        const optional = (prop.flags & ctx.optionalFlag) !== 0;
        let propType = ctx.typeOf(prop, propDeclaration);
        if (optional) propType = ctx.nonNullable(propType) ?? propType;
        let text = ctx.typeToString(propType);
        if (propName === 'children') text = 'ReactNode';
        const description = ctx.descriptionOf(prop).trim();
        const defaultTag = ctx.jsDocTagsOf(prop).find((tag) => tag.name === 'default');
        const defaultValue = ctx.tagText(defaultTag).trim();
        props.push({
          name: propName,
          type: text,
          required: !optional,
          ...(description !== '' ? { description } : {}),
          ...(defaultValue !== '' ? { default: defaultValue } : {}),
        });
      }
      const specific = [...inheritedFrom.keys()]
        .map((iface) => ELEMENT_OF_INTERFACE[iface])
        .find((element) => element !== undefined);
      const inherits = inheritedFrom.size > 0 ? (specific ?? elementHint ?? 'div') : undefined;
      const description = ctx.descriptionOf(symbol).trim();
      seen.add(name);
      docs.push({
        name,
        ...(description !== '' ? { description } : {}),
        props: props.slice(0, 40),
        ...(inherits !== undefined ? { inherits } : {}),
      });
    }
  }
  return docs;
}

/**
 * The docs of every component the kit exports, in declaration order. A component is an export named
 * in PascalCase whose type is callable with one props argument and returns JSX (function components,
 * `forwardRef`, `memo`).
 */
export async function generateSandboxKitDocs(
  options: GenerateSandboxKitDocsOptions = {},
): Promise<SandboxKitComponentDoc[]> {
  const root = options.root ?? process.cwd();
  const files = options.files ?? resolveSandboxKitFiles(root, options);
  if (files === null || (files.files.length === 0 && files.packages.length === 0)) return [];
  const loaded = await loadTypescript(root, options.typescript);
  // Packages (`@mui/material`) are read through a module re-exporting them, inside the app's
  // node_modules so they resolve as the app's imports do.
  const roots = [...files.files];
  if (files.packages.length > 0) {
    const dir = join(root, 'node_modules', '.cache', 'genui-sandbox-kit');
    const path = join(dir, 'kit-packages.ts');
    const text = `${files.packages.map((spec) => `export * from ${JSON.stringify(spec)};`).join('\n')}\n`;
    mkdirSync(dir, { recursive: true });
    if (!existsSync(path) || readFileSync(path, 'utf8') !== text) writeFileSync(path, text);
    roots.push(path);
  }
  if (loaded.kind === 'legacy') {
    return generateWithLegacy(loaded.ts, roots, options, files, root);
  }
  return generateWithTs7(loaded.modules, roots, options, files, root);
}
