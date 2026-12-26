/* The morning job, run for real in a folder of its own: which numbers go out, in which order, and what the film finds. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { execFileSync, spawnSync } from 'node:child_process';
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

let dir;
const put = (file, text) => { mkdirSync(dirname(join(dir, file)), { recursive: true }); writeFileSync(join(dir, file), text); };
const has = (tool) => spawnSync('bash', ['-c', `command -v ${tool}`]).status === 0;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'morning-')); });
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('which jobs were on time', () => {
    const HOUR = 3600;
    const run = (jobs) => {
        put('data/unattended-jobs.json', JSON.stringify({ windowHours: 36, jobs: jobs.map(({ id, every }) => ({ id, label: id, source: id, every, log: join(dir, `${id}.log`) })) }));
        mkdirSync(join(dir, 'public/data'), { recursive: true });
        for (const { id, age } of jobs) {
            put(`${id}.log`, 'ran');
            const then = Date.now() / 1000 - age * HOUR;
            utimesSync(join(dir, `${id}.log`), then, then);
        }
        mkdirSync(join(dir, 'tools'), { recursive: true });
        cpSync('tools/build-activity.mjs', join(dir, 'tools/build-activity.mjs'));
        return spawnSync(process.execPath, [join(dir, 'tools/build-activity.mjs')], { encoding: 'utf8' });
    };

    it('gives a weekly job a week, and a daily job a day and a half', () => {
        run([{ id: 'fresh', every: 'day', age: 2 }, { id: 'late', every: 'day', age: 40 }, { id: 'sunday', every: 'week', age: 120 }, { id: 'gone', every: 'week', age: 300 }]);
        expect(JSON.parse(readFileSync(join(dir, 'public/data/activity.json'), 'utf8'))).toMatchObject({ jobsWatched: 4, ranInWindow: 1, onTime: 2 });
    });

    it('refuses a job that does not say how often it runs', () => {
        const { status, stderr } = run([{ id: 'who-knows', age: 1 }]);
        expect(status).not.toBe(0);
        expect(stderr).toContain('who-knows needs "every"');
        expect(existsSync(join(dir, 'public/data/activity.json'))).toBe(false);
    });

    it('has a period for every job on the list', () => {
        for (const { id, every } of JSON.parse(readFileSync('data/unattended-jobs.json', 'utf8')).jobs) expect(['day', 'week'], id).toContain(every);
    });
});

// Each of these runs the real script in a repository of its own: on a busy machine that takes more than the usual five seconds.
describe.runIf(['git', 'jq', 'bash'].every(has))('what goes out in the morning', { timeout: 30000 }, () => {
    const git = (...words) => execFileSync('git', ['-C', join(dir, 'repo'), '-c', 'user.name=t', '-c', 'user.email=t@example.com', ...words], { encoding: 'utf8' });
    const order = () => readFileSync(join(dir, 'order'), 'utf8').trim().split('\n');
    const note = (word) => `import { appendFileSync, writeFileSync } from 'node:fs';\nappendFileSync(${JSON.stringify(join(dir, 'order'))}, '${word}\\n');\n`;
    const film = 'public/data/agent-feed.json';

    beforeEach(() => {
        const say = `echo "$1" >> '${join(dir, 'order')}'`;
        for (const name of ['figures', 'passion-state', 'client-sites', 'activity', 'stations']) put(`repo/public/data/${name}.json`, '{"figures":{"stars":1},"sites":[],"events":[]}');
        for (const file of ['data/system-snapshot.json', film, 'public/assets/system/monitor/feed-agent.mp4', 'public/assets/system/monitor/feed-agent.jpg']) put(`repo/${file}`, '{}');
        put('repo/index.html', '<p></p>');
        put('repo/tools/build-figures.mjs', `${note('figures')}if (process.env.REFUSE) process.exit(1);\nwriteFileSync('public/data/figures.json', '{"figures":{"stars":2}}');\n`);
        put('repo/tools/build-activity.mjs', `${note('activity')}writeFileSync('public/data/activity.json', JSON.stringify({ generatedAt: new Date().toISOString(), onTime: 6, jobsWatched: 6, events: [] }));\n`);
        put('repo/tools/build-stations.mjs', note('stations'));
        put('repo/tools/deploy-committed.sh', `case "$(git log -1 --format=%s)" in *figures*) set -- 'numbers live';; *run*) set -- 'film live';; esac\n${say}\n`);
        put('repo/tools/record-agent-feed.sh', `set -- film\n${say}\n[ -n "$FILM_FAILS" ] && exit 3\necho '{"drift":[]}' > ${film}\n`);
        put('bin/npx', `#!/bin/bash\nset -- tests\n${say}\n`);
        chmodSync(join(dir, 'bin/npx'), 0o755);
        const script = readFileSync('tools/publish-live-data.sh', 'utf8');
        put('repo/tools/publish-live-data.sh', script.replace(/^REPO=.*$/m, `REPO='${join(dir, 'repo')}'`).replace(/^LOG=.*$/m, `LOG='${join(dir, 'log')}'`));
        execFileSync('git', ['init', '-q', '--bare', '-b', 'main', join(dir, 'origin.git')]);
        execFileSync('git', ['init', '-q', '-b', 'main', join(dir, 'repo')]);
        git('add', '-A');
        git('commit', '-qm', 'start');
        git('remote', 'add', 'origin', join(dir, 'origin.git'));
        git('push', '-q', '-u', 'origin', 'main');
    });
    // HOME is this folder too, so nothing here can reach the real alerts.
    const morning = (more = {}) => spawnSync('bash', [join(dir, 'repo/tools/publish-live-data.sh')], {
        encoding: 'utf8',
        env: { PATH: `${join(dir, 'bin')}:${process.env.PATH}`, HOME: dir, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com', ...more },
    });

    it('puts the numbers live first and films her against them after', () => {
        expect(morning().status).toBe(0);
        expect(order()).toEqual(['figures', 'activity', 'stations', 'tests', 'numbers live', 'film', 'film live']);
        expect(git('log', '--format=%an', 'origin/main').trim().split('\n')).toHaveLength(3);
    });

    it('keeps yesterday\'s film when today\'s fails, with the numbers live', () => {
        expect(morning({ FILM_FAILS: '1' }).status).toBe(0);
        expect(order().at(-1)).toBe('film');
        expect(git('show', `origin/main:${film}`)).toBe('{}');
        expect(git('show', 'origin/main:public/data/figures.json')).toContain('"stars":2');
    });

    it('sends nothing out when the numbers could not be read', () => {
        expect(morning({ REFUSE: '1' }).status).toBe(2);
        expect(order()).toEqual(['figures']);
        expect(git('log', '--format=%s', 'origin/main').trim()).toBe('start');
    });
});
