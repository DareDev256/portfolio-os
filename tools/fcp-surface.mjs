// The tool and operation counts as the published package states them. null = do not publish.
export function readFcpSurface(description) {
    if (typeof description !== 'string') return null;
    const lead = description.match(/(\d+) grouped tools, (\d+) operations/);
    const list = description.match(/## All (\d+) Operations/);
    if (!lead || !list || lead[2] !== list[1]) return null;
    return { tools: Number(lead[1]), ops: Number(lead[2]) };
}
