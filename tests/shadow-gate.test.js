import { describe, expect, it } from 'vitest';
import { TABS, SETTINGS_SCENES, tabId, wrapIndex, swipeDirection, windowPose, spring, frameBudget, activityRows, relativeAge } from '../js/gate/logic.js';
import { CREW_CAST, CREW_ROLES, INSPIRATION, PROJECTS, WORK_PROJECTS } from '../js/gate/content.js';
import { GATES } from '../js/studio/slates.js';
import { SHIPS } from '../js/studio/ships.js';
import { existsSync } from 'node:fs';

describe('Shadow Gate navigation', () => {
    it('shows five tabs and resolves the hidden destinations from old links', () => {
        expect(TABS.map(([id]) => id)).toEqual([
            'home', 'work', 'crew', 'contact', 'build',
        ]);
        expect(SETTINGS_SCENES.map(([id]) => id)).toEqual(['style', 'moves', 'photo', 'on-set', 'computer']);
        expect(['#photo', '#computer', '#passion', '#work', 'On Set', '#onset', '#style', '#/moves', 'BUILD', '#unknown'].map(tabId))
            .toEqual(['photo', 'computer', 'passion', 'work', 'on-set', 'on-set', 'style', 'moves', 'build', 'home']);
    });

    it('wraps in either direction and distinguishes horizontal swipes', () => {
        expect(wrapIndex(-1, 8)).toBe(7);
        expect(wrapIndex(8, 8)).toBe(0);
        expect(wrapIndex(2, 0)).toBe(0);
        expect([swipeDirection(-85, 20), swipeDirection(96, 26), swipeDirection(80, 71), swipeDirection(12, 0)])
            .toEqual([1, -1, 0, 0]);
    });

    it('exposes every cleared gate and recent ship with checked-in art and a link', () => {
        expect(PROJECTS.map((project) => project.id)).toEqual(
            [...GATES, ...SHIPS, { id: 'gold' }].map((project) => project.id),
        );
        for (const { link, art } of PROJECTS) {
            expect(link.href).toMatch(/^(https:\/\/|\/)/);
            expect(existsSync(`public${art}`), art).toBe(true);
        }
    });

    it('places the inspiration art at the throne outside the Work reel', () => {
        expect(WORK_PROJECTS.some(({ art }) => art === INSPIRATION.art)).toBe(false);
        expect(existsSync(`public${INSPIRATION.art}`)).toBe(true);
        expect(INSPIRATION.line).toBe('One mind, many bodies.');
    });

    it('lists the Crew by role and matches each card to a stage character', () => {
        expect(CREW_CAST).toEqual(['pi.exe', 'Shadowbot I', 'Shadowbot II', 'Helper bot', 'Rogue'].map((name) => ({ name })));
        expect(CREW_ROLES).toEqual([
            { name: 'Orchestrator', job: 'Plans the work and coordinates hand-offs', actor: 3 },
            { name: 'Builder', job: 'Implements the changes and runs the checks', actor: 1 },
            { name: 'Second opinion', job: 'Reviews decisions and surfaces alternatives', actor: 2 },
            { name: 'Local runner', job: 'Runs tasks on the local machine', actor: 0 },
            { name: 'Dark Shadow', job: 'Imagines the wild option and tries to break the work', actor: 4 },
        ]);
    });
});

describe('Shadow Gate window', () => {
    it('gives Work and Computer large screens and clears the phone HUD', () => {
        const home = windowPose('home', 1584, 990);
        const work = windowPose('work', 1584, 990);
        expect(work[0]).toBeGreaterThan(792);
        expect(windowPose('computer', 1584, 990)[0]).toBeGreaterThan(792);
        expect(work[2]).toBeGreaterThan(home[2]);
        expect(work[3]).toBeGreaterThan(home[3]);
        for (const [tab] of [...TABS, ...SETTINGS_SCENES]) {
            const [x, y, w, h, turn] = windowPose(tab, 390, 844);
            expect(x).toBe(195);
            expect(turn).toBe(0);
            expect(x - w / 2).toBeGreaterThanOrEqual(10);
            expect(y - h / 2).toBeGreaterThan(112);
            expect(y + h / 2).toBeLessThan(750);
        }
    });

    it('drops effects after a sustained slow second, and keeps the downgrade after a pause', () => {
        const budget = frameBudget();
        for (let i = 0; i < 80; i++) budget.sample(16);
        budget.sample(90);
        expect(budget.low).toBe(false);
        budget.reset();
        for (let i = 0; i < 39; i++) budget.sample(25);
        expect(budget.low).toBe(false);
        budget.sample(25);
        expect(budget.average).toBe(25);
        expect(budget.low).toBe(true);
        budget.reset();
        expect(budget.low).toBe(true);
    });

    it('springs in either direction and can retarget in flight', () => {
        const channel = { value: 220, velocity: 0 };
        const opening = spring(channel, 600, 1 / 60);
        expect(opening).toBeGreaterThan(220);
        expect(opening).toBeLessThan(600);
        expect(channel.velocity).toBeGreaterThan(0);
        for (let i = 0; i < 100; i++) spring(channel, 220, 1 / 60);
        expect(channel).toEqual({ value: 220, velocity: 0 });
    });
});

describe('Shadow Gate latest activity', () => {
    const latest = { task: 'Recorded task', recordedAt: '2026-12-09T14:42:19Z' };
    const recent = { events: [
        { label: 'Older scheduled job', at: '2026-12-09T13:00:06Z' },
        { label: 'Newer scheduled job', at: '2026-12-09T14:15:28Z' },
        { label: 'Date unavailable' },
    ] };
    it('uses the singleton feed and time-stamped activity without making up rows', () => {
        expect(activityRows(latest, recent).map((row) => row.text)).toEqual([
            'Recorded task', 'Newer scheduled job', 'Older scheduled job',
        ]);
        expect(activityRows(null, null)).toEqual([]);
    });

    it('handles future feeds, retaining the newest occurrence of a task', () => {
        const older = { ...latest, recordedAt: '2026-12-08T11:00:00Z' };
        expect(activityRows({ events: [older, latest] }, null)).toEqual([{ at: latest.recordedAt, text: latest.task }]);
        expect(relativeAge(latest.recordedAt, Date.parse('2026-12-14T14:42:19Z'))).toBe('5d ago');
    });
});
