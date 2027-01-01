'use strict';
const $ = (id) => document.getElementById(id);
const CHAVE = 'tracker-paraguai';
const HORAS_ATRASADO = 13; // a rodada é a cada 6 h; duas falhas seguidas já viram alerta

// Preferências guardadas só neste navegador (localStorage).
const prefs = {
  favoritas: [], // ids das lojas confiáveis
  produtos: {}, tirar: [], enviado: [], alvos: {}, loja: '', dolarTipo: 'commercial_brl', dolarManual: null,
  soConfiaveis: false, ocultar: true, ordem: 'preco', graficoEmReal: false,
  menuFechado: false, filtrosAbertos: null, // null = aberto só em tela grande
};
try { Object.assign(prefs, JSON.parse(localStorage.getItem(CHAVE))); } catch { /* sem dados salvos ou bloqueado */ }
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(prefs)); } catch { avisar('O navegador não deixou salvar'); }
}

let banco = null;
let categoria = '';
const POR_VEZ = 50;
let mostrar = POR_VEZ;
const abertos = new Set();
const vistas = new Map(); // link -> oferta já desenhada, para o botão Copiar

const usd = (v) => v == null ? '—' : 'US$ ' + v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const emReal = (v) => v == null || !cotacao() ? '—' : (v * cotacao()).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const link = (u) => /^https:\/\//.test(u || '') ? esc(u) : '#';
const semAcento = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const diaMes = (iso) => iso.split('-').reverse().join('/');
// Aceita "1.234,56", "1.200" (mil e duzentos), "5,80" e "5.80".
// Na cotação do dólar, "5.659" é decimal: ali milhar = false.
function numero(texto, milhar = true) {
  const t = texto.trim();
  const v = Number(t.includes(',') || (milhar && /^[1-9]\d{0,2}(\.\d{3})+$/.test(t)) ? t.replaceAll('.', '').replace(',', '.') : t);
  return v > 0 && Number.isFinite(v) ? v : null;
}
function cotacao() {
  return prefs.dolarTipo === 'manual' ? prefs.dolarManual : banco?.meta.exchange_rate?.[prefs.dolarTipo];
}
let relogioAviso;
function avisar(texto) {
  $('aviso').textContent = texto;
  clearTimeout(relogioAviso);
  relogioAviso = setTimeout(() => { $('aviso').textContent = ''; }, 2500);
}

