import { info, maxBytes, parseRpc } from './mcp.mjs';

const allowed = new Set(['https://chatgpt.com', 'https://grimorio-po.pages.dev']);
const methods = 'POST, OPTIONS';

function acceptsJson(accept) {
  const quality = new Map();
  for (const range of (accept ?? '*/*').toLowerCase().split(',')) {
    const type = range.split(';', 1)[0].trim();
    const q = Number(range.match(/;\s*q\s*=\s*([^;]*)/)?.[1] ?? 1);
    if (q >= 0 && q <= 1) quality.set(type, Math.max(quality.get(type) ?? 0, q));
  }
  return (quality.get('application/json') ?? quality.get('application/*') ?? quality.get('*/*') ?? 0) > 0;
}

async function readSmallBody(request) {
  if (Number(request.headers.get('Content-Length')) > maxBytes) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  let bytes = 0, text = '';
  const decoder = new TextDecoder('utf-8', { fatal: true });
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    bytes += value.byteLength;
    if (bytes > maxBytes) {
      await reader.cancel();
      return null;
    }
    text += decoder.decode(value, {stream:true});
  }
}

export async function handle(request) {
  const url = new URL(request.url);
  const { headers, method } = request;
  const origin = headers.get('Origin');
  const responseHeaders = { 'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff', 'Vary':'Origin' };
  const blank = (status, extra) => new Response(null, {status, headers: {...responseHeaders, ...extra}});
  const json = (body, status=200) => Response.json(body, {status, headers: responseHeaders});
  if (origin !== null) {
    if (origin !== url.origin && !allowed.has(origin)) return blank(403);
    responseHeaders['Access-Control-Allow-Origin'] = origin;
  }
  if (method === 'GET' && (url.pathname === '/' || url.pathname === '/health'))
    return json({ ...info, transport: 'Streamable HTTP', endpoint: '/mcp', app: 'https://grimorio-po.pages.dev/' });
  if (!['/mcp','/api/mcp'].includes(url.pathname)) return blank(404);
  if (method === 'OPTIONS') return blank(204, {
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers':'Content-Type, Accept, MCP-Protocol-Version, Mcp-Method, Mcp-Name'
  });
  if (method !== 'POST') return blank(405, {Allow: methods});
  const type = headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') return blank(415);
  if (!acceptsJson(headers.get('Accept'))) return blank(406);
  let body;
  try { body = await readSmallBody(request); } catch { return blank(400); }
  if (body === null) return blank(413);
  const reply = parseRpc(body, headers);
  if (!reply) return blank(202);
  return json(reply, reply.error ? (reply.error.code === -32601 ? 404 : 400) : 200);
}

export default {
  fetch(request, env) {
    if (env?.ASSETS && request.method === 'GET' && new URL(request.url).pathname === '/')
      return env.ASSETS.fetch(request);
    return handle(request);
  }
};
