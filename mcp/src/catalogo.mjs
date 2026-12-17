import { instrucoes } from './modos.mjs';

export const modos = [
  ['socrates-digital', 'socrates', 'Sócrates Digital', 'Pôr uma decisão de projeto à prova através de perguntas.'],
  ['analista-estoico', 'analista', 'Analista Aristotélico-Estoico', 'Comparar alternativas tendo em conta o custo e o prazo.'],
  ['tutor-af2', 'af2', 'Tutor de Apoio à AF2', 'Rever um caso prático com base nos materiais atuais fornecidos pelo estudante.'],
  ['explica-python', 'python', 'Explica-me este exemplo', 'Ler Python linha a linha a partir de conhecimentos de C.'],
  ['python-em-c', 'comparar', 'Python e C lado a lado', 'Comparar o mesmo exemplo em Python e C procedimental.'],
  ['registo-grimorio', 'registo', 'Registar uma experiência', 'Organizar o relato do estudante para revisão.']
].map(([modo, ancora, titulo, objetivo]) => ({
  modo, titulo, objetivo, url: 'https://grimorio-po.pages.dev/#' + ancora
}));

const ids = modos.map(m => m.modo);
const leitura = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
export const tools = [
  {
    name: 'listar_modos', title: 'Listar modos do Grimório PO',
    description: 'Consulta os seis modos de estudo, os seus objetivos e as ligações para a app. Sem argumentos.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations: leitura
  },
  {
    name: 'obter_tutor', title: 'Obter instruções de um modo',
    description: 'Devolve o guião do modo escolhido para o assistente aplicar nesta conversa a pedido do estudante. Envia apenas o identificador do modo, sem perguntas, código ou anexos. ' + modos.map(m => m.modo + ' — ' + m.objetivo).join(' '),
    inputSchema: { type: 'object', properties: { modo: { type: 'string', enum: ids } }, required: ['modo'], additionalProperties: false },
    annotations: leitura
  }
];
export const prompts = modos.map(m => ({ name: m.modo, title: m.titulo, description: m.objetivo, arguments: [] }));
export function guiao(id) {
  return ids.includes(id) ? instrucoes[id] : undefined;
}