// ---------- Escolher os acompanhados ----------
// A lista de verdade fica no robô. Aqui ficam só as mudanças ainda não aplicadas:
// prefs.produtos = para entrar, prefs.tirar = para sair, prefs.alvos = preço-alvo novo (0 tira o alvo). A chave é o endereço do produto no site.
const REPOSITORIO = 'https://github.com/1gords/PY-PRICES';
const chaveDe = (p) => new URL(p.source_url).pathname;
let doRobo = new Set();
const acompanhado = (chave) => doRobo.has(chave) ? !prefs.tirar.includes(chave) : chave in prefs.produtos;
function caixaAcompanhar(chave, nome, texto = 'Acompanhar') {
  return `<label class="acompanhar"><input type="checkbox" data-acompanhar="${esc(chave)}" ${acompanhado(chave) ? 'checked' : ''} aria-label="${texto} ${esc(nome)}"> ${texto}</label>`;
}
function marcar(chave, dados) {
  if (doRobo.has(chave)) prefs.tirar = prefs.tirar.includes(chave) ? prefs.tirar.filter((c) => c !== chave) : [...prefs.tirar, chave];
  else if (chave in prefs.produtos) delete prefs.produtos[chave];
  else prefs.produtos[chave] = dados;
  salvar(); desenharEnvio();
}
// O que o robô já aplicou deixa de ser mudança pendente.
function conferirPendentes() {
  doRobo = new Set(banco.products.map(chaveDe));
  for (const chave of Object.keys(prefs.produtos)) if (doRobo.has(chave)) delete prefs.produtos[chave];
  for (const p of banco.products) {
    const chave = chaveDe(p);
    if (p.id in prefs.alvos) prefs.alvos[chave] = prefs.alvos[p.id]; // alvos antigos eram guardados pelo número
    if (prefs.alvos[chave] === (p.target_usd ?? 0)) delete prefs.alvos[chave];
  }
  for (const chave of Object.keys(prefs.alvos)) if (!doRobo.has(chave)) delete prefs.alvos[chave];
  prefs.tirar = prefs.tirar.filter((c) => doRobo.has(c));
  salvar();
}
// Endereço que abre o pedido já preenchido no GitHub. Ele não aceita endereço muito longo: o que não couber vai no próximo envio.
function montarPedido({ produtos, tirar, alvos }, repositorio) {
  const linhas = [...tirar.map((c) => `- ${c}`), ...Object.entries(alvos).filter(([c]) => !tirar.includes(c)).map(([c, v]) => `= ${Number(v.toFixed(2))} ${c}`), ...Object.entries(produtos).map(([c, f]) => `+ ${f.slug || 'outros'} ${c}`)];
  const endereco = (n) => `${repositorio}/issues/new?title=${encodeURIComponent('Acompanhar: mudar a lista')}&body=${encodeURIComponent(`Clique em Create para enviar. Não mude as linhas abaixo.\n\n${linhas.slice(0, n).join('\n')}`)}`;
  let n = linhas.length;
  while (n > 1 && endereco(n).length > 6000) n--;
  return { url: endereco(n), vao: linhas.slice(0, n), total: linhas.length };
}
function desenharEnvio() {
  const novos = Object.entries(prefs.produtos), { url, vao, total } = montarPedido(prefs, REPOSITORIO), alvos = Object.keys(prefs.alvos).length;
  const enviado = total > 0 && vao.every((l) => prefs.enviado.includes(l));
  $('envio').hidden = !total;
  $('envio-texto').textContent = enviado ? 'Enviado? A mudança aparece em uns 5 minutos.'
    : [novos.length && `${novos.length} para acompanhar`, prefs.tirar.length && `${prefs.tirar.length} para tirar`, alvos && `${alvos} preço${alvos > 1 ? 's' : ''}-alvo`].filter(Boolean).join(' · ')
      + (vao.length < total ? ` (vão ${vao.length} por vez)` : '');
  $('envio-botao').href = url;
  $('envio-botao').textContent = enviado ? 'Enviar de novo' : 'Enviar';
  $('esperando').innerHTML = novos.length ? `<h3 class="rotulo">Esperando o robô</h3>${novos.map(([chave, f]) => `<div class="card item simples">
    <div><a class="nome" href="https://www.comprasparaguai.com.br${esc(chave)}" target="_blank" rel="noopener">${esc(f.nome)}</a></div>
    <div class="valores"><div class="usd">${usd(f.preco)}</div>${caixaAcompanhar(chave, f.nome)}</div></div>`).join('')}` : '';
}
$('envio-botao').addEventListener('click', () => {
  prefs.enviado = montarPedido(prefs, REPOSITORIO).vao;
  salvar();
  setTimeout(desenharEnvio, 500); // depois de o navegador abrir o link
});
$('esperando').addEventListener('change', (e) => marcar(e.target.dataset.acompanhar));

// ---------- Lojas confiáveis ----------
const nomesLojas = {}; // id -> nome, de tudo o que já foi carregado
const confiavel = (id) => prefs.favoritas.includes(id);
function aprenderLojas(novas) {
  Object.assign(nomesLojas, novas);
  desenharLojas();
}
const redesenhar = () => { if (banco) desenharLista(); globalThis.desenharCatalogo?.(true); };
function desenharLojas() {
  // A loja escolhida ou confiável continua na lista mesmo se não tiver ofertas agora.
  const ids = [...new Set([...Object.keys(nomesLojas), ...prefs.favoritas, prefs.loja])].filter(Boolean);
  const nome = (id) => nomesLojas[id] || id;
  ids.sort((a, b) => confiavel(b) - confiavel(a) || nome(a).localeCompare(nome(b), 'pt-BR'));
  $('loja').innerHTML = '<option value="">Todas as lojas</option>'
    + ids.map((id) => `<option value="${esc(id)}">${confiavel(id) ? '★ ' : ''}${esc(nome(id))}</option>`).join('');
  $('loja').value = prefs.loja;
  $('lojas-abrir').textContent = `Lojas confiáveis (${prefs.favoritas.length})`;
  const busca = semAcento($('lojas-busca').value);
  $('lojas-lista').innerHTML = ids.filter((id) => semAcento(nome(id)).includes(busca))
    .map((id) => `<label><input type="checkbox" data-loja="${esc(id)}" ${confiavel(id) ? 'checked' : ''}> ${esc(nome(id))}</label>`).join('')
    || '<p class="nota">Nenhuma loja com esse nome.</p>';
}
function alternarConfiavel(id) {
  prefs.favoritas = confiavel(id) ? prefs.favoritas.filter((x) => x !== id) : [...prefs.favoritas, id];
  salvar(); redesenhar();
}
const lojaPassa = (id) => (!prefs.loja || id === prefs.loja) && (!prefs.soConfiaveis || confiavel(id));
const nadaEncontrado = () => prefs.soConfiaveis && !prefs.favoritas.length
  ? 'Você ainda não marcou lojas confiáveis.<br>Toque na ☆ ao lado do nome de uma loja.'
  : 'Nenhuma oferta com esses filtros.<br>Limpe a busca ou desmarque um filtro.';

