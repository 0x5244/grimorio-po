'use strict';
const byId=id=>document.getElementById(id);
const modes=[
  {id:'socrates-digital', key:'socrates', menu:'Sócrates Digital', tag:'Método socrático',
   desc:'Explora uma decisão do teu projeto. O tutor faz perguntas para te ajudar a descobrir pressupostos e incoerências.',
   placeholder:'Descreve o teu projeto e uma decisão que queiras pôr à prova…',
   sample:'No meu catálogo, um livro só pode estar emprestado a uma pessoa de cada vez. O meu teste faz um empréstimo e confirma que o livro ficou indisponível. Até onde posso confiar neste teste? Faz uma pergunta de cada vez.'},
  {id:'analista-estoico',key:'analista',menu:'Analista Aristotélico-Estoico',tag:'Análise de decisões',
   desc:'Já identificaste um conflito? Compara o custo de agir agora com o de adiar a decisão, tendo em conta o prazo e os critérios da atividade.',
   placeholder:'Qual é o conflito, que opções tens e quanto tempo te resta?',
   sample:'Faltam duas horas para entregar um diagrama fiel ao código e um teste de empréstimo. O teste passa, mas o diagrama está desatualizado. Estou a pensar encapsular a lista de livros agora. O que arrisco se adiar essa alteração?'},
  {id:'tutor-af2',key:'af2',menu:'Tutor da AF2',tag:'Python procedimental',
   desc:'Analisa como surge um problema, como o corriges e de que forma pode reaparecer no teu programa.',
   placeholder:'Indica o caso da AF2 e a dúvida que queres esclarecer…',
   hint:'Cola o excerto relevante da AF2.',
   sample:'No caso 1, duas funções alteram a mesma variável global. Quero verificar se a intervenção que faz reaparecer o problema é plausível. Que materiais precisas de ver primeiro?'},
  {id:'explica-python',key:'python',menu:'Explicar Python',tag:'Leitura de código',label:'O teu código',
   desc:'Descobre o que muda de C para Python. Segue os valores linha a linha e percebe os comportamentos inesperados.',
   placeholder:'Cola um pequeno exemplo de Python…',sample:'original = [1, 2]\ncopia = original\ncopia.append(3)\nprint(original)\n\n# Porque é que a lista original também mudou?',code:true},
  {id:'python-em-c',key:'comparar',menu:'Python e C',tag:'Comparação de código',label:'O teu código',
   desc:'Vê o mesmo exemplo em Python e em C procedimental, com as linhas correspondentes alinhadas em duas colunas.',
   placeholder:'Cola o exemplo de Python que queres comparar…',sample:'valores = [2, 4, 6, 8]\ntotal = 0\nfor valor in valores:\n    total += valor\nprint(total)',code:true},
  {id:'registo-grimorio',key:'registo',menu:'Registar experiência',tag:'Diário de aprendizagem',label:'O teu relato',
   desc:'Organiza a pergunta, o resultado e o que aprendeste num rascunho que podes rever antes de partilhar com os colegas.',
   placeholder:'O que tentaste fazer? Que pergunta fizeste, o que aconteceu e o que aprendeste?',
   sample:'Queria perceber porque é que a lista original mudava. Perguntei «O que acontece se escrever b = a?». A explicação sobre referências ajudou-me a prever o resultado de append. Confirmei-o ao executar o exemplo. Aprendi que os dois nomes podem referir-se à mesma lista.'}
];
const choices=byId('choices'),draft=byId('draft'),toggle=byId('toggle'),modal=byId('modal'),box=byId('dialogBody');
const drafts=new Map();
let active, timer;
function showMenu(open){toggle.setAttribute('aria-expanded',String(open))}
function flash(text){clearTimeout(timer);byId('notice').textContent=text;timer=setTimeout(()=>byId('notice').textContent='',4400)}
function dialog(title,html){
  byId('dialogTitle').textContent=title;
  box.innerHTML=html;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
document.querySelector('.close').onclick=()=>modal.close();
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close()}});
function updateExample(){
  const text=byId('example').querySelector('span');
  text.textContent=draft.value===active.sample?'Retirar exemplo':draft.value?'Ver exemplo':'Usar exemplo';
}
const home=byId('home'),mode=byId('mode'),nav=toggle.closest('nav');
const originalTitle=document.title;
function select(m){
  if(active)drafts.set(active.key,draft.value);
  active=m;
  document.body.dataset.mode=m.key;
  byId('tag').textContent=m.tag;
  byId('name').textContent=m.menu;
  byId('description').textContent=m.desc;
  byId('label').textContent=m.label||'A tua questão';
  byId('hint').textContent=m.hint||'Podes começar só com as instruções.';
  draft.classList.toggle('code',!!m.code);
  draft.placeholder=m.placeholder;
  draft.value=drafts.get(m.key)||'';
  document.title=m.menu+' · Grimório PO';
  updateExample();showMenu(false);window.refreshChat?.();
}
for(const m of modes){
  const b=document.createElement('button');b.className='choice';b.dataset.key=m.key;
  b.setAttribute('aria-label',m.menu);
  b.innerHTML='<span class="art" aria-hidden="true"></span><strong></strong><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.5 19.5 19.5 4.5M5 4.5h14.5V19"/></svg>';
  b.querySelector('strong').textContent=m.menu;
  b.onclick=()=>{location.hash=m.key;showPage(true)};
  choices.append(b);
}
function showPage(focus=false){
  showMenu(false);
  const target=modes.find(m=>location.hash==='#'+m.key);
  const guide=location.hash==='#mcp';
  if(!active)select(target||modes[0]);
  else if(target&&target!==active)select(target);
  const inside=!!target;
  home.hidden=inside;
  mode.hidden=!inside;
  byId('share').hidden=!inside;
  document.title=inside?active.menu+' · Grimório PO':originalTitle;
  if(guide){
    byId('mcp').open=true;
    if(focus)byId('mcp').scrollIntoView({block:'start'});
  }else if(focus){
    document.documentElement.scrollTop=0;
    byId(inside?'name':'welcome').focus({preventScroll:true});
  }
}
window.addEventListener('hashchange',()=>showPage(true));
showPage();
toggle.onclick=()=>showMenu(toggle.getAttribute('aria-expanded')!=='true');
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&toggle.getAttribute('aria-expanded')==='true'){showMenu(false);toggle.focus()}});
document.addEventListener('click',e=>{if(!toggle.contains(e.target))showMenu(false)});
nav.addEventListener('focusout',e=>{if(e.relatedTarget&&!nav.contains(e.relatedTarget))showMenu(false)});
byId('pluginClaude').onclick=()=>dialog('Plugin para Claude',`
 <p>Usa os seis tutores do Grimório PO no Claude sem configurar o MCP.</p>
 <ol>
 <li>Transfere o ZIP sem o descomprimir.</li>
 <li>Em <a href="https://claude.ai/plugins" target="_blank" rel="noopener noreferrer">Plugins no Claude</a>, escolhe <b>Add → Upload plugin</b> e seleciona o ZIP. Em algumas contas, <b>Plugins</b> fica em <b>Customize</b>.</li>
 <li>Numa conversa nova, escreve <b>/</b> e escolhe um tutor, como o Sócrates Digital.</li>
 </ol>
 <p>Se não conseguires importar o ZIP, usa os tutores nesta página.</p>
 <a class="btn primary" href="Grimorio-PO-Claude-0.1.0.zip" download="Grimorio-PO-Claude-0.1.0.zip">Transferir plugin para Claude · ZIP</a>`);
