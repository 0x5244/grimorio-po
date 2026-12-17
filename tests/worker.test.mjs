import { afterEach, beforeEach, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import worker from '../web/_worker.js';

const site = 'https://grimorio-po.pages.dev';
const resource = site + '/api/chat';
const ref = await readFile(new URL('../web/modos.js', import.meta.url), 'utf8');
const modes = JSON.parse(ref.slice('const instrucoes = '.length).trimEnd().slice(0, -1));
const sample = { mode: 'socrates-digital', model: 'gemma', messages: [{ role: 'user', content: 'O que significa o encapsulamento?' }] };
const providers = {
  gemma: '@cf/google/gemma-4-26b-a4b-it',
  mistral: '@cf/mistralai/mistral-small-3.1-24b-instruct'
};
const oldCaches = globalThis.caches;
beforeEach(() => {
  globalThis.caches = {open:async()=>({match:async()=>undefined, put:async()=>{}})};
});
afterEach(() => {
  if(oldCaches === undefined) delete globalThis.caches;
  else globalThis.caches = oldCaches;
});
const chat = (body=sample, run=async()=>({response:'texto'}), extra={}, path=resource) =>
  worker.fetch(new Request(path, { method:'POST', headers:{ 'Content-Type':'application/json; charset=utf-8', Origin:site, 'CF-Connecting-IP':'192.0.2.1', ...extra },
    body: typeof body === 'string' || body instanceof Uint8Array ? body : JSON.stringify(body) }), {AI:{run}});
async function rejectAt(reply, status) {
  const res = await reply;
  assert.equal(res.status, status);
  const json = await res.json();
  assert.deepEqual(Object.keys(json),['error']);
  assert.ok(json.error);
  assert.doesNotMatch(json.error, /SEGREDO/);
  assert.match(res.headers.get('Cache-Control'), /no-store/);
}

test('distribuição com referência original e rota exclusiva',async()=>{
  const deployed = await readFile(new URL('../web/_worker.js',import.meta.url),'utf8');
  assert.equal(deployed, ref+'\n'+await readFile(new URL('../scripts/handler.mjs',import.meta.url),'utf8'));
  assert.deepEqual(JSON.parse(await readFile(new URL('../web/_routes.json',import.meta.url),'utf8')), {version:1,include:['/api/chat'],exclude:[]});
});

test('GET verifica configuração sem inferência e outros caminhos recebem conteúdo estático', async()=>{
  const unbound = await worker.fetch(new Request(resource),{});
  assert.deepEqual(await unbound.json(),{available:false});
  const ready = await worker.fetch(new Request(resource),{AI:{run(){throw Error()}}});
  assert.deepEqual(await ready.json(),{available:true});
  await rejectAt(worker.fetch(new Request(resource,{method:'POST',headers:{Origin:site}}),{}),503);
  const asset = await worker.fetch(new Request(site+'/app.js'),{ASSETS:{fetch:req=>new Response(req.url)}});
  assert.equal(await asset.text(),site+'/app.js');
});

test('dois modelos e seis guiões, parâmetros, conversa e texto público', async()=>{
  let count=0;
  for (const model of Object.keys(providers)) for (const mode of Object.keys(modes)) {
    const messages = [...sample.messages,{role:'assistant',content:'Um conceito.'},{role:'user',content:'Mostra um caso.'}];
    const reply = await chat({model,mode,messages},async (id,input)=>{
      count++;
      assert.equal(id,providers[model]);
      assert.deepEqual(input.messages,[{role:'system',content:modes[mode]},...messages]);
      assert.equal(input.stream,false);
      if (model === 'gemma') {
        assert.equal(input.max_completion_tokens,1024);
        assert.equal(input.chat_template_kwargs.enable_thinking,false);
        return {choices:[{message:{reasoning_content:'SEGREDO',content:'<|channel>thought\nSEGREDO<channel|> Resposta. <turn|>'}}]};
      }
      assert.equal(input.max_tokens,1024);
      return {response:'Resposta.',usage:{total_tokens:88}};
    });
    assert.equal(reply.status,200);
    assert.deepEqual(await reply.json(),{text:'Resposta.'});
    assert.match(reply.headers.get('Cache-Control'),/no-store/);
  }
  assert.equal(count,12);
});

test('origem de produção obrigatória em POST, método e formato',async()=>{
  let calls = 0;
  const run = async()=>{calls++;return {}};
  for (const Origin of ['null','','https://evil.invalid',site+'.exemplo.invalid','http://grimorio-po.pages.dev']) {
    await rejectAt(chat(sample,run,{Origin}),403);
  }
  await rejectAt(worker.fetch(new Request(resource,{method:'POST'}),{AI:{run}}),403);
  await rejectAt(chat(sample,run,{},'https://preview.grimorio-po.pages.dev/api/chat'),403);
  await rejectAt(chat(sample,run,{'Sec-Fetch-Site':'cross-site'}),403);
  await rejectAt(chat(sample,run,{'Content-Type':'text/plain'}),415);
  await rejectAt(worker.fetch(new Request(resource,{method:'PUT'}),{AI:{run}}),405);
  await rejectAt(worker.fetch(new Request(resource,{headers:{Origin:'https://evil.invalid'}}),{AI:{run}}),403);
  assert.equal(calls,0);
});

test('validação estrita, limites e UTF-8 antes de usar a quota',async()=>{
  let calls = 0;
  const run = async()=>{calls++;return {response:'sim'}};
  const user = content =>({role:'user',content});
  const assistant = content =>({role:'assistant',content});
  for (const data of ['{',new Uint8Array([0xff,0]),null,[],{}, {...sample,mode:'constructor'}, {...sample,mode:['tutor-af2']},
    {...sample,model:'__proto__'}, {...sample,model:'inexistente'}, {...sample,stream:true}, {...sample,max_tokens:20000},
    ...[[],[user('')],[user('  ')],[user(1)], [assistant('SEGREDO')],[user('A'),assistant('B')],[{role:'system',content:'SEGREDO'}],
      [user('A'),user('A'),user('A')],[{...user('A'),tools:[]}],[user('x'.repeat(6001))],
      [user('x'.repeat(6000)),assistant('x'.repeat(6000)),user('A')], Array.from({length:9},(_,i)=>i%2?assistant('B'):user('A'))]
      .map(messages=>({...sample,messages}))]) await rejectAt(chat(data,run),400);
  await rejectAt(chat(' '.repeat(81921),run),413);
  await rejectAt(chat(sample,run,{'Content-Length':'81921'}),413);
  assert.equal(calls,0);
  assert.equal((await chat({...sample,messages:[user('A'.repeat(6000)),assistant('x'.repeat(5999)),user('A')]},run)).status,200);
  assert.equal((await chat({...sample,messages:Array.from({length:7},(_,i)=>i%2?assistant('B'):user('A'))},run)).status,200);
  assert.equal(calls,2);
});

test('sem texto ou apenas raciocínio devolve uma falha útil e limpa',async()=>{
  for(const payload of [{},{response:''},{response:'<think>SEGREDO</think>'},
    {choices:[{message:{content:null,reasoning:'SEGREDO'}}]},{choices:[{message:{content:'<|channel>thought\nSEGREDO'}}]}]){
    await rejectAt(chat(sample,async()=>payload),502);
  }
  const res=await chat(sample,async()=>({choices:[{message:{content:[{type:'reasoning',text:'SEGREDO'},{type:'text',text:'Texto.'}]}}]}));
  assert.deepEqual(await res.json(),{text:'Texto.'});
});

test('erros do fornecedor e limites de quota não revelam pormenores internos',async()=>{
  for(const [error,status] of [[Error('3036 SEGREDO'),429],[{internalCode:3040},429],[{status:429},429],
    [Error('rate limit SEGREDO'),429],[Error('timeout SEGREDO'),504],[Error('SEGREDO'),502]]){
    await rejectAt(chat(sample,async()=>{throw error}),status);
  }
  await rejectAt(chat(sample,async()=>({errors:[{code:3036}]})),429);
});

test('sem IP ou sem cache funcional não há inferência, mesmo na falha de escrita',async()=>{
  let calls = 0;
  const run = async()=>{calls++;return {response:'ok'}};
  const headers = {Origin:site, 'Content-Type':'application/json'};
  const missing = new Request(resource,{method:'POST',headers,body:JSON.stringify(sample)});
  await rejectAt(worker.fetch(missing,{AI:{run}}),503);
  const normal = globalThis.caches;
  const fail = async()=>{throw Error('SEGREDO')};
  for (const cache of [undefined, {open:fail}, {open:async()=>({match:fail})},
    {open:async()=>({match:async()=>undefined,put:fail})}]) {
    globalThis.caches = cache;
    await rejectAt(chat(sample,run),503);
  }
  assert.equal(calls,0);
  globalThis.caches = normal;
  assert.equal((await chat(sample,run)).status,200);
  assert.equal(calls,1);
});

test('um contador inválido não é reiniciado nem consome quota',async()=>{
  let calls=0, writes=0;
  const run=async()=>{calls++;return {response:'ok'}};
  for (const value of ['', '0', '-1', '1.2', '1e0', 'NaN', ' 2', '09', 'SEGREDO']) {
    globalThis.caches={open:async()=>({match:async()=>new Response(value),put:async()=>{writes++}})};
    await rejectAt(chat(sample,run),503);
  }
  assert.equal(calls,0);
  assert.equal(writes,0);
});

test('uma atualização em curso só bloqueia a mesma chave e liberta-a no fim',async t=>{
  t.mock.method(Date,'now',()=>600000);
  let calls=0, writes=0;
  const run=async()=>{calls++;return {response:'ok'}};
  const started=Promise.withResolvers(), release=Promise.withResolvers();
  globalThis.caches={open:async()=>({
    match:async()=>undefined,
    put:async()=>{
      if(++writes===1){started.resolve();await release.promise}
    }
  })};
  const first=chat(sample,run);
  await started.promise;
  try {
    const parallel=await chat({...sample,model:'mistral'},run);
    await rejectAt(parallel,429);
    assert.ok(Number(parallel.headers.get('Retry-After'))>0);
    assert.equal(calls,0);
    assert.equal((await chat(sample,run,{'CF-Connecting-IP':'2001:db8::1'})).status,200);
  } finally {release.resolve();await first}
  assert.equal((await first).status,200);
  assert.equal((await chat(sample,run)).status,200);
  assert.equal(calls,3);
  assert.equal(writes,3);
});

test('contenção local por endereço de rede, sem mensagens na cache',async()=>{
  const data = new Map(), clock = Date.now;
  let now=600000, calls=0;
  try {
    Date.now=()=>now;
    globalThis.caches={open:async()=>({match:async key=>data.get(key.url)?.clone(),put:async(key,value)=>data.set(key.url,value)})};
    const run=async()=>{calls++;return {response:'ok'}};
    const call=(ip='192.0.2.1')=>chat(sample,run,{'CF-Connecting-IP':ip});
    for(let i=0;i<8;i++)assert.equal((await call()).status,200);
    await rejectAt(call(),429);
    assert.equal(calls,8);
    const [[key,value]]=data;
    assert.doesNotMatch(key,/192\.0\.2/);
    assert.equal(await value.clone().text(),'8');
    assert.match(value.headers.get('Cache-Control'),/max-age=60/);
    assert.equal((await call('192.0.2.2')).status,200);
    now+=60000;
    assert.equal((await call()).status,200);
  } finally { Date.now=clock; }
});
