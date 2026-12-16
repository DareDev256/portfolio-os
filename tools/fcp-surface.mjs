// The tool and operation counts as the published package states them. null = do not publish.
export function readFcpSurface(description) {
    if (typeof description !== 'string') return null;
    const lead = description.match(/(\d+) grouped tools, (\d+) operations/);
    // Every other "all N operations" must agree. The "## All N Operations" heading moved to docs/TOOLS.md in 0.40,
    // so the README's prose mentions count too.
    const rest = [...description.matchAll(/\ball (\d+) operations\b/gi)].map((m) => m[1]);
    if (!lead || !rest.length || rest.some((n) => n !== lead[2])) return null;
    return { tools: Number(lead[1]), ops: Number(lead[2]) };
}
