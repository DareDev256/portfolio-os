/* The deploy script, run for real in a folder of its own: it says OK only when the live files are the ones it built. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const has = (tool) => spawnSync('bash', ['-c', `command -v ${tool}`]).status === 0;
const PROBES = readFileSync('tools/deploy-committed.sh', 'utf8').match(/^PROBES=\(([^)]+)\)/m)[1].split(' ');

describe.runIf(['git', 'bash', 'shasum'].every(has))('deploy-committed.sh', { timeout: 40000 }, () => {
    let dir;
    const put = (file, text, mode) => { mkdirSync(dirname(join(dir, file)), { recursive: true }); writeFileSync(join(dir, file), text); if (mode) chmodSync(join(dir, file), mode); };
    const git = (...words) => execFileSync('git', ['-C', join(dir, 'repo'), '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...words], { encoding: 'utf8' });
    const deploy = () => spawnSync('bash', [join(dir, 'repo/tools/deploy-committed.sh')], { encoding: 'utf8', env: { ...process.env, HOME: join(dir, 'home'), TMPDIR: join(dir, 'tmp'), SITE_URL: 'https://site.test' } });
    /** The build of this folder: everything in public/, and one file that changes on the way, as the real one does. */
    const build = (after = '') => put('repo/scripts/cf-deploy.sh', `set -e\nmkdir -p dist\ncp -R public/. dist/\necho '{"figures":{"wikiEdits":"2"}}' > dist/data/figures.json\nrm -rf '${join(dir, 'live')}'\ncp -R dist '${join(dir, 'live')}'\n${after}\necho 'Current Version ID: 1'\n`);

    beforeEach(() => {
        dir = mkdtempSync(join(tmpdir(), 'deploy-'));
        for (const folder of ['tmp', 'repo/node_modules', 'repo/tools']) mkdirSync(join(dir, folder), { recursive: true });
        for (const file of PROBES) put(`repo/public/${file}`, '{"figures":{"wikiEdits":"1"}}');
        // The internet of this test is a folder, and nobody waits in it.
        put('home/.local/bin/curl', `#!/bin/bash\nurl="\${@: -1}"; url="\${url#https://site.test/}"; cat '${join(dir, 'live')}'/"\${url%%\\?*}"\n`, 0o755);
        put('home/.local/bin/sleep', '#!/bin/bash\n', 0o755);
        cpSync('tools/deploy-committed.sh', join(dir, 'repo/tools/deploy-committed.sh'));
    });
    afterEach(() => rmSync(dir, { recursive: true, force: true }));
    const commit = () => { execFileSync('git', ['init', '-q', '-b', 'main', join(dir, 'repo')]); git('add', 'public', 'scripts', 'tools'); git('commit', '-q', '-m', 'site'); };

    it('says OK when the live files are the ones it built, with the counts the build put in', () => {
        build(); commit();
        const { status, stdout } = deploy();
        expect(stdout).toMatch(/OK \w+ is live \(\d files match\)/);
        expect(status).toBe(0);
    });

    it('names the file when the live one is another', () => {
        build(`echo old > '${join(dir, 'live')}/data/activity.json'`); commit();
        const { status, stdout } = deploy();
        expect(stdout).toContain('the live site still differs: data/activity.json');
        expect(status).toBe(3);
    });

    it('fails when the build left a file out', () => {
        build(`rm dist/data/client-sites.json`); commit();
        const { status, stdout } = deploy();
        expect(stdout).toContain('has no data/client-sites.json');
        expect(status).toBe(1);
    });
});
