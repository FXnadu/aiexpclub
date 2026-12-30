#!/usr/bin/env node
/**
 * Architecture guard for the AI 探索俱乐部 site.
 *
 * It parses real import/export/dynamic-import/require statements with the
 * TypeScript parser (including <script> blocks and frontmatter in .astro files)
 * and enforces the rules documented in docs/architecture.md:
 *
 *  - src/ may only contain the layers features/, layouts/, pages/, shared/
 *  - every feature has a kebab-case name and a public index.ts entry
 *  - shared -> shared only
 *  - layouts -> shared / layouts only
 *  - pages -> layouts / shared / feature public entries only
 *  - features -> shared / own files / other features' public entries only
 *  - content.config.ts -> feature schema files and shared only
 *  - shared/ and layouts/ must not import astro:content
 *  - local imports must resolve
 *
 * Usage: node scripts/check-architecture.mjs [--root=<project-root>]
 * Exit code 0 = pass, 1 = violations found (warnings do not fail).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const SOURCE_EXTENSIONS = new Set([
  '.astro',
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
]);
const RESOLVE_EXTENSIONS = [
  '.ts',
  '.tsx',
  '.mts',
  '.cts',
  '.js',
  '.jsx',
  '.mjs',
  '.cjs',
  '.astro',
  '.json',
  '.css',
];
const SKIP_DIRS = new Set(['node_modules', 'dist', '.astro', '.git', '.npm-cache']);
const ALLOWED_SRC_DIRS = new Set(['features', 'layouts', 'pages', 'shared']);
const FEATURE_NAME_PATTERN = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const CONTENT_REGISTRY = 'src/content.config.ts';
const PRESENTATION_LAYERS = new Set(['shared', 'layouts']);

const DEFAULT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function toPosix(value) {
  return value.split(path.sep).join('/');
}

function relativeTo(root, absPath) {
  return toPosix(path.relative(root, absPath));
}

function countLinesBefore(source, index) {
  let lines = 0;
  for (let i = 0; i < index; i++) {
    if (source.charCodeAt(i) === 10) lines++;
  }
  return lines;
}

function walkSourceFiles(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) walkSourceFiles(abs, files);
    } else if (entry.isFile() && SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
      files.push(abs);
    }
  }
  return files;
}

/** Extract the TypeScript-bearing parts of an .astro file. */
function extractAstroBlocks(source) {
  const blocks = [];
  const frontmatter = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/.exec(source);
  if (frontmatter) {
    const code = frontmatter[1];
    const start = frontmatter.index + frontmatter[0].indexOf(code);
    blocks.push({ code, lineOffset: countLinesBefore(source, start) });
  }

  const scriptPattern = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptPattern.exec(source)) !== null) {
    const code = match[1];
    const start = match.index + match[0].indexOf(code);
    blocks.push({ code, lineOffset: countLinesBefore(source, start) });
  }

  return blocks;
}

function scriptKindFor(filePath) {
  const ext = path.extname(filePath);
  if (ext === '.tsx') return ts.ScriptKind.TSX;
  if (ext === '.jsx') return ts.ScriptKind.JSX;
  if (ext === '.ts' || ext === '.mts' || ext === '.cts' || ext === '.astro') {
    return ts.ScriptKind.TS;
  }
  return ts.ScriptKind.JS;
}