// ---------- Filtros ----------
// Uma linha por oferta. As duas abas usam o mesmo formato, desenhado por htmlOferta.
function ofertasDe(p) {
  return p.offers.map((o) => ({
    p, url: o.offer_url, chave: chaveDe(p), nome: o.product_name || p.name, categoria: nomeCategoria(p.category_id),
    lojaId: o.store_id, loja: o.store_name, preco: o.price_usd, anterior: o.previous_price_usd, mudou_em: o.changed_on,
    marca: marcaDe(o.product_name || p.name), estoque: o.in_stock, voltou: o.in_stock && o.prev_in_stock === false, foto: o.image_status === 'fallback' ? '' : o.image_url,
  }));
}
const nomeCategoria = (id) => banco.categories.find((c) => c.id === id)?.name;
// Queda ou alta em %, só se o preço mudou há no máximo 7 dias; mudança antiga não é novidade.
function mudancaRecente(i, agora = Date.now()) {
  return i.anterior && agora - Date.parse(i.mudou_em) <= 8 * 864e5 ? (i.preco - i.anterior) / i.anterior * 100 : 0;
}
function filtradas() {
  const termos = semAcento($('busca').value).split(/\s+/).filter(Boolean);
  const ordens = {
    preco: (a, b) => (a.preco ?? Infinity) - (b.preco ?? Infinity),
    queda: (a, b) => mudancaRecente(a) - mudancaRecente(b),
    variacao: (a, b) => Math.abs(mudancaRecente(b) && b.preco - b.anterior) - Math.abs(mudancaRecente(a) && a.preco - a.anterior),
    loja: (a, b) => a.loja.localeCompare(b.loja, 'pt-BR'),
  };
  const daCategoria = banco.products.filter((p) => !categoria || p.category_id === categoria).flatMap(ofertasDe);
  desenharMarcas($('marca'), daCategoria);
  return daCategoria.filter((o) => {
    const texto = semAcento(`${o.p.name} ${o.nome} ${o.loja}`);
    return lojaPassa(o.lojaId) && marcaPassa(o.marca, $('marca').value) && (!prefs.ocultar || o.estoque) && termos.every((t) => texto.includes(t));
  }).sort(ordens.preco).sort(ordens[prefs.ordem]);
}

