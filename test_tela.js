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

const mudanca = pegar('app.js', 'mudancaRecente');
const agora = Date.parse('2026-01-20T12:00:00Z');
assert.strictEqual(mudanca({ preco: 80, anterior: 100, mudou_em: '2026-01-15' }, agora), -20);
assert.strictEqual(mudanca({ preco: 80, anterior: 100, mudou_em: '2026-01-02' }, agora), 0);
assert.strictEqual(mudanca({ preco: 80, anterior: null, mudou_em: null }, agora), 0);

const pedido = pegar('app.js', 'montarPedido');
const um = pedido({ produtos: { '/ssd__9/': { slug: 'hd-ssd' }, '/x_1/': { slug: '' } }, tirar: ['/d_2/'], alvos: { '/d_2/': 5, '/e_3/': 950.5, '/f_4/': 0 } }, 'https://site');
assert.deepStrictEqual(um.vao, ['- /d_2/', '= 950.5 /e_3/', '= 0 /f_4/', '+ hd-ssd /ssd__9/', '+ outros /x_1/']);
assert.ok(new URL(um.url).searchParams.get('body').endsWith('\n\n' + um.vao.join('\n')));
const muitos = pedido({ tirar: [], alvos: {}, produtos: Object.fromEntries(Array.from({ length: 300 }, (_, n) => [`/produto-de-nome-comprido_${n}/`, { slug: 'tv' }])) }, 'https://site');
assert.ok(muitos.url.length <= 6000 && muitos.vao.length > 20 && muitos.total === 300);

const marcaDe = new Function('semAcento', `${fs.readFileSync(`${__dirname}/public/marcas.js`, 'utf8')}; return marcaDe;`)((t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase());
for (const [nome, marca] of [
  ['Tênis Nike Air Max', 'Nike'], ["Pijama Carter's 2R517110", "Carter's"], ['Calca Carter s 9M', "Carter's"], ['Perfume Maison Alhambra Salvo 100ML', 'Maison Alhambra'],
  ['Camiseta Polo Lacoste Masculina', 'Lacoste'], ['U.s Polo Cartera Assn Navy', 'U.S. Polo Assn'], ['Boss Camisa Slim', 'Hugo Boss'], ['Celular Redmi Note 15 Red', 'Xiaomi'],
  ['Short Pull&Bear XS', 'Pull&Bear'], ['Perfume Brand Collection 123 Versace Eros', 'Brand Collection'], ['Camiseta Classic Red XS', ''], ['Hub USB-C 4 Portas', ''], ['', ''],
]) assert.strictEqual(marcaDe(nome), marca, nome);
console.log('tela ok');
