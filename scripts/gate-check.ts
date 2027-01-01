import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

interface GateResult {
  id: string;
  label: string;
  ok: boolean;
  durationMs: number;
  detail: string;
}

const ROOT_DIR = process.cwd();
const INCLUDE_BUILD = process.argv.includes('--build');

function runCommand(command: string, args: string[]): { ok: boolean; output: string; durationMs: number } {
  const started = Date.now();
  const result = spawnSync(command, args, {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
    env: process.env,
  });
  const durationMs = Date.now() - started;
  const combined = `${result.stdout || ''}${result.stderr || ''}`.trim();
  return {
    ok: result.status === 0,
    output: combined,
    durationMs,
  };
}

function collectFiles(dir: string, exts: Set<string>, out: string[] = []): string[] {
  if (!fs.existsSync(dir)) return out;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) {
      continue;
    }
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath, exts, out);
    } else if (exts.has(path.extname(entry.name))) {
      out.push(fullPath);
    }
  }
  return out;
}

function checkFirestoreRulesIntegrity(): GateResult {
  const started = Date.now();
  const rulesPath = path.join(ROOT_DIR, 'firestore.rules');
  if (!fs.existsSync(rulesPath)) {
    return {
      id: 'firestore-rules',
      label: 'Firestore security rules integrity',
      ok: false,
      durationMs: Date.now() - started,
      detail: 'Missing firestore.rules file',
    };
  }

  const content = fs.readFileSync(rulesPath, 'utf8');
  const issues: string[] = [];

  if (!/rules_version\s*=\s*['"]2['"]/.test(content)) {
    issues.push('Missing rules_version = "2"');
  }
  if (!content.includes('fotoalaa21@gmail.com')) {
    issues.push('Super Admin email restriction (fotoalaa21@gmail.com) not found');
  }
  if (/allow\s+read\s*,\s*write\s*:\s*if\s+true\b/.test(content)) {
    issues.push('Unsafe wildcard allow read, write: if true detected');
  }
  if (!/match\s+\/tenantPrivate\/\{tenantId\}/.test(content)) {
    issues.push('Missing tenantPrivate collection rule');
  }

  return {
    id: 'firestore-rules',
    label: 'Firestore security rules integrity',
    ok: issues.length === 0,
    durationMs: Date.now() - started,
    detail: issues.length === 0 ? 'Rules intact, Super Admin locked, zero wildcard backdoors' : issues.join('; '),
  };
}

function checkClientSecretsHygiene(): GateResult {
  const started = Date.now();
  const srcFiles = collectFiles(path.join(ROOT_DIR, 'src'), new Set(['.ts', '.tsx', '.js', '.jsx']));
  const findings: string[] = [];

  const forbiddenPatterns: Array<{ name: string; regex: RegExp }> = [
    { name: 'PEM private key', regex: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/ },
    { name: 'Stripe live secret key', regex: /\bsk_live_[0-9a-zA-Z]{16,}\b/ },
    { name: 'firebase-admin import in client code', regex: /from\s+['"]firebase-admin(?:\/[^'"]*)?['"]/ },
    { name: 'service_account private_key literal', regex: /"type"\s*:\s*"service_account"/ },
  ];

  for (const filePath of srcFiles) {
    const rel = path.relative(ROOT_DIR, filePath);
    const content = fs.readFileSync(filePath, 'utf8');
    for (const rule of forbiddenPatterns) {
      if (rule.regex.test(content)) {
        findings.push(`${rel}: ${rule.name}`);
      }
    }
  }

  return {
    id: 'client-secrets',
    label: 'Client code secret & Admin SDK isolation',
    ok: findings.length === 0,
    durationMs: Date.now() - started,
    detail:
      findings.length === 0
        ? `Scanned ${srcFiles.length} client files — 0 exposed secrets or Admin SDK imports`
        : findings.slice(0, 5).join(' | '),
  };
}

function checkNoUnfinishedPlaceholders(): GateResult {
  const started = Date.now();
  const targets = [
    ...collectFiles(path.join(ROOT_DIR, 'src'), new Set(['.ts', '.tsx'])),
    ...fs
      .readdirSync(ROOT_DIR)
      .filter((name) => /^server.*\.ts$/.test(name))
      .map((name) => path.join(ROOT_DIR, name)),
  ];

  const stubPatterns: Array<{ name: string; regex: RegExp }> = [
    { name: 'Unimplemented error stub', regex: /throw\s+new\s+Error\(\s*['"`]not implemented['"`]\s*\)/i },
    { name: 'TODO placeholder comment', regex: /\/\/\s*TODO:\s*implement\b/i },
    { name: 'FIXME marker', regex: /\/\/\s*FIXME\b/ },
  ];

  const hits: string[] = [];
  for (const filePath of targets) {
    const rel = path.relative(ROOT_DIR, filePath);
    const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
    lines.forEach((line, idx) => {
      for (const rule of stubPatterns) {
        if (rule.regex.test(line)) {
          hits.push(`${rel}:${idx + 1} (${rule.name})`);
        }
      }
    });
  }

  return {
    id: 'no-placeholders',
    label: 'No unfinished stubs or placeholders',
    ok: hits.length === 0,
    durationMs: Date.now() - started,
    detail: hits.length === 0 ? `Scanned ${targets.length} source files — 0 stubs found` : hits.slice(0, 5).join(' | '),
  };
}

function checkProductionBundleReactIntegrity(): GateResult {
  const started = Date.now();
  const assetsDir = path.join(ROOT_DIR, 'dist', 'assets');
  if (!fs.existsSync(assetsDir)) {
    return {
      id: 'bundle-react-integrity',
      label: 'Production bundle React single-chunk integrity',
      ok: false,
      durationMs: Date.now() - started,
      detail: 'dist/assets directory missing after build',
    };
  }

  const jsFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
  const reactRuntimeChunks: string[] = [];
  const reactDomChunks: string[] = [];

  for (const file of jsFiles) {
    const content = fs.readFileSync(path.join(assetsDir, file), 'utf8');
    if (content.includes('react.transitional.element')) reactRuntimeChunks.push(file);
    if (content.includes('hydrateRoot')) reactDomChunks.push(file);
  }

  const unified =
    reactRuntimeChunks.length === 1 &&
    reactDomChunks.length === 1 &&
    reactRuntimeChunks[0] === reactDomChunks[0];

  return {
    id: 'bundle-react-integrity',
    label: 'Production bundle React single-chunk integrity',
    ok: unified,
    durationMs: Date.now() - started,
    detail: unified
      ? `React & ReactDOM unified in ${reactRuntimeChunks[0]} (${jsFiles.length} total JS chunks)`
      : `Split React detected — runtime: [${reactRuntimeChunks.join(', ')}], dom: [${reactDomChunks.join(', ')}]`,
  };
}

function main(): void {
  const results: GateResult[] = [];
  const npxBin = process.platform === 'win32' ? 'npx.cmd' : 'npx';
  const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';

  // Gate 1: TypeScript check
  const tsc = runCommand(npxBin, ['tsc', '--noEmit']);
  results.push({
    id: 'typecheck',
    label: 'TypeScript type check (tsc --noEmit)',
    ok: tsc.ok,
    durationMs: tsc.durationMs,
    detail: tsc.ok ? '0 TypeScript errors' : tsc.output.split('\n').slice(0, 6).join(' | '),
  });

  // Gate 2: Firestore rules integrity
  results.push(checkFirestoreRulesIntegrity());

  // Gate 3: Client secrets hygiene
  results.push(checkClientSecretsHygiene());

  // Gate 4: No unfinished stubs
  results.push(checkNoUnfinishedPlaceholders());

  // Gate 5: All phase test suites in scripts/
  const scriptsDir = path.join(ROOT_DIR, 'scripts');
  const testFiles = fs
    .readdirSync(scriptsDir)
    .filter((f) => /^phase\d+.*\.test\.ts$/.test(f))
    .sort();

  for (const file of testFiles) {
    const res = runCommand(npxBin, ['tsx', path.join('scripts', file)]);
    const lastLine = res.output
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
      .pop();
    results.push({
      id: `test:${file.replace(/\.test\.ts$/, '')}`,
      label: `Test suite ${file}`,
      ok: res.ok,
      durationMs: res.durationMs,
      detail: res.ok ? lastLine || 'Passed' : res.output.split('\n').slice(-5).join(' | '),
    });
  }

  // Optional Gate 6 & 7: Full production build + bundle React integrity check
  if (INCLUDE_BUILD) {
    const build = runCommand(npmBin, ['run', 'build']);
    results.push({
      id: 'prod-build',
      label: 'Production build (npm run build)',
      ok: build.ok,
      durationMs: build.durationMs,
      detail: build.ok ? 'Client + server bundle built cleanly' : build.output.split('\n').slice(-6).join(' | '),
    });
    if (build.ok) {
      results.push(checkProductionBundleReactIntegrity());
    }
  }

  console.log('\n================ SitePilot Gate Check ================');
  for (const gate of results) {
    const badge = gate.ok ? 'PASS' : 'FAIL';
    console.log(`[${badge}] ${gate.label} (${gate.durationMs}ms)`);
    if (gate.detail) {
      console.log(`       ${gate.detail}`);
    }
  }

  const passedCount = results.filter((g) => g.ok).length;
  const failedCount = results.length - passedCount;
  console.log('------------------------------------------------------');
  console.log(`Summary: ${passedCount}/${results.length} gates passed, ${failedCount} failed.`);
  console.log('======================================================\n');

  if (failedCount > 0) {
    process.exit(1);
  }
}

main();
