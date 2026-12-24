'use strict';
// Aba Catálogo: categorias inteiras do site. Usa as funções de app.js (usd, emReal, esc...).
const POR_VEZ = 50;
const FAVORITOS = '★ Favoritos';
const catalogo = { indice: null, falhou: false, grupo: null, itens: [], mostrar: POR_VEZ, pedido: 0 };
const cache = new Map(); // "categoria|data da leitura" -> itens já baixados
// Queda ou alta em %, só se o preço mudou há no máximo 7 dias; mudança antiga não é novidade.
function mudancaRecente(i, agora = Date.now()) {
  return i.anterior && agora - Date.parse(i.mudou_em) <= 8 * 864e5 ? (i.preco - i.anterior) / i.anterior * 100 : 0;
}
const milhar = (n) => n.toLocaleString('pt-BR');
function categoriasDe(grupo) {
  const todas = Object.assign({}, ...Object.values(catalogo.indice.grupos));
  if (grupo === 'Tudo') return todas;
  if (grupo !== FAVORITOS) return catalogo.indice.grupos[grupo];
  const usadas = new Set(Object.values(prefs.produtos).map((f) => f.slug));
  return Object.fromEntries(Object.entries(todas).filter(([slug]) => usadas.has(slug)));
}
// Um item por favorito: o do catálogo; se não estiver lá, o dos acompanhados; se em nenhum, o preço de quando foi favoritado.
function itensFavoritos(favoritos, itens, precos) {
  const achados = new Map(itens.filter((i) => favoritos[i.link]?.slug === i.slug).map((i) => [i.link, i]));
  return Object.entries(favoritos).map(([chave, f]) => achados.get(chave) || {
    ...f, link: chave, preco: precos[chave] ?? f.preco, ofertas: 0, queda: 0, categoria: '',
    loja: precos[chave] == null ? 'Fora do catálogo · preço de quando você favoritou' : 'Acompanhado',
  });
}

