/* scripts/cf-deploy.sh, run for real in a folder of its own: new files go up before the page that asks for them. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const has = (tool) => spawnSync('bash', ['-c', `command -v ${tool}`]).status === 0;

describe.runIf(['bash', 'python3', 'perl', 'comm'].every(has))('cf-deploy.sh', { timeout: 40000 }, () => {
    let dir;
    const put = (file, text, mode) => { mkdirSync(dirname(join(dir, file)), { recursive: true }); writeFileSync(join(dir, file), text); if (mode) chmodSync(join(dir, file), mode); };
    /** A build whose page asks for one script and one style. The real one empties its folder first. */
    const build = (name) => {
        rmSync(join(dir, 'next'), { recursive: true, force: true });
        put('next/index.html', `page ${name}\n`); put(`next/assets/gate-${name}.js`, 'js'); put(`next/assets/gate-${name}.css`, 'css');
    };
    const deploy = () => {
        rmSync(join(dir, 'repo/dist'), { recursive: true, force: true });
        return spawnSync('bash', [join(dir, 'repo/scripts/cf-deploy.sh')], { encoding: 'utf8', env: { ...process.env, PATH: `${join(dir, 'bin')}:${process.env.PATH}`, TMPDIR: join(dir, 'tmp'), JD_LAST_BUILD: join(dir, 'kept/last'), SITE_URL: 'https://site.test' } });
    };
    /** Every version that went up: its page, and its scripts and styles. */
    const versions = () => readdirSync(join(dir, 'up')).sort().map((n) => ({ page: readFileSync(join(dir, 'up', n, 'index.html'), 'utf8').trim(), files: readdirSync(join(dir, 'up', n, 'assets')).sort() }));

    beforeEach(() => {
        dir = mkdtempSync(join(tmpdir(), 'steps-'));
        for (const folder of ['tmp', 'up', 'repo/cf', 'repo/scripts']) mkdirSync(join(dir, folder), { recursive: true });
        put('repo/public/james-mock/james-j4.glb', 'x');
        for (const file of ['vercel.json', 'scripts/cf-deploy.sh']) cpSync(file, join(dir, 'repo', file));
        put('bin/npm', `#!/bin/bash\ncp -R '${join(dir, 'next')}' dist\n`, 0o755);
        put('bin/npx', `#!/bin/bash\nfrom=../dist; [ "$4" = --assets ] && from="$5"\ncp -R "$from" '${join(dir, 'up')}'/$(ls '${join(dir, 'up')}' | wc -l | tr -d ' ')\n`, 0o755);
        for (const tool of ['sleep', 'curl']) put(`bin/${tool}`, '#!/bin/bash\n', 0o755);
    });
    afterEach(() => rmSync(dir, { recursive: true, force: true }));

    it('puts the new files up under the old page first, and keeps the old ones under the new page', () => {
        build('one'); expect(deploy().status).toBe(0);
        build('two'); expect(deploy().status).toBe(0);
        const both = ['gate-one.css', 'gate-one.js', 'gate-two.css', 'gate-two.js'];
        expect(versions()).toEqual([{ page: 'page one', files: both.slice(0, 2) }, { page: 'page one', files: both }, { page: 'page two', files: both }]);
        // Two builds later the first one's files are gone.
        build('three'); expect(deploy().status).toBe(0);
        expect(versions().at(-1)).toEqual({ page: 'page three', files: ['gate-three.css', 'gate-three.js', 'gate-two.css', 'gate-two.js'] });
    });

    it('goes up in one step when only the words or the numbers changed', () => {
        build('one'); deploy(); deploy();
        expect(versions()).toHaveLength(2);
    });

    it('leaves the old page up when the new files do not answer', () => {
        build('one'); deploy();
        put('bin/curl', '#!/bin/bash\nexit 22\n', 0o755);
        build('two');
        const { status, stdout } = deploy();
        expect(status).toBe(1);
        expect(stdout).toContain('The old page stays up');
        expect(versions().at(-1).page).toBe('page one');
        expect(existsSync(join(dir, 'kept/last/assets/gate-one.js'))).toBe(true);
    });
});