// ---------- Tela ----------
function desenharSaude() {
  const { last_run_utc: quando, status, errors } = banco.meta;
  const min = Math.max(0, Math.round((Date.now() - new Date(quando)) / 60000));
  const tempo = min < 60 ? `${min}min` : min < 2880 ? `${Math.floor(min / 60)}h` : `${Math.floor(min / 1440)} dias`;
  const atrasado = min > HORAS_ATRASADO * 60;
  const alerta = atrasado || status !== 'ok';
  $('saude').classList.toggle('alerta', alerta);
  $('saude-resumo').innerHTML = `${alerta ? '⚠ ' : ''}Att há ${tempo}` + (errors.length ? `<span class="erros"> · ${errors.length} erro${errors.length > 1 ? 's' : ''}</span>` : '');
  $('saude-detalhe').innerHTML = `<p>Última leitura: ${new Date(quando).toLocaleString('pt-BR')}</p>`
    + (atrasado ? '<p>A leitura automática está atrasada.</p>' : '')
    + (errors.length ? `<ul>${errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : '<p>Sem erros.</p>')
    + (banco.alerts_config ? `<p>Avisos: ${Object.entries(banco.alerts_config.channels).map(([c, ligado]) => `${c === 'telegram' ? 'Telegram' : 'Discord'} ${ligado ? 'ligado' : 'sem chave'}`).join(' · ')}</p>` : '');
}
function desenharFiltros() {
  $('categorias').innerHTML = [{ id: '', name: 'Todas' }, ...banco.categories]
    .map((c) => `<button type="button" data-categoria="${esc(c.id)}" aria-pressed="${c.id === categoria}">${esc(c.name)}</button>`).join('');
  aprenderLojas(Object.fromEntries(banco.stores.map((s) => [s.id, s.name])));
}
function desenharDolar() {
  const taxas = banco.meta.exchange_rate;
  for (const [tipo, nome] of [['commercial_brl', 'Comercial'], ['tourism_brl', 'Turismo']]) {
    const v = taxas?.[tipo];
    // O turismo pode ser de outro dia, quando a cotação vem do Banco Central.
    const quando = taxas?.tourism_updated_at;
    const velho = tipo === 'tourism_brl' && quando && quando !== taxas.updated_at ? ` (de ${new Date(quando).toLocaleDateString('pt-BR').slice(0, 5)})` : '';
    $('dolar-tipo').querySelector(`[value=${tipo}]`).textContent = nome + (v ? ` R$ ${v.toFixed(2).replace('.', ',')}${velho}` : ' (sem dados)');
  }
  $('dolar-tipo').value = prefs.dolarTipo;
  desenharCotacao();
}
function desenharCotacao() {
  $('dolar-resumo').textContent = cotacao() ? cotacao().toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '—';
}
// Topo do menu: os produtos acompanhados, com o menor preço de cada um.
function desenharMenuProdutos() {
  $('menu-produtos').innerHTML = banco.products.map((p) => `<button type="button" data-produto="${esc(p.name)}"><span>${esc(p.name)}</span><span class="numero">${usd(p.lowest_usd)}</span></button>`).join('')
    || '<p class="nota">Marque "Acompanhar" em uma oferta do Catálogo.</p>';
}
// O que está filtrado agora, para ler mesmo com os filtros recolhidos.
function desenharResumo(partes) {
  $('filtros-resumo').textContent = [...partes, prefs.loja && (nomesLojas[prefs.loja] || prefs.loja), prefs.soConfiaveis && 'só confiáveis'].filter(Boolean).join(' · ');
}
const textoMarca = (v) => v === '-' ? 'sem marca' : v;
function htmlVariacao(o) {
  const pct = mudancaRecente(o);
  if (!pct) return '<div class="delta parado">sem mudança</div>';
  return `<div class="delta ${pct < 0 ? 'caiu' : 'subiu'}">${pct < 0 ? '▼' : '▲'} ${usd(Math.abs(o.preco - o.anterior))} (${Math.abs(pct).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%) desde ${diaMes(o.mudou_em).slice(0, 5)}</div>`;
}
// Foto que falta ou não abre vira este quadro, do mesmo tamanho.
const SEM_FOTO = '<div class="foto sem-foto" aria-hidden="true"><svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5"/><path d="M21 16l-5-5-9 9"/></svg></div>';
const htmlFoto = (url) => /^https:\/\//.test(url || '') ? `<img class="foto" src="${esc(url)}" alt="" loading="lazy" width="72" height="72">` : SEM_FOTO;
document.addEventListener('error', (e) => { if (e.target.matches?.('img.foto')) e.target.outerHTML = SEM_FOTO; }, true);
function minimo30(p) {
  // Só vale como selo se o preço já foi maior no período; preço parado não é novidade.
  const inicio = new Date(new Date(banco.meta.last_run_utc) - 30 * 864e5).toISOString().slice(0, 10);
  return p.lowest_usd != null && p.lowest_usd <= p.min_30d_usd
    && p.history.some((h) => h.date >= inicio && h.min_usd > p.lowest_usd);
}
const alvoDe = (p) => prefs.alvos[chaveDe(p)] ?? p.target_usd ?? 0;
function htmlOferta(o) {
  vistas.set(o.url, o);
  const { p } = o, ok = confiavel(o.lojaId), alvo = p && alvoDe(p);
  const selos = [
    ok && '<span class="selo confiavel">Loja confiável</span>',
    p && o.preco === p.lowest_usd && o.estoque && minimo30(p) && '<span class="selo">MENOR 30D</span>',
    o.voltou && '<span class="selo">VOLTOU</span>',
    alvo > 0 && o.estoque && o.preco <= alvo && '<span class="selo">NO ALVO</span>',
    p?.stale && '<span class="selo velho">⚠ DADO ANTIGO</span>',
  ].filter(Boolean).join('');
  const miolo = `${htmlFoto(o.foto)}
    <div><a class="nome" href="${link(o.url)}" target="_blank" rel="noopener">${esc(o.nome)}</a>
      <div class="meta loja"><button type="button" class="estrela" data-confiavel="${esc(o.lojaId)}" aria-pressed="${ok}" aria-label="Loja confiável: ${esc(o.loja)}">${ok ? '★' : '☆'}</button><span>${esc(o.loja)}</span></div>
      <div class="meta"><span>${esc(o.categoria)}</span><span>${o.estoque ? 'Disponível' : 'Indisponível'}</span>${selos}</div></div>
    <div class="valores"><div class="usd">${usd(o.preco)}</div><div class="brl">${emReal(o.preco)}</div>${htmlVariacao(o)}
      <div class="botoes">${caixaAcompanhar(o.chave, o.nome, p?.offers.length > 1 ? 'Acompanhar todas' : 'Acompanhar')}
        <button type="button" class="copiar" data-copiar aria-label="Copiar resumo e link de ${esc(o.nome)}, ${esc(o.loja)}">Copiar</button></div></div>`;
  const classe = `card${o.estoque ? '' : ' sem-estoque'}`;
  return p ? `<details class="${classe}" data-url="${esc(o.url)}" data-id="${esc(p.id)}" ${abertos.has(o.url) ? 'open' : ''}><summary>${miolo}
      <span class="abrir">Histórico e preço-alvo</span></summary><div class="corpo"></div></details>`
    : `<div class="${classe} item" data-url="${esc(o.url)}">${miolo}</div>`;
}
function htmlCorpo(p) {
  const alvo = alvoDe(p);
  return `<div class="acoes">
      <div class="moeda" role="group" aria-label="Moeda do gráfico">
        <button type="button" data-moeda="usd" aria-pressed="${!prefs.graficoEmReal}">US$</button><button type="button" data-moeda="brl" aria-pressed="${prefs.graficoEmReal}">R$</button></div>
      <label>Meu alvo US$ <input data-alvo inputmode="decimal" autocomplete="off" value="${alvo ? String(alvo).replace('.', ',') : ''}"></label>
    </div>
    ${p.offers.length > 1 ? `<p class="nota">${esc(p.name)}: menor preço entre todas as lojas. O alvo vale para todas.</p>` : ''}
    ${htmlGrafico(p)}`;
}

// ---------- Gráfico ----------
const L = 800, A = 170, BORDA = { e: 8, d: 8, t: 22, b: 24 };
const valorGrafico = (v) => prefs.graficoEmReal ? emReal(v) : usd(v);
function pontosGrafico(p) {
  const h = p.history, t = h.map((x) => Date.parse(x.date)), v = h.map((x) => x.min_usd);
  const [t0, t1, v0, v1] = [t[0], t.at(-1), Math.min(...v), Math.max(...v)];
  return h.map((x, i) => ({
    ...x,
    x: t1 === t0 ? L / 2 : BORDA.e + (t[i] - t0) / (t1 - t0) * (L - BORDA.e - BORDA.d),
    y: v1 === v0 ? A / 2 : BORDA.t + (v1 - v[i]) / (v1 - v0) * (A - BORDA.t - BORDA.b),
  }));
}
function htmlGrafico(p) {
  if (!p.history.length) return '<p class="leitura">Ainda sem histórico.</p>';
  const pts = pontosGrafico(p), ult = pts.at(-1);
  const v = p.history.map((h) => h.min_usd), max = Math.max(...v), min = Math.min(...v);
  const grade = (y) => `<line class="grade" x1="0" x2="${L}" y1="${y}" y2="${y}"/>`;
  return `<p class="leitura" data-leitura>${diaMes(ult.date)}: ${valorGrafico(ult.min_usd)}</p>
    <p class="nota" style="margin:0">Maior ${valorGrafico(max)} · Menor ${valorGrafico(min)}</p>
    <svg class="grafico" viewBox="0 0 ${L} ${A}" preserveAspectRatio="none" role="img" aria-label="Menor preço de ${diaMes(pts[0].date)} a ${diaMes(ult.date)}. Maior ${valorGrafico(max)}, menor ${valorGrafico(min)}.">
      ${grade(BORDA.t)}${grade(A - BORDA.b)}
      <polyline class="serie" vector-effect="non-scaling-stroke" points="${pts.map((q) => `${q.x},${q.y}`).join(' ')}"/>
      <line class="mira" vector-effect="non-scaling-stroke" x1="${ult.x}" x2="${ult.x}" y1="${BORDA.t}" y2="${A - BORDA.b}"/>
    </svg>
    <details class="pontos"><summary>Ver histórico em tabela</summary><table><tbody>${[...p.history].reverse()
      .map((h) => `<tr><td>${diaMes(h.date)}</td><td class="num">${valorGrafico(h.min_usd)}</td></tr>`).join('')}</tbody></table>
      Datas no dia 1º, antes do início do acompanhamento, são o menor preço do mês segundo o Compras Paraguai.</details>`;
}
function moverMira(svg, clientX) {
  const caixa = svg.getBoundingClientRect(), x = (clientX - caixa.left) / caixa.width * L;
  const pts = pontosGrafico(produtoDe(svg));
  const q = pts.reduce((a, b) => Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a);
  const mira = svg.querySelector('.mira');
  mira.setAttribute('x1', q.x); mira.setAttribute('x2', q.x);
  svg.parentElement.querySelector('[data-leitura]').textContent = `${diaMes(q.date)}: ${valorGrafico(q.min_usd)}`;
}

const cardDe = (el) => el.closest('.card');
const produtoDe = (el) => banco.products.find((p) => p.id === cardDe(el).dataset.id);
function preencher(card) {
  card.querySelector('.corpo').innerHTML = htmlCorpo(produtoDe(card));
}
function desenharLista() {
  const ofertas = filtradas();
  if (!$('aba-acompanhados').hidden) desenharResumo([nomeCategoria(categoria) || 'Todas as categorias', textoMarca($('marca').value), prefs.ocultar && 'só disponíveis']);
  $('contagem').textContent = `${ofertas.length} oferta${ofertas.length === 1 ? '' : 's'}`;
  $('lista').innerHTML = ofertas.slice(0, mostrar).map(htmlOferta).join('')
    || `<p class="vazio">${banco.products.length ? nadaEncontrado() : 'Nenhum produto acompanhado.<br>Marque "Acompanhar" em uma oferta do Catálogo.'}</p>`;
  $('mais').hidden = ofertas.length <= mostrar;
  document.querySelectorAll('#lista .card[open]').forEach(preencher);
}

// ---------- Backup ----------
function baixarArquivo(nome, tipo, conteudo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  a.download = nome;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function csv() {
  // ";" e vírgula decimal: é o que o Excel em português espera.
  const celula = (v) => {
    if (typeof v === 'number') return v.toFixed(2).replace('.', ',');
    const t = String(v ?? '');
    return `"${(/^[=+\-@\t\r]/.test(t) ? "'" + t : t).replaceAll('"', '""')}"`; // evita virar fórmula no Excel
  };
  const linhas = banco.products.flatMap(ofertasDe).map((o) => [o.nome, o.categoria, o.loja, confiavel(o.lojaId) ? 'Sim' : 'Não', o.estoque ? 'Disponível' : 'Indisponível',
    o.preco, cotacao() && o.preco ? o.preco * cotacao() : null, o.anterior ? o.preco - o.anterior : null, o.anterior ? (o.preco - o.anterior) / o.anterior * 100 : null, o.url]);
  return '\ufeff' + [['Produto', 'Categoria', 'Loja', 'Loja confiável', 'Status', 'US$', 'R$', 'Variação US$', 'Variação %', 'Link'], ...linhas].map((l) => l.map(celula).join(';')).join('\r\n');
}

// ---------- Eventos ----------
$('lista').addEventListener('toggle', (e) => {
  if (!e.target.matches('.card')) return;
  if (e.target.open) {
    abertos.add(e.target.dataset.url);
    if (!e.target.querySelector('.corpo').innerHTML) preencher(e.target);
  } else abertos.delete(e.target.dataset.url);
}, true);
$('lista').addEventListener('click', (e) => {
  const moeda = e.target.closest('[data-moeda]')?.dataset.moeda;
  if (!moeda) return;
  const card = cardDe(e.target);
  prefs.graficoEmReal = moeda === 'brl';
  salvar();
  document.querySelectorAll('#lista .card[open]').forEach(preencher);
  card.querySelector(`[data-moeda=${moeda}]`).focus();
});
// Estrela da loja e Copiar: iguais nas duas abas.
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-confiavel], [data-copiar]');
  if (!b) return;
  const { url } = cardDe(b).dataset, aba = b.closest('#lista, #cat-lista').id;
  if (b.dataset.confiavel) {
    alternarConfiavel(b.dataset.confiavel);
    desenharLojas();
    document.querySelector(`#${aba} .card[data-url="${CSS.escape(url)}"] .estrela`)?.focus();
    return;
  }
  const o = vistas.get(url);
  try {
    await navigator.clipboard.writeText(`${o.nome}\n${o.loja}${confiavel(o.lojaId) ? ' (loja confiável)' : ''}: ${usd(o.preco)}${cotacao() ? ` (${emReal(o.preco)})` : ''}${o.estoque ? '' : ' (indisponível)'}\n${o.url}`);
    avisar('Copiado');
  } catch { avisar('Não consegui copiar'); }
});
$('lojas-abrir').addEventListener('click', () => { $('lojas-busca').value = ''; desenharLojas(); $('lojas').showModal(); });
$('lojas-busca').addEventListener('input', desenharLojas);
$('lojas-lista').addEventListener('change', (e) => alternarConfiavel(e.target.dataset.loja)); // a lista só muda de ordem ao reabrir
$('lojas').addEventListener('close', desenharLojas);
$('mais').addEventListener('click', () => { mostrar += POR_VEZ; desenharLista(); });
$('lista').addEventListener('change', (e) => {
  if (e.target.matches('[data-acompanhar]')) {
    marcar(e.target.dataset.acompanhar);
    return desenharLista(); // as outras ofertas do mesmo produto mudam junto
  }
  if (!e.target.matches('[data-alvo]')) return;
  const p = produtoDe(e.target), chave = chaveDe(p), v = numero(e.target.value);
  if (e.target.value.trim() && !v) return avisar('Digite um valor como 950 ou 950,50');
  if ((v ?? 0) === (p.target_usd ?? 0)) delete prefs.alvos[chave]; else prefs.alvos[chave] = v ?? 0;
  salvar(); desenharLista(); desenharEnvio();
  if (chave in prefs.alvos) avisar('Toque em Enviar para o robô usar este alvo');
});
$('lista').addEventListener('pointermove', (e) => {
  const svg = e.target.closest('.grafico');
  if (svg) moverMira(svg, e.clientX);
});
$('categorias').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  categoria = b.dataset.categoria;
  for (const x of $('categorias').children) x.setAttribute('aria-pressed', x === b);
  mostrar = POR_VEZ;
  desenharLista();
});
$('marca').addEventListener('change', () => { mostrar = POR_VEZ; desenharLista(); });
$('busca').addEventListener('input', () => { mostrar = POR_VEZ; if (banco) desenharLista(); });
if (!$('ordem').querySelector(`[value="${CSS.escape(prefs.ordem)}"]`)) prefs.ordem = 'preco'; // ordem que não existe mais
desenharLojas();
for (const [id, pref, campo] of [['loja', 'loja', 'value'], ['ordem', 'ordem', 'value'], ['so-confiaveis', 'soConfiaveis', 'checked'], ['ocultar', 'ocultar', 'checked']]) {
  $(id)[campo] = prefs[pref];
  $(id).addEventListener('change', () => { prefs[pref] = $(id)[campo]; mostrar = POR_VEZ; salvar(); if (banco) desenharLista(); if (id === 'loja' || id === 'so-confiaveis') globalThis.desenharCatalogo?.(); });
}
$('dolar-manual').value = prefs.dolarManual ? String(prefs.dolarManual).replace('.', ',') : '';
$('dolar-tipo').addEventListener('change', () => {
  prefs.dolarTipo = $('dolar-tipo').value;
  salvar(); desenharCotacao(); if (banco) desenharLista();
  if (prefs.dolarTipo === 'manual' && !prefs.dolarManual) $('dolar-manual').focus();
});
$('dolar-manual').addEventListener('input', () => {
  prefs.dolarManual = numero($('dolar-manual').value, false);
  prefs.dolarTipo = prefs.dolarManual ? 'manual' : 'commercial_brl';
  $('dolar-tipo').value = prefs.dolarTipo;
  salvar(); desenharCotacao(); if (banco) desenharLista();
});
$('backup-json').addEventListener('click', () => banco && baixarArquivo('precos-paraguai.json', 'application/json', JSON.stringify({ ...banco, local: prefs }, null, 2)));
$('backup-csv').addEventListener('click', () => banco && baixarArquivo('precos-paraguai.csv', 'text/csv;charset=utf-8', csv()));

