// @vitest-environment node
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const projectRoot = resolve(import.meta.dirname, '..');
const windows = process.platform === 'win32';
const scripts = windows
  ? ['deploy-code.ps1', 'deploy-with-data.ps1']
  : ['deploy-code.sh', 'deploy-with-data.sh'];
const syntheticToken = 'SYNTHETIC_DEPLOY_TOKEN_NEVER_PRINT';

function tokenInLogs(directory: string): boolean {
  return readdirSync(directory, { withFileTypes: true }).some((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return tokenInLogs(path);
    return entry.isFile() && entry.name.endsWith('.log') &&
      readFileSync(path, 'utf8').includes(syntheticToken);
  });
}

function runDeployment(script: string, credentials: 'none' | 'env' | 'oauth') {
  const fixture = mkdtempSync(join(tmpdir(), 'ngesti-deploy-auth-'));
  const modules = join(fixture, 'node_modules');
  try {
    mkdirSync(join(fixture, 'scripts'));
    mkdirSync(join(fixture, '.wrangler', 'config'), { recursive: true });
    copyFileSync(join(projectRoot, 'scripts', script), join(fixture, 'scripts', script));
    symlinkSync(join(projectRoot, 'node_modules'), modules, windows ? 'junction' : 'dir');
    writeFileSync(join(fixture, 'package.json'), JSON.stringify({
      private: true,
      scripts: {
        // A real build process records its start, then fails before any upload can run.
        build: 'node -e "require(\'node:fs\').writeFileSync(\'build-ran\',\'yes\');process.exit(37)"',
      },
    }));
    if (credentials === 'env') {
      writeFileSync(join(fixture, '.env.local'), `CLOUDFLARE_API_TOKEN=${syntheticToken}\n`);
    } else if (credentials === 'oauth') {
      writeFileSync(join(fixture, '.wrangler', 'config', 'default.toml'),
        `oauth_token = "${syntheticToken}"\nrefresh_token = "synthetic-refresh"\nexpiration_time = "2099-01-01T00:00:00.000Z"\nscopes = ["account:read", "workers:write", "offline_access"]\n`);
    }
    const env = { ...process.env };
    for (const key of Object.keys(env)) {
      if (/^(CLOUDFLARE_|CF_|WRANGLER_)/i.test(key)) delete env[key];
    }
    Object.assign(env, {
      HOME: fixture,
      USERPROFILE: fixture,
      APPDATA: join(fixture, 'appdata'),
      XDG_CONFIG_HOME: fixture,
      CI: 'true',
      WRANGLER_SEND_METRICS: 'false',
      CLOUDFLARE_AUTH_USE_KEYRING: 'false',
      PATH: [join(projectRoot, 'node_modules', '.bin'), process.env.PATH].join(delimiter),
    });
    const result = spawnSync(windows ? 'powershell.exe' : 'bash', windows
      ? ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', `scripts/${script}`]
      : [`scripts/${script}`], {
      cwd: fixture, env, encoding: 'utf8', timeout: 20_000,
    });
    return {
      result,
      buildRan: existsSync(join(fixture, 'build-ran')),
      tokenLogged: tokenInLogs(fixture),
    };
  } finally {
    if (existsSync(modules)) unlinkSync(modules);
    rmSync(fixture, { recursive: true, force: true });
  }
}

describe.each(scripts)('%s authentication boundary', (script) => {
  it('stops before building when no credentials are available', () => {
    const { result, buildRan } = runDeployment(script, 'none');
    expect(result.status).toBe(1);
    expect(buildRan).toBe(false);
  }, 25_000);

  it.each(['env', 'oauth'] as const)('accepts %s credentials without leaking the token', (credentials) => {
    const { result, buildRan, tokenLogged } = runDeployment(script, credentials);
    expect(buildRan).toBe(true);
    expect(result.status).not.toBe(0);
    expect(`${result.stdout}${result.stderr}`).not.toContain(syntheticToken);
    expect(tokenLogged).toBe(false);
  }, 25_000);
});