/** Collect every module specifier with its 1-based line number in the original file. */
function collectSpecifiers(filePath, source) {
  const blocks = filePath.endsWith('.astro')
    ? extractAstroBlocks(source)
    : [{ code: source, lineOffset: 0 }];
  const found = [];

  for (const { code, lineOffset } of blocks) {
    if (!code.trim()) continue;

    const sourceFile = ts.createSourceFile(
      `${filePath}.ts`,
      code,
      ts.ScriptTarget.Latest,
      true,
      scriptKindFor(filePath),
    );

    const add = (node) => {
      const { line } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
      found.push({ specifier: node.text, line: line + 1 + lineOffset });
    };

    const visit = (node) => {
      if (ts.isImportDeclaration(node) && ts.isStringLiteralLike(node.moduleSpecifier)) {
        add(node.moduleSpecifier);
      } else if (
        ts.isExportDeclaration(node) &&
        node.moduleSpecifier &&
        ts.isStringLiteralLike(node.moduleSpecifier)
      ) {
        add(node.moduleSpecifier);
      } else if (
        ts.isImportEqualsDeclaration(node) &&
        ts.isExternalModuleReference(node.moduleReference) &&
        node.moduleReference.expression &&
        ts.isStringLiteralLike(node.moduleReference.expression)
      ) {
        add(node.moduleReference.expression);
      } else if (ts.isCallExpression(node)) {
        const isDynamicImport = node.expression.kind === ts.SyntaxKind.ImportKeyword;
        const isRequire = ts.isIdentifier(node.expression) && node.expression.text === 'require';
        const firstArg = node.arguments[0];
        if ((isDynamicImport || isRequire) && firstArg && ts.isStringLiteralLike(firstArg)) {
          add(firstArg);
        }
      }
      ts.forEachChild(node, visit);
    };

    visit(sourceFile);
  }

  return found;
}

function classify(relPath) {
  const parts = relPath.split('/');
  if (parts[0] !== 'src') return { layer: 'outside' };
  // Files directly under src/ (content.config.ts, env.d.ts, middleware.ts, ...).
  if (parts.length <= 2) return { layer: 'root' };

  const top = parts[1];
  if (top === 'features') {
    return { layer: 'feature', feature: parts[2] ?? '' };
  }
  if (top === 'layouts') return { layer: 'layouts' };
  if (top === 'pages') return { layer: 'pages' };
  if (top === 'shared') return { layer: 'shared' };
  return { layer: 'unknown', top };
}

function isFeaturePublicEntry(relPath) {
  const parts = relPath.split('/');
  return (
    parts.length === 4 && parts[0] === 'src' && parts[1] === 'features' && parts[3] === 'index.ts'
  );
}

function describe(layerInfo) {
  if (layerInfo.layer === 'feature') return `feature "${layerInfo.feature}"`;
  if (layerInfo.layer === 'unknown') return `undefined layer "src/${layerInfo.top}/"`;
  if (layerInfo.layer === 'root') return 'a src root module';
  return `${layerInfo.layer}/`;
}