// ---------- Menu lateral, filtros e painéis ----------
const celular = matchMedia('(max-width: 899px)');
let gaveta = false; // no celular o menu abre por cima; no PC fica fixo ou recolhido nos ícones
function desenharMenu() {
  const aberto = celular.matches ? gaveta : !prefs.menuFechado;
  document.body.classList.toggle('menu-aberto', aberto);
  $('menu-botao').setAttribute('aria-expanded', aberto);
  $('conteudo').inert = celular.matches && gaveta;
}
function fecharGaveta() {
  if (!gaveta) return;
  gaveta = false; desenharMenu(); $('menu-botao').focus();
}
$('menu-botao').addEventListener('click', () => {
  if (celular.matches) gaveta = !gaveta; else { prefs.menuFechado = !prefs.menuFechado; salvar(); }
  desenharMenu();
});
$('veu').addEventListener('click', fecharGaveta);
celular.addEventListener('change', () => { gaveta = false; desenharMenu(); });
$('menu-produtos').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  categoria = ''; $('marca').value = ''; $('busca').value = b.dataset.produto; mostrar = POR_VEZ;
  desenharFiltros(); irPara('acompanhados');
});
desenharMenu();
// O título grande passa para a barra quando some atrás dela.
new IntersectionObserver(([t]) => document.body.classList.toggle('rolou', !t.isIntersecting), { rootMargin: '-72px 0px 0px' }).observe($('titulo'));

