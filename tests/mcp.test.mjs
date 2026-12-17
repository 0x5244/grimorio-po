import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { instrucoes } from '../mcp/src/modos.mjs';
import { dispatch, versions, maxBytes } from '../mcp/src/mcp.mjs';
import { handle } from '../mcp/src/http.mjs';

const version = versions[0];
const meta = { 'io.modelcontextprotocol/protocolVersion': version, 'io.modelcontextprotocol/clientCapabilities': {} };
const rpc = (method,params={},id=1) => ({jsonrpc:'2.0', id, method, params});
const current = (method,params={}) => rpc(method,{_meta:meta,...params},'abc');
const post = (body,headers={}) => handle(new Request('https://exemplo.invalid/mcp',{
  method:'POST', headers:{ 'Content-Type':'application/json', Accept:'application/json, text/event-stream', ...headers },
  body:typeof body === 'string' ? body : JSON.stringify(body)
}));
function modern(msg,overrides={}) {
  return post(msg, { 'MCP-Protocol-Version':version, 'Mcp-Method':msg.method,
    ...(msg.params.name ? {'Mcp-Name': msg.params.name} : {}), ...overrides });
}

test('os seis guiões coincidem com os da versão web de referência',()=>{
  const web = readFileSync(new URL('../mcp/src/modos.mjs',import.meta.url),'utf8').replace(/^export /,'');
  assert.equal(web, readFileSync(new URL('../web/modos.js', import.meta.url), 'utf8'));
  assert.equal(Object.keys(instrucoes).length,6);
});

test('descoberta do servidor por HTTP e resposta com versão',async()=>{
  const response = await modern(current('server/discover'));
  assert.equal(response.status,200);
  const {result,id} = await response.json();
  assert.equal(id,'abc');
  assert.deepEqual(result.supportedVersions,versions);
  assert.equal(result.resultType,'complete');
  assert.deepEqual(Object.keys(result.capabilities),['tools','prompts']);
  assert.equal(result._meta['io.modelcontextprotocol/serverInfo'].name,'grimorio-po');
});

test('clientes de 2025, notificações sem resposta e ping',async()=>{
  for (const protocolVersion of versions.slice(1)) {
    const reply = dispatch(rpc('initialize',{protocolVersion,clientInfo:{name:'teste',version:'1'},capabilities:{}}));
    assert.equal(reply.result.protocolVersion,protocolVersion);
  }
  const resp=await post({jsonrpc:'2.0',method:'notifications/initialized'});
  assert.equal(resp.status,202);
  assert.equal(await resp.text(),'');
  assert.deepEqual(dispatch(rpc('ping',{},0)).result,{});
});

test('as ferramentas só pedem o modo e os seis resultados coincidem com os prompts',async()=>{
  const { tools } = dispatch(current('tools/list')).result;
  assert.equal(tools.length,2);
  assert.ok(tools.every(t=>t.annotations.readOnlyHint && !t.annotations.openWorldHint && !t.inputSchema.additionalProperties));
  assert.deepEqual(Object.keys(tools[1].inputSchema.properties), ['modo']);
  const list = dispatch(current('tools/call',{name:'listar_modos'})).result.structuredContent.modos;
  const prompts = dispatch(current('prompts/list')).result.prompts;
  assert.deepEqual(list.map(m=>m.modo),prompts.map(p=>p.name));
  assert.deepEqual(list.map(m=>m.modo).sort(), Object.keys(instrucoes).sort());
  for(const {modo,url} of list){
    assert.ok(url.startsWith('https://grimorio-po.pages.dev/#'));
    const res = await modern(current('tools/call',{name:'obter_tutor',arguments:{modo}}));
    const {result} = await res.json();
    assert.equal(result.isError,false);
    assert.equal(result.content[0].text,instrucoes[modo]);
    const prompt = await modern(current('prompts/get',{name:modo}));
    assert.equal((await prompt.json()).result.messages[0].content.text,instrucoes[modo]);
  }
});

test('rejeita parâmetros extra sem repetir o seu conteúdo',()=>{
  for(const args of [null, [], {}, {modo:'constructor'}, {modo:'__proto__'}, {modo:'socrates-digital',codigo:'DADO_PRIVADO'}]){
    const reply = dispatch(current('tools/call',{name:'obter_tutor',arguments:args}));
    assert.equal(reply.result.isError,true);
    assert.doesNotMatch(JSON.stringify(reply), /DADO_PRIVADO/);
  }
  assert.equal(dispatch(current('prompts/get',{name:'tutor-af2',arguments:{texto:'x'}})).error.code,-32602);
  assert.equal(dispatch(current('tools/call',{name:'outro'})).error.code,-32602);
});

