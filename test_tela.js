// Testes das contas da tela. Uso: node test_tela.js
const assert = require('node:assert');
const fs = require('node:fs');

// Pega só a função do arquivo da tela, que sozinho precisaria de um navegador.
function pegar(arquivo, nome) {
  const codigo = fs.readFileSync(`${__dirname}/public/${arquivo}`, 'utf8').match(new RegExp(`^function ${nome}\\([\\s\\S]*?^}`, 'm'))[0];
  return new Function(`return ${codigo}`)();
}

const numero = pegar('app.js', 'numero');
for (const [texto, valor] of [['1.200', 1200], ['1.200,50', 1200.5], ['1.234.567', 1234567], ['950', 950], ['5.80', 5.8], ['5,80', 5.8], ['0', null], ['abc', null], ['', null]]) {
  assert.strictEqual(numero(texto), valor, texto);
}
assert.strictEqual(numero('5.659', false), 5.659);

const mudanca = pegar('catalogo.js', 'mudancaRecente');
const agora = Date.parse('2026-01-20T12:00:00Z');
assert.strictEqual(mudanca({ preco: 80, anterior: 100, mudou_em: '2026-01-15' }, agora), -20);
assert.strictEqual(mudanca({ preco: 80, anterior: 100, mudou_em: '2026-01-02' }, agora), 0);
assert.strictEqual(mudanca({ preco: 80, anterior: null, mudou_em: null }, agora), 0);
console.log('tela ok');