async function baixarCategoria(slug, nome) {
  const info = catalogo.indice.categorias[slug];
  if (!info?.itens) return [];
  const chave = `${slug}|${info.lido_em}`;
  if (!cache.has(chave)) {
    const r = await fetch(`data/catalogo/${slug}.json`, { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    const { colunas, itens } = await r.json();
    for (const velha of cache.keys()) if (velha.startsWith(slug + '|')) cache.delete(velha);
    cache.set(chave, itens.map((linha) => {
      const i = Object.fromEntries(colunas.map((c, n) => [c, linha[n]]));
      i.slug = slug;
      i.categoria = nome;
      i.texto = semAcento(`${i.nome} ${i.loja} ${nome}`);
      i.queda = mudancaRecente(i);
      return i;
    }));
  }
  return cache.get(chave);
}
async function abrirGrupo(grupo, manterQuantidade) {
  const pedido = ++catalogo.pedido; // se clicar em outro grupo no meio, este resultado é descartado
  catalogo.grupo = grupo;
  const categorias = Object.entries(categoriasDe(grupo));
  $('cat-grupos').innerHTML = [FAVORITOS, 'Tudo', ...Object.keys(catalogo.indice.grupos)]
    .map((g) => `<button type="button" data-grupo="${esc(g)}" aria-pressed="${g === grupo}">${esc(g)}</button>`).join('');
  const escolhida = $('cat-categoria').value;
  const quantos = (slug) => grupo === FAVORITOS
    ? Object.values(prefs.produtos).filter((f) => f.slug === slug).length : catalogo.indice.categorias[slug]?.itens || 0;
  $('cat-categoria').innerHTML = '<option value="">Todas</option>' + categorias
    .map(([slug, nome]) => `<option value="${esc(slug)}">${esc(nome)} (${milhar(quantos(slug))})</option>`).join('');
  $('cat-categoria').value = categorias.some(([s]) => s === escolhida) ? escolhida : '';
  if (!manterQuantidade) $('cat-contagem').textContent = 'Carregando…';
  try {
    const partes = await Promise.all(categorias.map(([slug, nome]) => baixarCategoria(slug, nome)));
    if (pedido !== catalogo.pedido) return;
    catalogo.itens = partes.flat();
    if (grupo === FAVORITOS) {
      const precos = Object.fromEntries((banco?.products || []).map((p) => [chaveDe(p), p.lowest_usd]));
      catalogo.itens = itensFavoritos(prefs.produtos, catalogo.itens, precos).map((i) => ({ ...i, texto: i.texto || semAcento(i.nome) }));
    }
    catalogo.falhou = false;
    desenharCatalogo(manterQuantidade);
  } catch {
    if (pedido !== catalogo.pedido) return;
    catalogo.falhou = true; // a próxima checagem automática tenta de novo
    $('cat-contagem').textContent = 'Não consegui carregar esta categoria. Vou tentar de novo em 1 minuto.';
  }
}
function desenharCatalogo(manterQuantidade) {
  if (!catalogo.indice) return;
  if (!manterQuantidade) catalogo.mostrar = POR_VEZ;
  const termos = semAcento($('cat-busca').value).split(/\s+/).filter(Boolean);
  const [min, max] = [numero($('cat-min').value) ?? 0, numero($('cat-max').value) ?? Infinity];
  const slug = $('cat-categoria').value, baixou = $('cat-baixou').checked;
  const ordens = {
    ofertas: (a, b) => b.ofertas - a.ofertas || a.preco - b.preco,
    menor: (a, b) => a.preco - b.preco,
    maior: (a, b) => b.preco - a.preco,
    queda: (a, b) => a.queda - b.queda,
  };
  const lista = catalogo.itens.filter((i) => (!slug || i.slug === slug) && i.preco >= min && i.preco <= max
    && (!baixou || i.queda < 0) && termos.every((t) => i.texto.includes(t))).sort(ordens[$('cat-ordem').value]);
  $('cat-contagem').textContent = `${milhar(lista.length)} produto${lista.length === 1 ? '' : 's'}`;
  $('cat-lista').innerHTML = lista.slice(0, catalogo.mostrar).map(htmlItem).join('')
    || `<p class="vazio">${catalogo.itens.length ? 'Nenhum produto com esses filtros.' : catalogo.grupo === FAVORITOS ? 'Nenhum favorito ainda. Toque na ☆ de um produto.' : 'Esta parte do catálogo ainda não foi lida.'}</p>`;
  $('cat-mais').hidden = lista.length <= catalogo.mostrar;
}
function htmlItem(i) {
  const foto = i.foto ? link(i.foto.startsWith('https://') ? i.foto : catalogo.indice.fotos + i.foto) : '';
  const mudou = i.queda
    ? `<div class="delta ${i.queda < 0 ? 'caiu' : 'subiu'}">${i.queda < 0 ? '▼' : '▲'} ${Math.abs(i.queda).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% desde ${diaMes(i.mudou_em)}</div>` : '';
  return `<div class="card item">
    ${foto ? `<img class="foto" src="${foto}" alt="" loading="lazy" width="64" height="64">` : '<div class="foto sem-foto">sem foto</div>'}
    <div><a class="nome" href="${link(catalogo.indice.site + i.link)}" target="_blank" rel="noopener">${esc(i.nome)}</a>
      <div class="meta">${i.categoria ? `<span>${esc(i.categoria)}</span>` : ''}<span>${i.loja ? esc(i.loja) : `${i.ofertas} oferta${i.ofertas === 1 ? '' : 's'}`}</span></div></div>
    <div class="valores"><div class="usd">${usd(i.preco)}</div><div class="brl">${emReal(i.preco)}</div>${mudou}</div>
    ${botaoFavorito(i.link, i.nome)}</div>`;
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
  $('cat-situacao').textContent = `${milhar(total)} produtos · ${prontas.length} de ${slugs.length} categorias lidas`
    + (erros.length ? ` · ⚠ com erro: ${erros.map((s) => `${s} (${categorias[s].erro})`).join('; ')}` : '');
  await abrirGrupo(catalogo.grupo || Object.keys(grupos)[0], Boolean(catalogo.grupo));
}

// ---------- Abas ----------
function mostrarAba(nome) {
  for (const b of $('abas').children) b.setAttribute('aria-pressed', b.dataset.aba === nome);
  $('aba-acompanhados').hidden = nome !== 'acompanhados';
  $('aba-catalogo').hidden = nome !== 'catalogo';
  // Redesenha ao trocar de aba: as estrelas podem ter mudado na outra.
  if (nome === 'acompanhados') { if (banco) desenharLista(); return; }
  if (catalogo.grupo) abrirGrupo(catalogo.grupo, true);
  carregarCatalogo();
}
$('abas').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  history.replaceState(null, '', `#${b.dataset.aba}`);
  mostrarAba(b.dataset.aba);
});
$('cat-grupos').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (b) { $('cat-categoria').value = ''; abrirGrupo(b.dataset.grupo); }
});
$('cat-lista').addEventListener('click', (e) => {
  const b = e.target.closest('[data-produto]');
  if (!b) return;
  const { slug, nome, foto, preco } = catalogo.itens.find((i) => i.link === b.dataset.produto);
  alternarFavorito(b, { slug, nome, foto, preco });
});
let esperaDigitar;
for (const id of ['cat-busca', 'cat-min', 'cat-max']) {
  $(id).addEventListener('input', () => { clearTimeout(esperaDigitar); esperaDigitar = setTimeout(() => desenharCatalogo(), 200); });
}
for (const id of ['cat-categoria', 'cat-ordem', 'cat-baixou']) $(id).addEventListener('change', () => desenharCatalogo());
$('cat-mais').addEventListener('click', () => { catalogo.mostrar += POR_VEZ; desenharCatalogo(true); });
$('dolar-tipo').addEventListener('change', () => desenharCatalogo(true));
$('dolar-manual').addEventListener('input', () => desenharCatalogo(true));
mostrarAba(location.hash === '#acompanhados' ? 'acompanhados' : 'catalogo');
setInterval(() => { if (!$('aba-catalogo').hidden) carregarCatalogo(); }, 60000);