test('validação dos cabeçalhos MCP, versões e metadados',async()=>{
  const msg = current('tools/call',{ name:'listar_modos' });
  for (const headers of [{'Mcp-Method':'tools/list'},{'Mcp-Name':'outro'},{'MCP-Protocol-Version':'2025-11-25'}]) {
    const res = await modern(msg,headers);
    assert.equal(res.status,400);
    assert.equal((await res.json()).error.code,-32020);
  }
  assert.equal((await modern(msg,{'Mcp-Name':'=?base64?'+btoa('listar_modos')+'?='})).status,200);
  const unknown = await post(rpc('ping'),{'MCP-Protocol-Version':'9999-12-01'});
  assert.equal((await unknown.json()).error.code,-32022);
  const missing = await modern(current('ping',{_meta:{'io.modelcontextprotocol/protocolVersion':version}}));
  assert.equal((await missing.json()).error.code,-32602);
});

test('Accept respeita q=0 e dá prioridade ao tipo mais específico',async()=>{
  for (const [Accept, status] of [
    ['application/json;q=0, text/event-stream', 406],
    ['*/*, application/json; q=0.000', 406],
    ['application/*;q=0, */*', 406],
    ['application/*;q=0, APPLICATION/JSON; Q=0.1', 200],
    ['*/*;q=0, application/*', 200]
  ]) assert.equal((await post(rpc('ping'),{Accept})).status, status, Accept);
});

test('limites HTTP, origem e tipos de pedido',async()=>{
  assert.equal((await post(rpc('ping'),{Origin:'https://outra.invalid'})).status,403);
  assert.equal((await post(rpc('ping'),{Origin:'https://exemplo.invalid'})).status,200);
  assert.equal((await post(rpc('ping'),{'Content-Type':'text/plain'})).status,415);
  assert.equal((await post(rpc('ping'),{Accept:'text/html'})).status,406);
  assert.equal((await post('x'.repeat(maxBytes+1))).status,413);
  assert.equal((await post(rpc('inexistente'))).status,404);
  assert.equal((await handle(new Request('https://exemplo.invalid/mcp'))).status,405);
  assert.equal((await handle(new Request('https://exemplo.invalid/health'))).status,200);
  assert.equal((await (await post('{')).json()).error.code,-32700);
  assert.equal((await (await post([])).json()).error.code,-32600);
  assert.equal(dispatch(rpc('ping',{},null)).error.code,-32600);
});

test('página de ligação testa o catálogo e copia o endereço do servidor',async()=>{
  const {runInNewContext} = await import('node:vm');
  const html = readFileSync(new URL('../mcp/public/index.html',import.meta.url),'utf8');
  const elements = {endpoint:{},out:{},check:{},copy:{}};
  const base = 'https://exemplo.invalid/';
  let clipboard = '';
  runInNewContext(html.split('<script>')[1].split('</script>')[0],{
    document:{getElementById:name=>elements[name]}, location:{href:base},URL, AbortSignal,
    navigator:{clipboard:{writeText:text=>{clipboard=text}}},
    fetch:(path,init)=>handle(new Request(new URL(path,base),init))
  });
  await elements.copy.onclick();
  assert.equal(clipboard,base+'mcp');
  await elements.check.onclick({currentTarget:elements.check});
  assert.match(elements.out.textContent,/Ligação confirmada/);
  assert.match(elements.out.textContent,/Sócrates Digital/);
  assert.equal(elements.check.disabled,false);
});

test('ícone do Sócrates no MCP e compatibilidade com os clientes anteriores', () => {
  const icon = {src: 'https://grimorio-po-mcp.vercel.app/socrates.png', mimeType:'image/png', sizes:['256x256']};
  const png = readFileSync(new URL('../mcp/public/socrates.png',import.meta.url));
  assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[256,256]);
  const server = dispatch(current('server/discover')).result._meta['io.modelcontextprotocol/serverInfo'];
  assert.deepEqual(server.icons,[icon]);
  for (const protocolVersion of versions.slice(1)) {
    const {serverInfo} = dispatch(rpc('initialize',{protocolVersion})).result;
    assert.deepEqual(serverInfo.icons,protocolVersion === '2025-11-25' ? [icon] : undefined);
  }
});
