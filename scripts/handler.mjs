// O ficheiro de distribuição junta os guiões de modos.js a este módulo.
const site = 'https://grimorio-po.pages.dev';
const modelIds = Object.freeze({
  mistral: '@cf/mistralai/mistral-small-3.1-24b-instruct',
  gemma: '@cf/google/gemma-4-26b-a4b-it'
});
const byteLimit = 80 * 1024;
const burst = 8;
const secureHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin'
};
const answer = (body, status = 200, extra = {}) => Response.json(body, { status, headers: { ...secureHeaders, ...extra } });
const fail = (status, error, extra) => answer({ error }, status, extra);
const exact = (obj, keys) => obj !== null && typeof obj === 'object' && !Array.isArray(obj) &&
  Object.keys(obj).length === keys.length && keys.every(k => Object.hasOwn(obj, k));

async function readJson(request) {
  if (Number(request.headers.get('Content-Length')) > byteLimit) throw new RangeError();
  if (!request.body) throw new SyntaxError();
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let raw = '', size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return JSON.parse(raw + decoder.decode());
      size += value.byteLength;
      if (size > byteLimit) {
        await reader.cancel().catch(() => {});
        throw new RangeError();
      }
      raw += decoder.decode(value, { stream: true });
    }
  } finally { reader.releaseLock(); }
}

function valid(input) {
  if (!exact(input, ['model', 'mode', 'messages'])) return false;
  const { model, mode, messages } = input;
  if (typeof model !== 'string' || !Object.hasOwn(modelIds, model) ||
      typeof mode !== 'string' || !Object.hasOwn(instrucoes, mode)) return false;
  if (!Array.isArray(messages) || messages.length > 7 || messages.length % 2 !== 1) return false;
  let total = 0;
  return messages.every((msg, i) => {
    if (!exact(msg, ['role', 'content']) || msg.role !== (i % 2 ? 'assistant' : 'user') ||
        typeof msg.content !== 'string' || !msg.content.trim() || msg.content.length > 6000) return false;
    total += msg.content.length;
    return total <= 12000;
  });
}

// Contador aproximado por minuto e por centro de dados. A cache não contém
// mensagens nem endereços de rede em claro. O limite do plano continua a aplicar-se.
const updating = new Set();
async function throttle(request) {
  const ip = request.headers.get('CF-Connecting-IP');
  if (!ip || !globalThis.caches) return null;
  const now = Date.now();
  const minute = Math.floor(now / 60000);
  const bytes = new TextEncoder().encode(minute + '|' + ip);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const tag = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
  // A leitura e a escrita não são atómicas. Evita sobreposições nesta instância.
  if (updating.has(tag)) return 1;
  updating.add(tag);
  try {
    const key = new Request(site + '/_quota/' + tag);
    const cache = await caches.open('grimorio-chat-v1');
    const previous = await cache.match(key);
    let count = 0;
    if (previous !== undefined) {
      if (previous.status !== 200) return null;
      const text = await previous.text();
      count = Number(text);
      if (!Number.isInteger(count) || count < 1 || count > burst || String(count) !== text) return null;
    }
    if (count >= burst) return 60 - Math.floor(now / 1000) % 60;
    await cache.put(key, new Response(String(count + 1), { headers: { 'Cache-Control': 'public, max-age=60' } }));
    return 0;
  } finally { updating.delete(tag); }
}

function publicText(result) {
  // Gemma usa Chat Completions. O formato nativo de Mistral contém response.
  let value = result?.choices?.[0]?.message?.content ?? result?.response;
  if (Array.isArray(value)) value = value.filter(p => p?.type === 'text' && typeof p.text === 'string').map(p => p.text).join('');
  if (typeof value !== 'string') return '';
  // Não apresentar canais de raciocínio, mesmo quando o modelo os emite por engano.
  return value.replace(/<\|channel>[\s\S]*?(?:<channel\|>|$)/gi, '')
    .replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '')
    .replace(/^[\s\S]*(?:<channel\|>|<\/think>)/i, '')
    .replace(/<turn\|>\s*$/i, '').trim();
}

function inferenceError(error) {
  const detail = [error?.status, error?.httpStatus, error?.code, error?.internalCode,
    error?.message, typeof error === 'string' ? error : ''].join(' ');
  if (/\b3036\b|daily (?:free )?(?:allocation|quota|limit)|neurons|quota exceeded/i.test(detail))
    return fail(429, 'A quota diária gratuita de IA foi esgotada. Podes copiar a mensagem ou voltar após as 00h00 UTC.');
  if (/\b(?:429|3040)\b|rate[ _-]?limit|too many requests|capacity|quota/i.test(detail))
    return fail(429, 'O serviço de IA está ocupado. Tenta novamente dentro de um minuto.', { 'Retry-After': '60' });
  if (/\b(?:408|3007|3008)\b|timed? ?out|timeout/i.test(detail))
    return fail(504, 'Demorou demasiado tempo. Tenta novamente com uma pergunta mais curta.');
  return fail(502, 'Não foi possível obter uma resposta. Tenta outro modelo ou copia a mensagem.');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== '/api/chat') return env.ASSETS.fetch(request);
    const origin = request.headers.get('Origin');
    const source = request.headers.get('Sec-Fetch-Site');
    if (url.origin !== site || (origin !== null && origin !== site) ||
        (request.method === 'POST' && (origin !== site || (source && source !== 'same-origin'))))
      return fail(403, 'Abre o Grimório no endereço oficial para conversar.');
    const available = !!env.AI && typeof env.AI.run === 'function';
    if (request.method === 'GET') return answer({ available });
    if (request.method !== 'POST') return fail(405, 'Método indisponível.', { Allow: 'GET, POST' });
    if (!available) return fail(503, 'A conversa nesta página ainda não está disponível. Podes copiar a mensagem.');
    if (request.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
      return fail(415, 'É necessário enviar dados em JSON.');
    let data;
    try { data = await readJson(request); } catch (error) {
      return error instanceof RangeError ? fail(413, 'O pedido é demasiado longo.') : fail(400, 'O pedido não é válido.');
    }
    if (!valid(data)) return fail(400, 'Verifica o modelo, o modo e as mensagens. Usa até 6 000 caracteres por mensagem e 12 000 na conversa enviada.');
    const retry = await throttle(request).catch(() => null);
    if (retry === null) return fail(503, 'Não foi possível verificar o limite de pedidos. Tenta novamente mais tarde ou usa um modelo local.');
    if (retry) return fail(429, 'Foram enviados vários pedidos seguidos. Aguarda um pouco antes de voltar a tentar.', { 'Retry-After': String(retry) });
    const { model, mode, messages } = data;
    const input = {
      messages: [{ role: 'system', content: instrucoes[mode] }, ...messages],
      stream: false,
      temperature: 0.3,
      ...(model === 'gemma'
        ? { max_completion_tokens: 1024, chat_template_kwargs: { enable_thinking: false } }
        : { max_tokens: 1024 })
    };
    try {
      const result = await env.AI.run(modelIds[model], input);
      if (result?.error) return inferenceError(result.error);
      if (result?.errors?.length) return inferenceError(result.errors[0]);
      const text = publicText(result);
      if (!text) return fail(502, 'O modelo não devolveu texto. Tenta uma pergunta mais curta ou escolhe outro modelo.');
      return answer({ text });
    } catch (error) { return inferenceError(error); }
  }
};