/** Resolve local imports ('@/...' and relative paths). External packages are ignored. */
function resolveLocalImport(importerAbs, specifier, root) {
  let basePath;
  if (specifier.startsWith('@/')) {
    basePath = path.join(root, 'src', specifier.slice(2));
  } else if (specifier.startsWith('.')) {
    basePath = path.resolve(path.dirname(importerAbs), specifier);
  } else {
    return { kind: 'external' };
  }

  // Strip Vite query/hash suffixes such as ?raw or ?url.
  const cleanBase = basePath.split(/[?#]/, 1)[0];
  const candidates = [cleanBase];
  if (!path.extname(cleanBase)) {
    for (const ext of RESOLVE_EXTENSIONS) candidates.push(`${cleanBase}${ext}`);
    for (const ext of RESOLVE_EXTENSIONS) candidates.push(path.join(cleanBase, `index${ext}`));
  }

  const match = candidates.find((candidate) => {
    try {
      return fs.statSync(candidate).isFile();
    } catch {
      return false;
    }
  });

  if (!match) return { kind: 'unresolved', base: cleanBase };

  const abs = path.resolve(match);
  const rel = relativeTo(root, abs);
  if (!rel.startsWith('src/')) return { kind: 'outside-src', rel };
  return { kind: 'resolved', abs, rel };
}

function checkStructure(root, violations) {
  const srcDir = path.join(root, 'src');
  if (!fs.existsSync(srcDir)) return;

  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (entry.isDirectory() && !ALLOWED_SRC_DIRS.has(entry.name)) {
      violations.push({
        file: relativeTo(root, path.join(srcDir, entry.name)),
        rule: 'src/top-level-layer',
        message: `Directory "src/${entry.name}/" is not a defined layer. Use features/, layouts/, pages/ or shared/. If a new layer is truly required, update docs/architecture.md and scripts/check-architecture.mjs deliberately.`,
      });
    }
  }

  const featuresDir = path.join(srcDir, 'features');
  if (!fs.existsSync(featuresDir)) return;

  for (const entry of fs.readdirSync(featuresDir, { withFileTypes: true })) {
    const abs = path.join(featuresDir, entry.name);
    if (!entry.isDirectory()) {
      violations.push({
        file: relativeTo(root, abs),
        rule: 'features/structure',
        message: 'Only feature directories may live directly under src/features/.',
      });
      continue;
    }
    if (!FEATURE_NAME_PATTERN.test(entry.name)) {
      violations.push({
        file: relativeTo(root, abs),
        rule: 'features/naming',
        message: 'Feature directory names must be lowercase kebab-case, e.g. "project-showcase".',
      });
    }
    if (!fs.existsSync(path.join(abs, 'index.ts'))) {
      violations.push({
        file: relativeTo(root, abs),
        rule: 'features/public-entry',
        message:
          'A feature must expose a public API via index.ts at its root. External code may only import "@/features/<name>".',
      });
    }
  }
}

function checkDependency({
  importerRel,
  importerClass,
  targetRel,
  targetClass,
  specifier,
  line,
  violations,
  warnings,
}) {
  const report = (rule, message) => {
    violations.push({ file: importerRel, line, specifier, rule, message });
  };
  const layer = importerClass.layer;

  if (layer === 'shared') {
    if (targetClass.layer !== 'shared') {
      report(
        'layer/direction',
        `shared/ is the bottom layer and may only depend on shared/ (found ${describe(targetClass)}). Move feature-specific code into the feature.`,
      );
    }
    return;
  }

  if (layer === 'layouts') {
    if (!['shared', 'layouts'].includes(targetClass.layer)) {
      report(
        'layer/direction',
        `layouts/ may only depend on shared/ and other layouts/ (found ${describe(targetClass)}). Layouts must not depend on business features.`,
      );
    }
    return;
  }

  if (layer === 'pages') {
    if (['shared', 'layouts'].includes(targetClass.layer)) return;
    if (targetClass.layer === 'feature') {
      if (!isFeaturePublicEntry(targetRel)) {
        report(
          'features/public-entry',
          `pages/ may only import a feature's public entry ("@/features/<name>"), not its internals ("${specifier}" -> ${targetRel}). Export what you need from the feature's index.ts.`,
        );
      }
      return;
    }
    report(
      'layer/direction',
      `pages/ may only import layouts/, shared/, and feature public entries (found ${describe(targetClass)}).`,
    );
    return;
  }

  if (layer === 'feature') {
    if (targetClass.layer === 'shared') return;
    if (targetClass.layer === 'feature') {
      if (targetClass.feature === importerClass.feature) return;
      if (isFeaturePublicEntry(targetRel)) {
        warnings.push({
          file: importerRel,
          line,
          specifier,
          rule: 'features/cross-feature',
          message: `Feature "${importerClass.feature}" imports the public entry of feature "${targetClass.feature}". Cross-feature dependencies are allowed but should be intentional; prefer composing them in pages/ when possible.`,
        });
        return;
      }
      report(
        'features/public-entry',
        `Feature "${importerClass.feature}" may only import feature "${targetClass.feature}" through its public entry "@/features/${targetClass.feature}" (found "${specifier}" -> ${targetRel}).`,
      );
      return;
    }
    report(
      'layer/direction',
      `features/ may only depend on shared/, their own files, and other features' public entries (found ${describe(targetClass)}).`,
    );
    return;
  }

  if (layer === 'root') {
    // Other Astro convention files (env.d.ts, middleware.ts, ...) are not constrained here.
    if (importerRel !== CONTENT_REGISTRY) return;
    if (targetClass.layer === 'feature') {
      if (!/^src\/features\/[^/]+\/schema\.ts$/.test(targetRel)) {
        report(
          'content/registry-only',
          `content.config.ts may only import feature schema files (src/features/<name>/schema.ts), not "${specifier}" -> ${targetRel}. Keep the registry free of UI and business logic.`,
        );
      }
      return;
    }
    if (targetClass.layer === 'shared') return;
    report(
      'content/registry-only',
      `content.config.ts may only import feature schema files and shared/ modules (found ${describe(targetClass)}).`,
    );
  }
}

export function checkArchitecture(root = DEFAULT_ROOT) {
  const violations = [];
  const warnings = [];
  const stats = { filesScanned: 0, importsChecked: 0 };

  checkStructure(root, violations);

  const srcDir = path.join(root, 'src');
  const files = walkSourceFiles(srcDir).sort();

  for (const abs of files) {
    const rel = relativeTo(root, abs);
    const source = fs.readFileSync(abs, 'utf8');
    const importerClass = classify(rel);
    stats.filesScanned++;

    for (const { specifier, line } of collectSpecifiers(abs, source)) {
      stats.importsChecked++;

      if (specifier === 'astro:content' && PRESENTATION_LAYERS.has(importerClass.layer)) {
        violations.push({
          file: rel,
          line,
          specifier,
          rule: 'layers/no-content-api',
          message: `${importerClass.layer}/ must stay presentational and must not import "astro:content". Fetch data in the feature's lib/ and pass it down through props.`,
        });
        continue;
      }

      const resolved = resolveLocalImport(abs, specifier, root);
      if (resolved.kind === 'external' || resolved.kind === 'outside-src') continue;

      if (resolved.kind === 'unresolved') {
        violations.push({
          file: rel,
          line,
          specifier,
          rule: 'imports/resolved',
          message: `Cannot resolve local import "${specifier}". Check the path or the "@/..." alias.`,
        });
        continue;
      }

      const targetClass = classify(resolved.rel);
      if (targetClass.layer === 'unknown') {
        violations.push({
          file: rel,
          line,
          specifier,
          rule: 'src/top-level-layer',
          message: `Import "${specifier}" points into undefined layer "src/${targetClass.top}/". Use shared/, a feature public entry, or update the architecture deliberately.`,
        });
        continue;
      }

      checkDependency({
        importerRel: rel,
        importerClass,
        targetRel: resolved.rel,
        targetClass,
        specifier,
        line,
        violations,
        warnings,
      });
    }
  }

  const byLocation = (a, b) =>
    a.file.localeCompare(b.file) || (a.line ?? 0) - (b.line ?? 0) || a.rule.localeCompare(b.rule);
  violations.sort(byLocation);
  warnings.sort(byLocation);

  return { violations, warnings, stats };
}

function main() {
  const rootArg = process.argv.find((arg) => arg.startsWith('--root='));
  const root = rootArg ? path.resolve(rootArg.slice('--root='.length)) : DEFAULT_ROOT;
  const { violations, warnings, stats } = checkArchitecture(root);

  if (violations.length > 0) {
    console.error(
      `Architecture check FAILED: ${violations.length} violation(s), ${stats.filesScanned} files, ${stats.importsChecked} imports checked.`,
    );
    console.error('');
    for (const violation of violations) {
      console.error(
        `  ${violation.file}${violation.line ? `:${violation.line}` : ''}  [${violation.rule}]`,
      );
      console.error(`    ${violation.message}`);
      if (violation.specifier) console.error(`    import: "${violation.specifier}"`);
      console.error('');
    }
    console.error(
      'Fix the imports above. Rules and remediation: docs/architecture.md (sections 3, 4, 6, 12, 13).',
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `Architecture check PASSED: ${stats.filesScanned} files, ${stats.importsChecked} imports checked.`,
  );
  for (const warning of warnings) {
    console.warn(`  WARN ${warning.file}:${warning.line} [${warning.rule}] ${warning.message}`);
  }
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : '';
if (
  invokedPath &&
  fs.realpathSync(invokedPath) === fs.realpathSync(fileURLToPath(import.meta.url))
) {
  main();
}