// O fundo e a luz do banner seguem o mouse com um leve atraso; parado o mouse, a animação também para.
// Com "reduzir movimento" ligado no aparelho, só a luz segue: as manchas grandes ficam paradas.
const passos = matchMedia('(prefers-reduced-motion: reduce)').matches ? [[1, 1]] : [[1, 1], [-.12, -.1], [.1, -.14], [-.025, -.03]];
const alvo = { x: innerWidth / 2, y: innerHeight / 3 }, luz = { ...alvo };
let quadro = 0, antes = 0;
function moverLuz(agora) {
  const k = 1 - Math.exp(-Math.min(agora - antes, 100) / 200); // pelo tempo: igual em qualquer monitor
  antes = agora;
  luz.x += (alvo.x - luz.x) * k; luz.y += (alvo.y - luz.y) * k;
  const dx = luz.x - innerWidth / 2, dy = luz.y - innerHeight / 2;
  passos.forEach(([x, y], i) => { $('fundo').children[i].style.transform = `translate3d(${dx * x}px, ${dy * y}px, 0)`; });
  if (!document.body.classList.contains('rolou')) {
    const r = $('banner').getBoundingClientRect();
    $('banner').style.setProperty('--luz-x', `${luz.x - r.left}px`);
    $('banner').style.setProperty('--luz-y', `${luz.y - r.top}px`);
  }
  quadro = Math.hypot(alvo.x - luz.x, alvo.y - luz.y) > .5 ? requestAnimationFrame(moverLuz) : 0;
}
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  alvo.x = e.clientX; alvo.y = e.clientY;
  if (!quadro) { antes = performance.now(); quadro = requestAnimationFrame(moverLuz); }
}, { passive: true });

