'use strict';
// Aba Catálogo: categorias inteiras do site. Usa as funções de app.js (usd, emReal, esc...).
const catalogo = { indice: null, falhou: false, grupo: null, itens: [], mostrar: POR_VEZ, pedido: 0 };
const cache = new Map(); // "categoria|data da leitura" -> itens já baixados
const milhar = (n) => n.toLocaleString('pt-BR');
const categoriasDe = (grupo) => grupo === 'Tudo'
  ? Object.assign({}, ...Object.values(catalogo.indice.grupos)) : catalogo.indice.grupos[grupo];

async function baixarCategoria(slug, nome) {
  const info = catalogo.indice.categorias[slug];
  if (!info?.itens) return [];
  const chave = `${slug}|${info.lido_em}`;
  if (!cache.has(chave)) {
    const r = await fetch(`data/catalogo/${slug}.json`, { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    const { colunas, itens } = await r.json();
    for (const velha of cache.keys()) if (velha.startsWith(slug + '|')) cache.delete(velha);
    const antigas = {};
    // Produto que junta várias lojas não entra: cada oferta tem o link da própria loja.
    cache.set(chave, itens.filter((linha) => linha[0].includes('__')).map((linha) => {
      const i = Object.fromEntries(colunas.map((c, n) => [c, linha[n]]));
      i.slug = slug;
      i.categoria = nome;
      i.url = catalogo.indice.site + i.link;
      i.chave = i.link;
      i.estoque = true; // a listagem do site só traz o que tem preço
      i.foto = i.foto && catalogo.indice.fotos + i.foto;
      if (colunas.includes('ofertas')) { // arquivo ainda no formato antigo, com o nome da loja no lugar do código
        i.lojaId = semAcento(i.loja).replace(/[^a-z0-9]+/g, '-');
        antigas[i.lojaId] = i.loja;
      } else { i.lojaId = i.loja; i.loja = nomesLojas[i.loja] || i.loja; }
      i.texto = semAcento(`${i.nome} ${i.loja} ${nome}`);
      i.queda = mudancaRecente(i);
      i.marca = marcaDe(i.nome);
      return i;
    }));
    if (Object.keys(antigas).length) aprenderLojas(antigas);
  }
  return cache.get(chave);
}
async function abrirGrupo(grupo, manterQuantidade) {
  const pedido = ++catalogo.pedido; // se clicar em outro grupo no meio, este resultado é descartado
  catalogo.grupo = grupo;
  const categorias = Object.entries(categoriasDe(grupo));
  $('cat-grupos').innerHTML = ['Tudo', ...Object.keys(catalogo.indice.grupos)]
    .map((g) => `<button type="button" data-grupo="${esc(g)}" aria-pressed="${g === grupo}">${esc(g)}</button>`).join('');
  const escolhida = $('cat-categoria').value;
  $('cat-categoria').innerHTML = '<option value="">Todas</option>' + categorias
    .map(([slug, nome]) => `<option value="${esc(slug)}">${esc(nome)} (${milhar(catalogo.indice.categorias[slug]?.itens || 0)})</option>`).join('');
  $('cat-categoria').value = categorias.some(([s]) => s === escolhida) ? escolhida : '';
  if (!manterQuantidade) $('cat-contagem').textContent = 'Carregando…';
  try {
    const partes = await Promise.all(categorias.map(([slug, nome]) => baixarCategoria(slug, nome)));
    if (pedido !== catalogo.pedido) return;
    catalogo.itens = partes.flat();
    catalogo.falhou = false;
    marcasDaCategoria();
    desenharCatalogo(manterQuantidade);
  } catch {
    if (pedido !== catalogo.pedido) return;
    catalogo.falhou = true; // a próxima checagem automática tenta de novo
    $('cat-contagem').textContent = 'Não consegui carregar esta categoria. Vou tentar de novo em 1 minuto.';
  }
}
const marcasDaCategoria = () => desenharMarcas($('cat-marca'), catalogo.itens.filter((i) => !$('cat-categoria').value || i.slug === $('cat-categoria').value));
function desenharCatalogo(manterQuantidade) {
  if (!catalogo.indice) return;
  if (!manterQuantidade) catalogo.mostrar = POR_VEZ;
  const termos = semAcento($('cat-busca').value).split(/\s+/).filter(Boolean);
  const [min, max] = [numero($('cat-min').value) ?? 0, numero($('cat-max').value) ?? Infinity];
  const slug = $('cat-categoria').value, baixou = $('cat-baixou').checked, marca = $('cat-marca').value;
  const ordens = {
    menor: (a, b) => a.preco - b.preco,
    maior: (a, b) => b.preco - a.preco,
    queda: (a, b) => a.queda - b.queda,
    nome: (a, b) => a.nome < b.nome ? -1 : a.nome > b.nome ? 1 : a.preco - b.preco,
  };
  const lista = catalogo.itens.filter((i) => (!slug || i.slug === slug) && i.preco >= min && i.preco <= max
    && (!baixou || i.queda < 0) && lojaPassa(i.lojaId) && marcaPassa(i.marca, marca) && termos.every((t) => i.texto.includes(t))).sort(ordens[$('cat-ordem').value]);
  $('cat-contagem').textContent = `${milhar(lista.length)} oferta${lista.length === 1 ? '' : 's'}`;
  $('cat-lista').innerHTML = lista.slice(0, catalogo.mostrar).map(htmlOferta).join('')
    || `<p class="vazio">${catalogo.itens.length ? nadaEncontrado() : 'Esta parte do catálogo ainda não foi lida.'}</p>`;
  $('cat-mais').hidden = lista.length <= catalogo.mostrar;
  if (!$('aba-catalogo').hidden) desenharResumo([catalogo.grupo, slug && catalogo.itens.find((i) => i.slug === slug)?.categoria, textoMarca(marca), baixou && 'só os que baixaram', (min > 0 || max < Infinity) && 'faixa de preço']);
}
async function carregarCatalogo() {
  try {
    const r = await fetch('data/catalogo/indice.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    const novo = await r.json();
    if (!catalogo.falhou && JSON.stringify(novo) === JSON.stringify(catalogo.indice)) return;
    catalogo.indice = novo;
  } catch {
    if (!catalogo.indice) $('cat-contagem').textContent = 'O catálogo ainda não foi lido. A primeira leitura leva algumas horas; cada categoria aparece quando termina.';
    return;
  }
  const { grupos, categorias } = catalogo.indice;
  const slugs = Object.values(grupos).flatMap(Object.keys), prontas = slugs.filter((s) => categorias[s]?.lido_em);
  const erros = slugs.filter((s) => categorias[s]?.erro);
  const total = Object.values(categorias).reduce((s, c) => s + c.itens, 0);
  $('cat-situacao').textContent = `${milhar(total)} ofertas · ${prontas.length} de ${slugs.length} categorias lidas`
    + (erros.length ? ` · ⚠ com erro: ${erros.map((s) => `${s} (${categorias[s].erro})`).join('; ')}` : '');
  const lojas = Object.keys(catalogo.indice.lojas || {}).length;
  if (lojas) $('banner-texto').textContent = `${milhar(total)} ofertas de ${milhar(lojas)} lojas do outro lado da ponte.`;
  aprenderLojas(catalogo.indice.lojas || {});
  await abrirGrupo(catalogo.grupo || Object.keys(grupos)[0], Boolean(catalogo.grupo));
}

// ---------- Abas ----------
function mostrarAba(nome) {
  for (const b of document.querySelectorAll('[data-aba]')) b.setAttribute('aria-pressed', b.dataset.aba === nome);
  for (const el of document.querySelectorAll('[data-so]')) el.hidden = el.dataset.so !== nome;
  $('aba-acompanhados').hidden = nome !== 'acompanhados';
  $('aba-catalogo').hidden = nome !== 'catalogo';
  // Redesenha ao trocar de aba: as caixas "Acompanhar" podem ter mudado na outra.
  if (nome === 'acompanhados') { if (banco) desenharLista(); return; }
  desenharCatalogo(true);
  carregarCatalogo();
}
function irPara(nome) {
  history.replaceState(null, '', `#${nome}`);
  mostrarAba(nome);
  fecharGaveta();
  scrollTo(0, 0);
}
for (const b of document.querySelectorAll('[data-aba]')) b.addEventListener('click', () => irPara(b.dataset.aba));
$('cat-grupos').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) { $('cat-categoria').value = ''; abrirGrupo(b.dataset.grupo); }
});
$('cat-lista').addEventListener('change', (e) => {
  const { slug, nome, preco } = catalogo.itens.find((i) => i.chave === e.target.dataset.acompanhar);
  marcar(e.target.dataset.acompanhar, { slug, nome, preco });
});
let esperaDigitar;
for (const id of ['cat-busca', 'cat-min', 'cat-max']) {
  $(id).addEventListener('input', () => { clearTimeout(esperaDigitar); esperaDigitar = setTimeout(() => desenharCatalogo(), 200); });
}
$('cat-categoria').addEventListener('change', marcasDaCategoria); // antes de redesenhar a lista
for (const id of ['cat-categoria', 'cat-marca', 'cat-ordem', 'cat-baixou']) $(id).addEventListener('change', () => desenharCatalogo());
$('cat-mais').addEventListener('click', () => { catalogo.mostrar += POR_VEZ; desenharCatalogo(true); });
$('dolar-tipo').addEventListener('change', () => desenharCatalogo(true));
$('dolar-manual').addEventListener('input', () => desenharCatalogo(true));
mostrarAba(location.hash === '#acompanhados' ? 'acompanhados' : 'catalogo');
setInterval(() => { if (!$('aba-catalogo').hidden) carregarCatalogo(); }, 60000);
