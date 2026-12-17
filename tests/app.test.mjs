import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const source = name => readFileSync(new URL('../web/' + name, import.meta.url), 'utf8');

test('a resposta local mantém comparações no fim e esconde marcas repartidas', () => {
  let partial = '';
  const self = { postMessage: ({delta}) => { partial += delta } };
  const stream = runInNewContext(source('ia-local.js') + '\nanswerStream()', {self});
  for (const piece of ['<thi', 'nk>privado</th', 'ink>i < n e x <= 10.', '<|im_', 'end|>'])
    stream.append(piece);
  assert.doesNotMatch(partial, /privado|think|im_/);
  assert.equal(stream.text(), 'i < n e x <= 10.');
});

test('a formatação mantém os operadores em expressões de Python e C', () => {
  // Isolar o formatador do arranque da página e recolher os nós de texto.
  const render = runInNewContext(source('app.js').match(/^function renderResposta\b.*?^}/ms)[0] + '\nrenderResposta');
  const node = () => ({children: [], append(child) { this.children.push(child) }});
  const ownerDocument = {createDocumentFragment: node, createElement: node};
  let paragraph;
  const target = {ownerDocument, replaceChildren(root) { paragraph = root.children[0] }};
  const expression = '2*3*4, a * b * c, 2 ** 3 ** 2, x**y**z, __init__, __name__, foo_bar';
  render(target, expression + ' **forte** *ênfase* _texto_ `a * b`');
  assert.equal(paragraph.children.map(c => c.textContent ?? c).join(''), expression + ' forte ênfase texto a * b');
});
