// Web Worker de módulo. Apenas a biblioteca e os pesos são obtidos pela rede.
// Para interromper o carregamento ou a geração, a página pode terminar o worker.
const MODELS = new Map([
  ['qwen06', 'onnx-community/Qwen3-0.6B-ONNX'],
  ['qwen17', 'onnx-community/Qwen3-1.7B-ONNX']
]);
const CONTEXT = 4096, OUTPUT = 384;
let active, busy = false;

async function backend() {
  try {
    const adapter = await self.navigator.gpu?.requestAdapter();
    if (adapter?.features.has('shader-f16')) return { device: 'webgpu', dtype: 'q4f16' };
  } catch { /* WebGPU pode estar desativado pelo navegador. */ }
  return { device: 'wasm', dtype: 'q8' };
}

function prepare(messages) {
  if (!Array.isArray(messages) || messages.at(-1)?.role !== 'user') return null;
  let size = 0;
  for (const [i,m] of messages.entries()) {
    if (!m || typeof m.content !== 'string' || !m.content.trim() ||
        !['user','assistant','system'].includes(m.role) || (i && m.role === 'system')) return null;
    size += m.content.length;
    if (size > 200000 || i >= 200) return null;
  }
  // Conservar o texto do utilizador sem permitir a introdução de marcadores ChatML.
  const clean = text => text.replaceAll('<|', '<\u200b|');
  const system = messages[0].role === 'system' ? messages[0].content : 'Responde em português de Portugal.';
  const history = messages.slice(messages[0].role === 'system' ? 1 : 0);
  const encode = ({role,content}) => '<|im_start|>'+role+'\n'+clean(content)+'<|im_end|>\n';
  // Formato de chat Qwen3 para enable_thinking=false, sem ferramentas.
  const prefix = encode({role:'system',content:system});
  const suffix = '<|im_start|>assistant\n<think>\n\n</think>\n\n';
  return {history, encode, prefix, suffix};
}

function context(tokenizer, {history, encode, prefix, suffix}) {
  // Retirar turnos antigos inteiros, sem cortar código nem o guião do modo.
  let start = Math.max(0, history.length - 13);
  while (start < history.length) {
    if (history[start].role !== 'user') { start++; continue; }
    const prompt = prefix + history.slice(start).map(encode).join('') + suffix;
    const inputs = tokenizer(prompt, {add_special_tokens:false});
    if (inputs.input_ids.dims[1] + OUTPUT <= CONTEXT) return {inputs, shortened: start > 0};
    start++;
  }
  return null;
}

function progressReporter(device) {
  let last = -1;
  return event => {
    if (!event.file?.endsWith('.onnx')) return;
    if (event.status === 'progress' && Number.isFinite(event.progress)) {
      const percent = Math.max(0,Math.min(100,Math.floor(event.progress)));
      if (percent <= last) return;
      last = percent;
      self.postMessage({status:'A carregar o modelo ('+device+')…',progress:percent});
    } else if (event.status === 'done') {
      self.postMessage({status:'A preparar o modelo no dispositivo…'});
    }
  };
}

function answerStream() {
  let raw = '', sent = '';
  const clean = () => raw.replace(/<think>[\s\S]*?(?:<\/think>|$)/gi,'')
    .replace(/<\|[^>]*(?:\|>|$)|<\/think>/gi,'').trimStart();
  function append(piece) {
    raw += piece;
    // Reter marcas incompletas só durante a geração, para não cortar «i < n» no fim.
    const visible = clean().replace(/<[^>\n]{0,40}$/,'');
    if (visible.length > sent.length && visible.startsWith(sent)) {
      self.postMessage({delta:visible.slice(sent.length)});
      sent = visible;
    }
  }
  return {append, text:()=>clean().trimEnd()};
}

self.onmessage = async ({data}) => {
  if (busy) return self.postMessage({error:'Aguarda que a resposta anterior termine.'});
  const id = MODELS.get(data?.model);
  const chat = prepare(data?.messages);
  if (!id || !chat) return self.postMessage({error:'Escolhe um modelo válido e envia uma pergunta curta.'});
  busy = true;
  let phase = 'load';
  try {
    if (active?.id !== id) {
      if (active?.model) await active.model.dispose();
      active = null;
      self.postMessage({status:'A preparar a IA local…'});
      const { AutoTokenizer, AutoModelForCausalLM, TextStreamer, env } =
        await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1');
      env.allowLocalModels = false;
      if (env.backends?.onnx?.wasm) env.backends.onnx.wasm.numThreads = 1;
      const options = await backend();
      const tokenizer = await AutoTokenizer.from_pretrained(id);
      active = {id, tokenizer, options, AutoModelForCausalLM, TextStreamer};
    }
    const {tokenizer,options,AutoModelForCausalLM,TextStreamer} = active;
    const input = context(tokenizer,chat);
    if (!input) return self.postMessage({error:'A pergunta e o guião excedem o limite local. Encurta o texto ou envia apenas o excerto relevante.'});
    const label = options.device === 'webgpu' ? 'WebGPU' : 'CPU';
    if (!active.model) {
      self.postMessage({status:'A carregar o modelo ('+label+')…'});
      active.model = await AutoModelForCausalLM.from_pretrained(id, {
        ...options, progress_callback:progressReporter(label)
      });
    }
    phase = 'generate';
    self.postMessage({status:input.shortened ? 'A responder com os turnos mais recentes…' : 'A responder neste dispositivo ('+label+')…'});
    const answer = answerStream();
    const streamer = new TextStreamer(tokenizer, {
      skip_prompt:true, skip_special_tokens:false, callback_function:answer.append
    });
    await active.model.generate({
      input_ids:input.inputs.input_ids, attention_mask:input.inputs.attention_mask,
      max_new_tokens:OUTPUT, do_sample:true, temperature:0.7, top_p:0.8, top_k:20,
      repetition_penalty:1.05, streamer
    });
    const text = answer.text();
    self.postMessage(text ? {done:true,text} : {error:'O modelo não devolveu uma resposta. Tenta uma pergunta mais curta.'});
  } catch {
    // Não devolver exceções da biblioteca, que podem conter conteúdo da conversa.
    const advice = data.model === 'qwen17' ? ' Experimenta o modelo de 0,6 B.' : ' Experimenta fechar outros separadores.';
    self.postMessage({error: (phase === 'load'
      ? 'Não foi possível carregar o modelo. Verifica a ligação e a memória disponível.'
      : 'O dispositivo não conseguiu gerar a resposta.') + advice});
  } finally { busy = false; }
};