for(const target of ['plugin','pluginClaude']){
  byId(target==='plugin'?'openPlugin':'openPluginClaude').onclick=()=>{
    showMenu(false);
    toggle.focus({preventScroll:true});
    byId(target).click();
  };
}

draft.addEventListener('input',updateExample);
byId('example').onclick=()=>{
  if(draft.value&&draft.value!==active.sample){
    dialog('Exemplo de mensagem','<p id="sample"></p><button class="primary" id="append">Acrescentar ao meu texto</button>');
    byId('sample').style.whiteSpace='pre-wrap';
    byId('sample').textContent=active.sample;
    byId('append').onclick=()=>{modal.close();if(draft.value.length+active.sample.length+2>draft.maxLength){flash('O exemplo ultrapassaria o limite de texto.');return}draft.value+='\n\n'+active.sample;updateExample();draft.focus()};
  }else{
    draft.value=draft.value?'':active.sample;updateExample();draft.focus()
  }
};
function message(){
  return instrucoes[active.id]+(draft.value.trim()?'\n\n## Material e pedido do estudante\n\n'+draft.value:'\n\nAjuda-me a começar. O que precisas de saber primeiro?')
}
const assistants=[
  {id:'launch',name:'ChatGPT',url:'https://chatgpt.com/'},
  {id:'launchClaude',name:'Claude',url:'https://claude.ai/new'},
  {id:'launchGemini',name:'Gemini',url:'https://gemini.google.com/app'}
];
const assistantLink=target=>'<a class="btn primary" href="'+target.url+'" target="_blank" rel="noopener noreferrer">Abrir o '+target.name+'</a>';
function view(text,manual=false,target=null){
  dialog(manual?'Copia a mensagem':'Mensagem completa',
   (manual?'<p>O navegador não permitiu a cópia automática. Copia o texto selecionado'+(target?' e cola-o numa nova conversa no '+target.name:'')+'.</p>':'<p>Estas instruções acompanham o teu pedido. Podes rever a mensagem antes de a copiar.</p>')+
   '<textarea readonly aria-label="Mensagem completa" id="full"></textarea>'+(manual?(target?assistantLink(target):'<button class="primary" id="focusText">Selecionar tudo</button>'):'<button id="copyFull" class="primary">Copiar mensagem</button>'));
  const field=byId('full');field.value=text;
  if(manual){field.focus();field.select();if(!target)byId('focusText').onclick=()=>{field.focus();field.select()}}
  else byId('copyFull').onclick=()=>copyMessage(null,text)
}
async function copyMessage(target=null,text=message()){
  let page=null;
  try{
    const copied=navigator.clipboard.writeText(text);
    // Abrir durante o clique e só navegar depois de a cópia ter sucesso.
    if(target){
      try{
        page=window.open('about:blank','_blank');
        if(page)page.opener=null;
      }catch{page?.close();page=null}
    }
    await copied;
  }catch{page?.close();view(text,true,target);return}
  if(modal.open)modal.close();
  if(!target){flash('Mensagem copiada. Cola-a numa nova conversa.');return}
  if(page&&!page.closed){
    try{
      page.location.replace(target.url);
      flash('Mensagem copiada. Cola-a no '+target.name+' e envia-a.');
      return;
    }catch{page.close()}
  }
  dialog('Mensagem copiada','<p>Abre o '+target.name+', cola a mensagem e envia-a para começar.</p>'+assistantLink(target))
}
byId('preview').onclick=()=>view(message());
byId('copy').onclick=()=>copyMessage();
for(const assistant of assistants)byId(assistant.id).onclick=()=>copyMessage(assistant);
const mcp=byId('mcp'),mcpUrl=byId('mcpUrl');
if(mcp&&mcpUrl?.textContent.startsWith('https://')){
  mcp.hidden=false;
  if(location.hash==='#mcp'){mcp.open=true; mcp.scrollIntoView({block:'start'})}
  byId('copyMcp').onclick=async()=>{
    try{await navigator.clipboard.writeText(mcpUrl.textContent);flash('Endereço do servidor MCP copiado.')}
    catch{window.getSelection()?.selectAllChildren(mcpUrl);flash('Copia manualmente o endereço do servidor MCP.')}
  };
}
byId('share').onclick=()=>{
  if(!/^https?:$/.test(location.protocol)||['localhost','127.0.0.1'].includes(location.hostname)){
    dialog('Partilhar a aplicação','<p>Envia uma cópia do ficheiro HTML original aos teus colegas. O que escreveste aqui fica fora do ficheiro original.</p>');return;
  }
  const url=location.origin+location.pathname+'#'+active.key;
  dialog('Partilhar este modo','<p>A ligação abre o modo selecionado sem incluir o teu texto.</p><input id="url" aria-label="Ligação para este modo" readonly><button class="primary" id="copyUrl">Copiar ligação</button>');
  byId('url').value=url;
  byId('copyUrl').onclick=async()=>{try{await navigator.clipboard.writeText(url);modal.close();flash('Ligação copiada.')}catch{byId('url').focus();byId('url').select();byId('copyUrl').textContent='Copia a ligação selecionada'}}
};
document.querySelector('[data-help]').onclick=()=>dialog('Como usar o Grimório',
 '<ol><li><b>Escolhe um cartão.</b> Podes voltar à galeria em «Todos os modos» e mudar de tutor sem perder o rascunho. Usa o Sócrates para descobrir o problema ou o Analista Aristotélico-Estoico se já sabes que alternativas queres comparar. O Tutor da AF2 acompanha a atividade de Python procedimental.</li><li><b>Prepara o pedido.</b> Escreve a tua questão, cola um excerto de código ou começa com o exemplo. Em «Ver mensagem» podes ler as instruções do tutor.</li><li><b>Conversa com a IA.</b> Escolhe um modelo gratuito e carrega em «Enviar» ou usa Ctrl + Enter. Podes continuar a conversa, mudar de tutor e voltar ao mesmo ponto.</li><li><b>Se preferires outro assistente,</b> escolhe «Copiar e abrir no ChatGPT», «Copiar e abrir no Claude» ou «Copiar e abrir no Gemini». Cola a mensagem no novo separador e envia-a. A opção «Só copiar» mantém-te nesta página.</li></ol><p><b>Modelos online.</b> Gemma e Mistral usam a quota diária gratuita partilhada da Cloudflare. Ao enviar, a Cloudflare recebe o guião, a tua pergunta e até três trocas anteriores do mesmo modo, num máximo de 12 000 caracteres de conversa. Cada pergunta pode ter até 6 000 caracteres. Se a quota se esgotar, podes escolher um modelo local ou copiar o pedido.</p><p><b>Modelos locais.</b> O Qwen3 corre no dispositivo após transferir os ficheiros do modelo. O desempenho depende do equipamento e do navegador. As conversas locais e online estão separadas. A mudança de modelo não envia texto por si só.</p><p>O histórico e os rascunhos são temporários e desaparecem ao recarregar a página. As ferramentas de cópia incluem o guião e o texto no campo de escrita. Para copiar uma resposta usa «Copiar resposta».</p><p>Confirma as respostas com os materiais atuais da tua turma. Na AF2, fornece o enunciado, as soluções de exemplo, o material do tópico 2 e eventuais esclarecimentos do docente. Partilha apenas o que tens autorização para usar.</p><p>Adaptação independente do <a href="https://elearning.uab.pt/mod/wiki/view.php?id=1414247" rel="noopener noreferrer" target="_blank">Grimório de interpelações</a> de Programação por Objetos. A wiki original pode pedir autenticação na UAb.</p>');
