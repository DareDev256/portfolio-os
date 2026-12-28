import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ORDER } from '../js/gate/powers/moves.js';
import { IN_ROOM } from '../js/gate/powers/room.js';

const gate = resolve(process.cwd(), 'js/gate'), read = (file) => readFileSync(resolve(gate, file), 'utf8');
const list = (source, name) => [...source.match(new RegExp(`${name} = \\[([^\\]]*)\\]`))[1].matchAll(/'(\w+)'/g)].map(([, id]) => id);

describe('his powers', () => {
    it('every move is done in one place: in the room or on the stage', () => {
        expect([...IN_ROOM, ...list(read('powers/stage.js'), 'ON_STAGE')].sort()).toEqual([...ORDER].sort());
    });
    it('a tap knows the moves the room can do', () => {
        expect(list(read('index.js'), 'FLIPS')).toEqual(IN_ROOM);
    });
    it('he is the figure of this site everywhere, never the one in the TDots hoodie', () => {
        const all = readdirSync(resolve(gate, 'powers')).map((file) => read(`powers/${file}`)).join('\n');
        expect(all).toContain("james('james-j5'");
        expect(all).not.toContain('james-j4');
    });
});