$('doca').open = prefs.filtrosAbertos ?? matchMedia('(min-width: 900px) and (min-height: 760px)').matches;
$('doca').querySelector('summary').addEventListener('click', () => { prefs.filtrosAbertos = !$('doca').open; salvar(); });
// Os filtros ficam sempre à mão, então a lista volta ao começo quando um deles muda.
$('doca').addEventListener('change', () => scrollTo(0, 0));
$('doca').addEventListener('click', (e) => { if (e.target.closest('.pills button')) scrollTo(0, 0); });

// Os painéis do topo fecham com Esc ou ao tocar fora.
const paineis = [$('saude'), $('dolar')];
document.addEventListener('click', (e) => { for (const d of paineis) if (!d.contains(e.target)) d.open = false; });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  for (const d of paineis) if (d.open) { d.open = false; d.querySelector('summary').focus(); }
  fecharGaveta();
});

async function carregar() {
  try {
    const r = await fetch('data/database.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    const novo = await r.json();
    if (novo.meta.last_run_utc !== banco?.meta.last_run_utc) {
      banco = novo;
      conferirPendentes();
      desenharFiltros(); desenharDolar(); desenharMenuProdutos(); desenharLista(); desenharEnvio();
      globalThis.desenharCatalogo?.(true); // as caixas "Acompanhar" dependem da lista do robô
    }
  } catch {
    if (!banco) {
      $('saude-resumo').textContent = '⚠ Sem dados';
      $('lista').innerHTML = '<p class="vazio">Não consegui carregar os preços. Recarregue a página em instantes.</p>';
    }
  }
  if (banco) desenharSaude();
}
carregar();
setInterval(carregar, 5 * 60000);
setInterval(() => banco && desenharSaude(), 60000);
