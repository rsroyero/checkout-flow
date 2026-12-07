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
const frontend = join(root, 'frontend');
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
  { name: 'Backend: tipos (tsc)', run: () => run('npx tsc --noEmit -p tsconfig.json', backend) },
  {
    name: 'Backend: lint (sin --fix)',
    run: () => run('npx eslint "{src,apps,libs,test}/**/*.ts"', backend),
  },
  { name: 'Backend: pruebas y cobertura', coverage: true, run: () => run('npm test', backend) },
  { name: 'Backend: build', run: () => run('npm run build', backend) },
  {
    name: 'Frontend: lint y formato (sin --fix)',
    run: () =>
      run('npx oxlint && npx prettier --check "src/**/*.{ts,tsx,css}" "test/**/*.cjs"', frontend),
  },
  { name: 'Frontend: pruebas y cobertura', coverage: true, run: () => run('npm test', frontend) },
  { name: 'Frontend: tipos y build', run: () => run('npm run build', frontend) },
  { name: 'Términos prohibidos', run: checkForbiddenTerms },
];

let failed = 0;
const coverageReports = [];
for (const check of checks) {
  const result = check.run();
  if (check.coverage) coverageReports.push({ name: check.name, output: result.output });
  console.log(`${result.ok ? '✔' : '✘'} ${check.name}`);
  if (!result.ok) {
    failed++;
    const lines = result.output.trimEnd().split(/\r?\n/);
    console.log(lines.slice(-30).map((line) => `    ${line}`).join('\n'));
  }
}

console.log('');
for (const report of coverageReports) {
  const coverage = report.output.match(
    /Statements\s*:\s*([\d.]+)%[\s\S]*?Branches\s*:\s*([\d.]+)%[\s\S]*?Functions\s*:\s*([\d.]+)%[\s\S]*?Lines\s*:\s*([\d.]+)%/,
  );
  if (!coverage) continue;
  const [, statements, branches, functions, lines] = coverage;
  const area = report.name.split(':')[0];
  console.log(
    `Cobertura ${area}: sentencias ${statements}% · ramas ${branches}% · funciones ${functions}% · líneas ${lines}%`,
  );
}

console.log(
  failed
    ? `\n✘ ${failed} verificación(es) fallaron`
    : '\n✔ Todas las verificaciones pasaron',
);
process.exit(failed ? 1 : 0);
