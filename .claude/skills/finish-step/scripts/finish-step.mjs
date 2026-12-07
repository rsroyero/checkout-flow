#!/usr/bin/env node
/**
 * Runs every automatic check that closes a step and prints a summary.
 * Usage (from the repo root): node .claude/skills/finish-step/scripts/finish-step.mjs
 * Exit code 0 = all checks passed, 1 = at least one failed.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../../..');
const backend = join(root, 'backend');
const termsFile = join(root, '.claude', 'forbidden-terms.local');
const MAX_FILE_BYTES = 2 * 1024 * 1024;

const run = (command, cwd) => {
  const result = spawnSync(command, {
    cwd,
    shell: true,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return {
    ok: result.status === 0,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
  };
};

const git = (args) => run(`git ${args}`, root).output.trim();

const checkForbiddenTerms = () => {
  if (!existsSync(termsFile)) {
    return {
      ok: false,
      output: `Missing ${termsFile}: create it with one forbidden term per line.`,
    };
  }
  const terms = readFileSync(termsFile, 'utf8')
    .split(/\r?\n/)
    .map((term) => term.trim().toLowerCase())
    .filter(Boolean);

  const findings = [];
  const files = git('ls-files --cached --others --exclude-standard')
    .split(/\r?\n/)
    .filter(Boolean);

  for (const file of files) {
    const path = join(root, file);
    if (!existsSync(path) || statSync(path).size > MAX_FILE_BYTES) continue;
    const content = readFileSync(path);
    if (content.subarray(0, 8000).includes(0)) continue;
    const text = content.toString('utf8').toLowerCase();
    for (const term of terms) {
      if (file.toLowerCase().includes(term) || text.includes(term)) {
        findings.push(`file: ${file}`);
      }
    }
  }

  const branch = git('branch --show-current');
  const messages = git('log main..HEAD --format=%B');
  for (const term of terms) {
    if (branch.toLowerCase().includes(term)) findings.push(`branch: ${branch}`);
    if (messages.toLowerCase().includes(term)) {
      findings.push('commit message on this branch');
    }
  }

  return {
    ok: findings.length === 0,
    output: findings.length
      ? `Forbidden term found in:\n${[...new Set(findings)].join('\n')}`
      : `${files.length} files, branch and commit messages checked`,
  };
};

const checks = [
  {
    name: 'Arquitectura hexagonal',
    run: () =>
      run(
        'node .claude/skills/hexagonal-architecture/scripts/check-architecture.mjs',
        root,
      ),
  },
  { name: 'Tipos (tsc)', run: () => run('npx tsc --noEmit -p tsconfig.json', backend) },
  {
    name: 'Lint (sin --fix)',
    run: () => run('npx eslint "{src,apps,libs,test}/**/*.ts"', backend),
  },
  { name: 'Pruebas y cobertura', run: () => run('npm test', backend) },
  { name: 'Build', run: () => run('npm run build', backend) },
  { name: 'Términos prohibidos', run: checkForbiddenTerms },
];

let failed = 0;
let testOutput = '';
for (const check of checks) {
  const result = check.run();
  if (check.name === 'Pruebas y cobertura') testOutput = result.output;
  console.log(`${result.ok ? '✔' : '✘'} ${check.name}`);
  if (!result.ok) {
    failed++;
    const lines = result.output.trimEnd().split(/\r?\n/);
    console.log(lines.slice(-30).map((line) => `    ${line}`).join('\n'));
  }
}

const coverage = testOutput.match(
  /Statements\s*:\s*([\d.]+)%[\s\S]*?Branches\s*:\s*([\d.]+)%[\s\S]*?Functions\s*:\s*([\d.]+)%[\s\S]*?Lines\s*:\s*([\d.]+)%/,
);
if (coverage) {
  const [, statements, branches, functions, lines] = coverage;
  console.log(
    `\nCobertura: sentencias ${statements}% · ramas ${branches}% · funciones ${functions}% · líneas ${lines}%`,
  );
}

console.log(
  failed
    ? `\n✘ ${failed} verificación(es) fallaron`
    : '\n✔ Todas las verificaciones pasaron',
);
process.exit(failed ? 1 : 0);
