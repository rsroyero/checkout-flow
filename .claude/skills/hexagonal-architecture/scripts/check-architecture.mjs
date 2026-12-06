#!/usr/bin/env node
/**
 * Hexagonal architecture checker for backend/src.
 *
 * Scans every .ts file and reports imports that break the dependency rule:
 *
 *   infrastructure ──▶ application ──▶ domain
 *                          │              │
 *                          └──▶ shared ◀──┘
 *
 * Usage: node check-architecture.mjs [path/to/backend/src]
 * Exit code 0 = no violations, 1 = violations found, 2 = bad input.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const srcDir = resolve(process.argv[2] ?? join(here, '../../../../backend/src'));

if (!existsSync(srcDir) || !statSync(srcDir).isDirectory()) {
  console.error(`Directory not found: ${srcDir}`);
  process.exit(2);
}

/**
 * Which layers each layer may import, and whether it may import
 * npm packages / Node built-ins. Files at the root of src/ (app.module.ts,
 * main.ts) are the composition root and may import anything.
 */
const RULES = {
  domain: { layers: ['domain', 'shared'], externals: false },
  application: { layers: ['application', 'domain', 'shared'], externals: false },
  shared: { layers: ['shared'], externals: false },
  infrastructure: { layers: ['infrastructure', 'application', 'domain', 'shared'], externals: true },
};

const IMPORT_PATTERNS = [
  /\bimport\s+(?:type\s+)?[^'"]*?\bfrom\s+['"]([^'"]+)['"]/g, // import x from '...'
  /\bimport\s+['"]([^'"]+)['"]/g, // import '...'
  /\bexport\s+(?:type\s+)?[^'"]*?\bfrom\s+['"]([^'"]+)['"]/g, // export x from '...'
  /\brequire\(\s*['"]([^'"]+)['"]\s*\)/g, // require('...')
  /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g, // import('...')
];

const listTsFiles = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return listTsFiles(full);
    return full.endsWith('.ts') && !full.endsWith('.d.ts') ? [full] : [];
  });

/** Layer of a path inside src/, or null for the composition root. */
const layerOf = (absPath) => {
  const [first, ...rest] = relative(srcDir, absPath).split(sep);
  if (rest.length === 0) return null; // file directly in src/
  return first in RULES ? first : `unknown:${first}`;
};

const lineOf = (source, index) => source.slice(0, index).split('\n').length;

const violations = [];
const files = listTsFiles(srcDir);

for (const file of files) {
  const layer = layerOf(file);
  if (layer === null) continue;

  const rel = relative(srcDir, file).split(sep).join('/');

  if (layer.startsWith('unknown:')) {
    violations.push({
      file: rel,
      line: 1,
      reason: `folder "${layer.slice(8)}" is not a known layer (${Object.keys(RULES).join(', ')})`,
    });
    continue;
  }

  const rule = RULES[layer];
  const source = readFileSync(file, 'utf8');

  for (const pattern of IMPORT_PATTERNS) {
    for (const match of source.matchAll(pattern)) {
      const specifier = match[1];
      const line = lineOf(source, match.index);

      if (!specifier.startsWith('.')) {
        if (!rule.externals) {
          violations.push({ file: rel, line, reason: `${layer} must not import package "${specifier}"` });
        }
        continue;
      }

      const target = resolve(dirname(file), specifier);
      if (!target.startsWith(srcDir)) {
        violations.push({ file: rel, line, reason: `import "${specifier}" leaves backend/src` });
        continue;
      }

      const targetLayer = layerOf(target);
      if (targetLayer === null) {
        violations.push({
          file: rel,
          line,
          reason: `${layer} must not import the composition root ("${specifier}")`,
        });
      } else if (!rule.layers.includes(targetLayer)) {
        violations.push({ file: rel, line, reason: `${layer} must not import ${targetLayer} ("${specifier}")` });
      }
    }
  }
}

if (violations.length === 0) {
  console.log(`✔ Hexagonal architecture OK (${files.length} files checked in ${srcDir})`);
  process.exit(0);
}

console.error(`✖ ${violations.length} hexagonal architecture violation(s):\n`);
for (const v of violations) console.error(`  ${v.file}:${v.line}  ${v.reason}`);
process.exit(1);
