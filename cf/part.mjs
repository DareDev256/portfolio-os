/** Safari plays a film only from a host that answers for the part it asks for, and static assets always answer with the
 *  whole file. So the part is cut here. Everything else about the answer stays as it was. */
export async function part(whole, request) {
  if (whole.status !== 200) return whole;
  const headers = new Headers(whole.headers);
  headers.set('accept-ranges', 'bytes');
  const asked = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  const since = request.headers.get('if-range');
  if (!asked || (!asked[1] && !asked[2]) || (since && since !== headers.get('etag'))) return new Response(whole.body, { headers });
  const film = await whole.arrayBuffer(), size = film.byteLength;
  const from = asked[1] ? Number(asked[1]) : Math.max(0, size - Number(asked[2]));
  const to = asked[1] && asked[2] ? Math.min(Number(asked[2]), size - 1) : size - 1;
  if (from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${size}` } });
  headers.set('content-range', `bytes ${from}-${to}/${size}`);
  headers.set('content-length', String(to - from + 1));
  return new Response(film.slice(from, to + 1), { status: 206, headers });
}