byId('plugin').onclick=()=>dialog('Plugin para ChatGPT',
 '<p>Se usas o Grimório com frequência, podes importar os seis modos como plugin pessoal. A app também funciona sem instalação.</p><ol><li>Transfere o ZIP e mantém o ficheiro fechado.</li><li>Na versão web do <a href="https://chatgpt.com/plugins" rel="noopener noreferrer" target="_blank">ChatGPT</a>, abre <b>Plugins</b> e escolhe <b>Adicionar ficheiro ZIP</b>, se a opção estiver disponível.</li><li>Seleciona o ficheiro e revê as instruções. Depois da importação, abre uma nova conversa e procura o Grimório com <b>@</b>.</li></ol><p>Esta cópia é independente e não recebe atualizações automáticas. Se a opção não estiver disponível, continua a conversar nesta página.</p><a class="btn primary" href="Grimorio-PO-0.1.0.zip" download="Grimorio-PO-0.1.0.zip">Transferir plugin gratuito · ZIP</a>');

// Markdown limitado. Os dados do modelo entram no DOM apenas como texto.
function renderResposta(el, text) {
  const doc = el.ownerDocument, root = doc.createDocumentFragment();
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  function add(parent, tag, value) {
    const node = doc.createElement(tag);
    if (value !== undefined) node.textContent = value;
    parent.append(node);
    return node;
  }
  function inline(parent, str) {
    // A ênfase não pode consumir operações como 2*3*4 ou x ** y ** z.
    const tokens = /`([^`\n]+)`|(?<![\p{L}\p{N}_*])(\*{1,2}|_)(?![\s_])([^*`\n]+?)(?<![\s_])\2(?![\p{L}\p{N}_*])/gu;
    let pos = 0;
    for (const m of str.matchAll(tokens)) {
      parent.append(str.slice(pos, m.index));
      const tag = m[1] ? 'code' : m[2] === '**' ? 'strong' : 'em';
      add(parent, tag, m[1] || m[3]);
      pos = m.index + m[0].length;
    }
    parent.append(str.slice(pos));
  }
  function cells(line) {
    const parts = [''];
    let code = false;
    for (let j = 0; j < line.length; j++) {
      let c = line[j];
      if (c === '\\' && line[j+1] === '|') { c = '|'; j++; }
      else if (c === '`') code = !code;
      else if (c === '|' && !code) { parts.push(''); continue; }
      parts[parts.length-1] += c;
    }
    if (!parts[0]?.trim()) parts.shift();
    if (!parts.at(-1)?.trim()) parts.pop();
    return parts.map(s => s.trim());
  }
  function scrollable(node, label) {
    node.tabIndex = 0;
    node.setAttribute('role','region');
    node.setAttribute('aria-label', label);
  }
  let paragraph, list;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})/);
    const heading = line.match(/^ {0,3}#{1,6}\s+(.+)/);
    const item = line.match(/^\s*(?:[-*+]|(\d{1,6})[.)])\s+(.+)/);
    if (!item) list = null;
    if (fence) {
      const code = [];
      while (++i < lines.length && !lines[i].trim().startsWith(fence[1])) code.push(lines[i]);
      const pre = add(root, 'pre');
      scrollable(pre, 'Bloco de código');
      add(pre, 'code', code.join('\n'));
    } else if (heading) {
      inline(add(root, 'h4'), heading[1]);
    } else if (item) {
      const kind = item[1] ? 'ol' : 'ul';
      if (list?.localName !== kind) {
        list = add(root, kind);
        if (item[1]) list.start = Number(item[1]);
      }
      inline(add(list,'li'), item[2]);
    } else if (line.includes('|') && lines[i+1]?.includes('|') && /^[-:| \t]+$/.test(lines[i+1]) &&
               cells(lines[i+1]).length >= 2 && cells(lines[i+1]).every(s => /^:?-{2,}:?$/.test(s))) {
      const wrap = add(root,'div');
      wrap.className = 'answerTable';
      scrollable(wrap, 'Tabela comparativa');
      const table = add(wrap, 'table');
      function row(group, value, tag) {
        const tr = add(group, 'tr');
        for (const s of cells(value)) inline(add(tr, tag), s);
      }
      row(add(table,'thead'), line, 'th');
      const tbody = add(table, 'tbody');
      i++;
      while (lines[i+1]?.includes('|') && !/^\s*(`{3,}|~{3,})/.test(lines[i+1])) row(tbody, lines[++i], 'td');
    } else if (line.trim()) {
      if (paragraph) add(paragraph, 'br');
      else paragraph = add(root, 'p');
      inline(paragraph, line);
      continue;
    }
    paragraph = null;
  }
  el.replaceChildren(root);
}

;(()=>{
  const model=byId('model'), send=byId('sendChat'), stop=byId('stopChat'), thread=byId('thread');
  const feedback=byId('chatFeedback'), page=document.querySelector('article');
  const histories=new Map(), accepted=new Set();
  const localSizes={qwen06:'0,6 GB',qwen17:'1,4 a 1,8 GB'};
  const local=()=>Object.hasOwn(localSizes,model.value);
  const channel=()=>active.key+(local()?'/local':'/online');
  const online=location.origin==='https://grimorio-po.pages.dev';
  let job=null,worker=null,workerModel='';
  if(!online){
    for(const opt of model.options) if(!Object.hasOwn(localSizes,opt.value)) opt.disabled=true;
    model.value='qwen06';
  }
  function status(text='',error=false){
    feedback.hidden=!text;
    feedback.classList.toggle('error',error);
    feedback.textContent=text;
  }
  function bubble(role,text,label,stream=false){
    const row=document.createElement('div'), head=document.createElement('strong'), body=document.createElement('div');
    row.className='turn '+role;
    head.textContent=label;
    body.className='answerBody';
    if(role==='assistant'&&!stream) renderResposta(body,text);
    else body.textContent=text;
    row.append(head,body);
    if(role==='assistant'&&!stream){
      const copy=document.createElement('button');copy.className='plain';copy.textContent='Copiar resposta';
      copy.onclick=async()=>{
        try{await navigator.clipboard.writeText(text);flash('Resposta copiada.')}
        catch{window.getSelection()?.selectAllChildren(body);flash('Copia o texto selecionado.')}
      };
      row.append(copy);
    }
    thread.append(row);
    return body;
  }
  function redraw(){
    const records=histories.get(channel())||[], here=job&&job.key===channel();
    const chatting=!!(records.length||here);
    page.classList.toggle('inChat',chatting);
    byId('conversation').hidden=!chatting;
    thread.replaceChildren();
    for(const r of records) bubble(r.role,r.content,r.label);
    if(here){
      bubble('user',job.text,'Tu');
      job.live=bubble('assistant',job.partial||job.status,job.label,true);
      job.live.classList.add('pending');
    }
    thread.scrollTop=thread.scrollHeight;
    byId('label').textContent=chatting?'A tua mensagem':active.label||'A tua questão';
    byId('optional').hidden=chatting;
    draft.placeholder=chatting?'Continua a conversa…':active.placeholder;
    byId('hint').textContent=chatting?'Ctrl + Enter para enviar':active.hint||'Se preferires, começa pelo exemplo.';
    byId('modelNotice').textContent=local()
      ? 'Neste dispositivo · '+localSizes[model.value]+' na primeira utilização, mais ficheiros auxiliares. A conversa local fica separada da conversa online.'
      : 'Ao enviar, a Cloudflare processa a tua mensagem e até três trocas anteriores desta conversa. Evita dados pessoais.';
    send.hidden=!!job;stop.hidden=!job;
    draft.readOnly=!!here;model.disabled=!!job;
    byId('example').disabled=!!here;
    byId('clearChat').disabled=!!here;
    status(job&&!here?'A aguardar a resposta em «'+job.mode.menu+'». Podes voltar a esse modo ou parar o pedido.':'');
  }
  function removeWorker(){
    worker?.terminate();worker=null;workerModel='';
  }
  function finish(task,text,error=''){
    if(task!==job)return;
    clearTimeout(task.timeout);
    job=null;
    const visible=task.key===channel()&&!byId('mode').hidden;
    if(text){
      const rows=histories.get(task.key)||[];
      rows.push({role:'user',label:'Tu',content:task.text},{role:'assistant',label:task.label,content:text});
      histories.set(task.key,rows);
    }else{
      drafts.set(task.mode.key,task.original);
      if(task.key===channel()){draft.value=task.original;updateExample()}
    }
    redraw();
    if(!visible){flash('«'+task.mode.menu+'» · '+(error||'Resposta disponível.'));return}
    if(error){status(error,true);return}
    const last=thread.lastElementChild;
    if(last)thread.scrollTop=last.offsetTop-8;
    if(thread.getBoundingClientRect().top<0)byId('conversation').scrollIntoView({block:'start'});
  }
  function cancelTask(message){
    if(!job)return;
    job.ctrl.abort();
    if(job.isLocal)removeWorker();
    finish(job,'',message);
  }
  function promptFor(text){
    const list=[{role:'user',content:text}];
    const rows=histories.get(channel())||[];
    let n=text.length;
    for(let i=rows.length-2;i>=0&&list.length<7;i-=2){
      const q=rows[i].content,a=rows[i+1].content;
      if(q.length>6000||a.length>6000||n+q.length+a.length>12000)break;
      n+=q.length+a.length;
      list.unshift({role:'user',content:q},{role:'assistant',content:a});
    }
    return list;
  }
  async function remoteReply(task,messages){
    try{
      const response=await fetch('/api/chat',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
        signal:task.ctrl.signal,headers:{'Content-Type':'application/json'},
        body:JSON.stringify({model:task.model,mode:task.mode.id,messages})});
      const data=await response.json();
      if(response.ok&&typeof data.text==='string'&&data.text.trim())finish(task,data.text);
      else finish(task,'',typeof data.error==='string'?data.error:'Sem resposta. Experimenta outro modelo.');
    }catch{finish(task,'','Não foi possível ligar à IA. Verifica a ligação ou experimenta um modelo local.')}
  }
  function startLocal(task,messages){
    const broken=()=>{if(task===job){removeWorker();finish(task,'','Não foi possível iniciar a IA local. Tenta um navegador atualizado ou um modelo online.')}};
    try{
      if(!worker||workerModel!==task.model){
        removeWorker();
        worker=new Worker('ia-local.js?v=3',{type:'module'});workerModel=task.model;
      }
      worker.onerror=broken;
      worker.onmessage=({data})=>{
        if(job!==task)return;
        if(data.error){finish(task,'',data.error);return}
        if(data.done){finish(task,data.text);return}
        if(data.status)task.status=data.status+(data.progress==null?'':' '+data.progress+'%');
        if(data.delta)task.partial+=data.delta;
        if(task.key===channel()){
          const atEnd=thread.scrollHeight-thread.scrollTop-thread.clientHeight<50;
          task.live.textContent=task.partial||task.status;
          if(atEnd)thread.scrollTop=thread.scrollHeight;
        }
      };
      worker.postMessage({model:task.model,messages:[{role:'system',content:instrucoes[task.mode.id]},...messages]});
    }catch{broken()}
  }
  function submit(){
    if(job)return;
    const text=draft.value.trim();
    if(!text&&(histories.get(channel())||[]).length){draft.focus();status('Escreve a tua próxima mensagem.',true);return}
    if(text.length>6000){status('A conversa aceita até 6 000 caracteres por mensagem. Divide o texto ou escolhe «Só copiar».',true);return}
    if(local()&&!accepted.has(model.value)){
      const choice=model.value;
      dialog('Usar a IA neste dispositivo','<p>A primeira utilização do modelo pode transferir <strong>'+localSizes[choice]+'</strong>, além de ficheiros auxiliares do Hugging Face e jsDelivr. Usa Wi-Fi e verifica se tens memória livre. Alguns dispositivos podem ser lentos ou incompatíveis.</p><p>O modelo corre no teu navegador. A tua conversa local não é enviada para a IA online. O navegador pode manter os ficheiros em cache.</p><button class="primary" id="loadModel">Carregar modelo e enviar</button>');
      byId('loadModel').onclick=()=>{accepted.add(choice);modal.close();submit()};return;
    }
    const task=job={key:channel(),mode:active,model:model.value,isLocal:local(),label:model.selectedOptions[0].textContent,
      text:text||'Ajuda-me a começar. O que precisas de saber primeiro?',original:draft.value,
      ctrl:new AbortController(),status:'A preparar a resposta…',partial:''};
    const messages=promptFor(task.text);
    draft.value='';drafts.set(active.key,'');updateExample();redraw();
    if(stop.getBoundingClientRect().bottom>window.innerHeight)byId('conversation').scrollIntoView({block:'start'});
    task.timeout=setTimeout(()=>{if(job===task)cancelTask('A resposta demorou demasiado. Tenta novamente ou muda de modelo.')},task.isLocal?900000:85000);
    if(task.isLocal)startLocal(task,messages);else remoteReply(task,messages);
  }
  byId('clearChat').onclick=()=>{
    const k=channel();
    dialog('Limpar conversa?','<p>As mensagens desta conversa serão apagadas do separador. Manténs o rascunho e as conversas dos outros modos.</p><button class="primary" id="erase">Limpar conversa</button>');
    byId('erase').onclick=()=>{histories.delete(k);modal.close();redraw();draft.focus()};
  };
  stop.onclick=()=>cancelTask('Pedido interrompido. A tua mensagem voltou ao campo de escrita.');
  send.onclick=submit;
  draft.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)&&!e.isComposing){e.preventDefault();submit()}});
  model.onchange=()=>{if(worker&&model.value!==workerModel)removeWorker();redraw()};
  window.refreshChat=redraw;
  redraw();
})();
