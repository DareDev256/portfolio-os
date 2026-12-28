#!/usr/bin/env node
// What the filmed run said about each of its three numbers, as {"drift": [...], "said": {name: [on the page, at the source]}}.
//   node tools/read-verdicts.mjs <the session's words, spaces taken out>
// She words her answer a little differently every morning, so only the name, the verdict and the two numbers are read.
// A verdict that is missing stops it: the page would say "All three matched" about a number nobody read.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const NAMES = { stars: 'stars', forks: 'forks', pypiversion: 'pypiVersion' };
export function verdicts(text) {
    const drift = [], said = {}, found = {};
    const lines = text.replace(/\s+/g, '').matchAll(/(stars|forks|pypi(?:version)?)[*:—–-]+(MATCH|DRIFT)[^0-9]{0,60}([0-9][0-9.]*[0-9]|[0-9])[^0-9]{1,60}([0-9][0-9.]*[0-9]|[0-9])/gi);
    // The screen is drawn many times over: the last time counts.
    for (const [, name, verdict, here, there] of lines) found[NAMES[name.toLowerCase()] ?? 'pypiVersion'] = [verdict.toUpperCase(), here, there];
    for (const name of Object.values(NAMES)) {
        if (!found[name]) throw new Error(`no verdict on ${name}`);
        const [verdict, here, there] = found[name];
        if ((verdict === 'MATCH') !== (here === there)) throw new Error(`${name}: ${verdict} with ${here} and ${there}`);
        if (verdict === 'DRIFT') drift.push(name);
        said[name] = [here, there];
    }
    return { drift, said };
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
    try { console.log(JSON.stringify(verdicts(readFileSync(process.argv[2], 'utf8')))); }
    catch (error) { console.error(`read-verdicts: ${error.message}`); process.exit(1); }
}
