/* What the filmed run said, read from its words. It words them differently every morning. */
import { describe, expect, it } from 'vitest';
import { verdicts } from '../tools/read-verdicts.mjs';

const PROMPT = 'Then finish with one line per figure saying MATCH or DRIFT with both numbers. ';
describe('the words of the filmed run', () => {
    it('reads them as she wrote them on 26 and on 27 December', () => {
        const said = { stars: ['199', '199'], forks: ['36', '36'], pypiVersion: ['0.53.0', '0.53.0'] };
        expect(verdicts(`${PROMPT}stars: MATCH. jamesdare.com says 199, GitHub says 199. forks: MATCH. jamesdare.com says 36, GitHub says 36. pypiVersion: MATCH. jamesdare.com says 0.53.0, PyPI says 0.53.0.`)).toEqual({ drift: [], said });
        expect(verdicts(`${PROMPT}- Stars: MATCH. jamesdare.com shows 199, and GitHub shows 199.\n- Forks: MATCH. jamesdare.com shows 36, and GitHub shows 36.\n- PyPI version: MATCH. jamesdare.com shows 0.53.0, and PyPI's latest is 0.53.0.`)).toEqual({ drift: [], said });
    });
    it('sees a number that is behind, with a capital letter too', () => {
        const { drift, said } = verdicts('Stars: DRIFT. jamesdare.com shows 198, and GitHub shows 199. Forks: MATCH (36 and 36). PyPI version: MATCH. 0.53.0, 0.53.0.');
        expect(drift).toEqual(['stars']);
        expect(said.stars).toEqual(['198', '199']);
    });
    it('stops when a verdict is missing or does not fit its numbers', () => {
        expect(() => verdicts('Stars: MATCH. 199, 199. Forks: MATCH. 36, 36.')).toThrow('no verdict on pypiVersion');
        expect(() => verdicts('Stars: MATCH. 198, 199. Forks: MATCH. 36, 36. PyPI: MATCH. 1.0, 1.0')).toThrow('stars: MATCH with 198 and 199');
    });
});
