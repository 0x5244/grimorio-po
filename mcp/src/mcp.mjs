import { modos, tools, prompts, guiao } from './catalogo.mjs';

const identity = { name: 'grimorio-po', title: 'Grimório PO', version: '0.1.2' };
export const info = {
  ...identity,
  icons: [{ src: 'https://grimorio-po-mcp.vercel.app/socrates.png', mimeType: 'image/png', sizes: ['256x256'] }]
};
export const versions = ['2026-07-28', '2025-11-25', '2025-06-18', '2025-03-26'];
const capabilities = { tools: {}, prompts: {} };
const namespace = 'io.modelcontextprotocol/';
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const empty = args => object(args) && !Object.keys(args).length;
const validId = id => typeof id === 'string' || Number.isSafeInteger(id);
const content = text => ({ type: 'text', text });
export const maxBytes = 32768;

function fail(id, code, message, data) {
  return { jsonrpc: '2.0', ...(validId(id) ? { id } : {}), error: { code, message, ...(data ? {data} : {}) } };
}

function headerName(value) {
  if (!value?.startsWith('=?base64?') || !value.endsWith('?=')) return value;
  try {
    const binary = atob(value.slice(9, -2));
    return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, c => c.charCodeAt(0)));
  } catch { return null; }
}

// Um pedido é independente de todos os anteriores. O servidor só devolve texto estático.
export function dispatch(message, headers) {
  if (!object(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string' ||
      ('id' in message && !validId(message.id)) || 'result' in message || 'error' in message)
    return fail(message?.id, -32600, 'Pedido inválido.');
  const { id, method, params = {} } = message;
  const invalid = () => fail(id, -32602, 'Parâmetros inválidos.');
  if (!object(params) || ('_meta' in params && !object(params._meta))) return invalid();
  const version = params._meta?.[namespace + 'protocolVersion'];
  if (version !== undefined && typeof version !== 'string') return invalid();
  const header = headers?.get('MCP-Protocol-Version');
  const current = version === versions[0] || header === versions[0] || method === 'server/discover';
  const named = method === 'tools/call' || method === 'prompts/get';
  if (headers && ((current && (!header || !version)) || (version && header !== version) ||
      ((current || headers.has('Mcp-Method')) && headers.get('Mcp-Method') !== method) ||
      (named && (current || headers.has('Mcp-Name')) && headerName(headers.get('Mcp-Name')) !== params.name) ||
      (!named && headers.has('Mcp-Name'))))
    return fail(id, -32020, 'Cabeçalhos MCP inválidos ou incoerentes.');
  const requested = version ?? header;
  if (requested != null && !versions.includes(requested))
    return fail(id, -32022, 'Versão MCP incompatível.', { supported: versions, requested: String(requested).slice(0, 40) });
  if (id === undefined) return null;
  if (current && (version !== versions[0] || !object(params._meta?.[namespace + 'clientCapabilities']))) return invalid();
  const ok = result => ({ jsonrpc: '2.0', id, result: { ...(current ? {resultType:'complete', _meta: { [namespace+'serverInfo']: info }} : {}), ...result } });
  const { name, arguments: args = {} } = params;
  switch (method) {
    case 'initialize':
      if (current) break;
      if (typeof params.protocolVersion !== 'string') return invalid();
      const protocolVersion = versions.slice(1).includes(params.protocolVersion) ? params.protocolVersion : versions[1];
      return ok({ protocolVersion, capabilities, serverInfo: protocolVersion === '2025-11-25' ? info : identity });
    case 'server/discover':
      return ok({ supportedVersions: versions, capabilities });
    case 'ping': return ok({});
    case 'tools/list': return ok({tools});
    case 'prompts/list': return ok({prompts});
    case 'prompts/get': {
      const text = guiao(name);
      if (!text || !empty(args)) return invalid();
      return ok({ description: modos.find(m => m.modo === name).objetivo,
        messages: [{ role: 'user', content: content(text) }] });
    }
    case 'tools/call': {
      if (!tools.some(t => t.name === name)) return invalid();
      if (name === 'listar_modos' && empty(args)) {
        const catalog = { modos };
        return ok({ content: [content(JSON.stringify(catalog))], structuredContent: catalog, isError: false });
      }
      if (name === 'obter_tutor' && object(args) && Object.keys(args).length === 1 && guiao(args.modo))
        return ok({ content: [content(guiao(args.modo))], isError: false });
      return ok({content: [content('Usa listar_modos sem argumentos ou obter_tutor apenas com um identificador de modo válido.')], isError: true});
    }
  }
  return fail(id, -32601, 'Método desconhecido.');
}

export function parseRpc(raw, headers) {
  let message;
  try { message = JSON.parse(raw); } catch { return fail(undefined, -32700, 'JSON inválido.'); }
  return dispatch(message, headers);
}
