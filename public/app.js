'use strict';
const $ = (id) => document.getElementById(id);
const CHAVE = 'tracker-paraguai';
const HORAS_ATRASADO = 13; // a rodada é a cada 6 h; duas falhas seguidas já viram alerta

// Preferências guardadas só neste navegador (localStorage).
const prefs = {
  favoritas: [], produtos: {}, tirar: [], enviado: [], alvos: {}, loja: '', dolarTipo: 'commercial_brl', dolarManual: null,
  soFavoritos: false, ocultar: true, ordem: 'preco', graficoEmReal: false,
};
try { Object.assign(prefs, JSON.parse(localStorage.getItem(CHAVE))); } catch { /* sem dados salvos ou bloqueado */ }
function salvar() {
  try { localStorage.setItem(CHAVE, JSON.stringify(prefs)); } catch { avisar('O navegador não deixou salvar'); }
}

let banco = null;
let categoria = '';
const abertos = new Set();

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
// prefs.produtos = para entrar, prefs.tirar = para sair. A chave é o endereço do produto no site.
const REPOSITORIO = 'https://github.com/1gords/PY-PRICES';
const chaveDe = (p) => new URL(p.source_url).pathname;
let doRobo = new Set();
const acompanhado = (chave) => doRobo.has(chave) ? !prefs.tirar.includes(chave) : chave in prefs.produtos;
function caixaAcompanhar(chave, nome) {
  return `<label class="acompanhar"><input type="checkbox" data-acompanhar="${esc(chave)}" ${acompanhado(chave) ? 'checked' : ''} aria-label="Acompanhar ${esc(nome)}"> Acompanhar</label>`;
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
  prefs.tirar = prefs.tirar.filter((c) => doRobo.has(c));
  salvar();
}
// Endereço que abre o pedido já preenchido no GitHub. Ele não aceita endereço muito longo: o que não couber vai no próximo envio.
function montarPedido(produtos, tirar, repositorio) {
  const linhas = [...tirar.map((c) => `- ${c}`), ...Object.entries(produtos).map(([c, f]) => `+ ${f.slug || 'outros'} ${c}`)];
  const endereco = (n) => `${repositorio}/issues/new?title=${encodeURIComponent('Acompanhar: mudar a lista')}&body=${encodeURIComponent(`Clique em Create para enviar. Não mude as linhas abaixo.\n\n${linhas.slice(0, n).join('\n')}`)}`;
  let n = linhas.length;
  while (n > 1 && endereco(n).length > 6000) n--;
  return { url: endereco(n), vao: linhas.slice(0, n), total: linhas.length };
}
function desenharEnvio() {
  const novos = Object.entries(prefs.produtos), { url, vao, total } = montarPedido(prefs.produtos, prefs.tirar, REPOSITORIO);
  const enviado = total > 0 && vao.every((l) => prefs.enviado.includes(l));
  $('envio').hidden = !total;
  $('envio-texto').textContent = enviado ? 'Enviado? Os produtos aparecem em uns 5 minutos.'
    : [novos.length && `${novos.length} para acompanhar`, prefs.tirar.length && `${prefs.tirar.length} para tirar`].filter(Boolean).join(' · ')
      + (vao.length < total ? ` (vão ${vao.length} por vez)` : '');
  $('envio-botao').href = url;
  $('envio-botao').textContent = enviado ? 'Enviar de novo' : 'Enviar';
  $('esperando').innerHTML = novos.length ? `<h2>Esperando o robô</h2>${novos.map(([chave, f]) => `<div class="card item simples">
    <div><a class="nome" href="https://www.comprasparaguai.com.br${esc(chave)}" target="_blank" rel="noopener">${esc(f.nome)}</a></div>
    <div class="valores"><div class="usd">${usd(f.preco)}</div>${caixaAcompanhar(chave, f.nome)}</div></div>`).join('')}` : '';
}
$('envio-botao').addEventListener('click', () => {
  prefs.enviado = montarPedido(prefs.produtos, prefs.tirar, REPOSITORIO).vao;
  salvar();
  setTimeout(desenharEnvio, 500); // depois de o navegador abrir o link
});
$('esperando').addEventListener('change', (e) => marcar(e.target.dataset.acompanhar));

// ---------- Filtros ----------
// Com "Só dessa loja", o preço do card passa a ser o daquela loja.
function visao(p) {
  const ofertas = prefs.loja ? p.offers.filter((o) => o.store_id === prefs.loja) : p.offers;
  const comEstoque = ofertas.filter((o) => o.in_stock);
  return { p, ofertas, menor: comEstoque[0]?.price_usd ?? null, lojas: p.offers.filter((o) => o.in_stock).length };
}
function filtrados() {
  const termos = semAcento($('busca').value).split(/\s+/).filter(Boolean);
  const nulosNoFim = (valor) => (a, b) => (valor(a) ?? Infinity) - (valor(b) ?? Infinity);
  const ordens = {
    preco: nulosNoFim((v) => v.menor),
    queda: nulosNoFim((v) => v.p.delta_pct),
    variacao: nulosNoFim((v) => v.p.delta_usd == null ? null : -Math.abs(v.p.delta_usd)),
    lojas: (a, b) => b.lojas - a.lojas,
  };
  return banco.products.map(visao).filter(({ p, ofertas, menor }) => {
    const texto = semAcento([p.name, ...p.offers.map((o) => o.store_name)].join(' '));
    return (!categoria || p.category_id === categoria)
      && ofertas.length
      && (!prefs.ocultar || menor != null)
      && (!prefs.soFavoritos || ofertas.some((o) => prefs.favoritas.includes(o.store_id) && (o.in_stock || !prefs.ocultar)))
      && termos.every((t) => texto.includes(t));
  }).sort(ordens[prefs.ordem] || ordens.preco);
}

// ---------- Tela ----------
function desenharSaude() {
  const { last_run_utc: quando, status, errors } = banco.meta;
  const min = Math.max(0, Math.round((Date.now() - new Date(quando)) / 60000));
  const tempo = min < 60 ? `${min} min` : min < 2880 ? `${Math.floor(min / 60)} h` : `${Math.floor(min / 1440)} dias`;
  const atrasado = min > HORAS_ATRASADO * 60;
  const alerta = atrasado || status !== 'ok';
  $('saude').classList.toggle('alerta', alerta);
  $('saude-resumo').textContent = `${alerta ? '⚠ ' : ''}Atualizado há ${tempo}` + (errors.length ? ` · ${errors.length} erro${errors.length > 1 ? 's' : ''}` : '');
  $('saude-detalhe').innerHTML = `<p>Última leitura: ${new Date(quando).toLocaleString('pt-BR')}</p>`
    + (atrasado ? '<p>A leitura automática está atrasada.</p>' : '')
    + (errors.length ? `<ul>${errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>` : '<p>Sem erros.</p>');
}
function desenharFiltros() {
  $('categorias').innerHTML = [{ id: '', name: 'Todas' }, ...banco.categories]
    .map((c) => `<button type="button" data-categoria="${esc(c.id)}" aria-pressed="${c.id === categoria}">${esc(c.name)}</button>`).join('');
  if (!banco.stores.some((s) => s.id === prefs.loja)) prefs.loja = '';
  $('loja').innerHTML = '<option value="">Todas as lojas</option>'
    + banco.stores.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('');
  $('loja').value = prefs.loja;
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
}
function variacao(p) {
  if (prefs.loja || p.delta_usd == null) return '';
  if (!p.delta_usd) return '<div class="delta">sem mudança</div>';
  const caiu = p.delta_usd < 0;
  return `<div class="delta ${caiu ? 'caiu' : 'subiu'}">${caiu ? '▼' : '▲'} ${usd(Math.abs(p.delta_usd))} (${Math.abs(p.delta_pct).toLocaleString('pt-BR')}%)</div>`;
}
function minimo30(p) {
  // Só vale como selo se o preço já foi maior no período; preço parado não é novidade.
  const inicio = new Date(new Date(banco.meta.last_run_utc) - 30 * 864e5).toISOString().slice(0, 10);
  return p.lowest_usd != null && p.lowest_usd <= p.min_30d_usd
    && p.history.some((h) => h.date >= inicio && h.min_usd > p.lowest_usd);
}
function htmlCard({ p, menor, lojas }) {
  const alvo = prefs.alvos[p.id];
  const selos = [
    minimo30(p) && '<span class="selo">MENOR 30D</span>',
    p.back_in_stock && '<span class="selo">VOLTOU</span>',
    alvo && menor != null && menor <= alvo && '<span class="selo">NO ALVO</span>',
    p.stale && '<span class="selo velho">⚠ DADO ANTIGO</span>',
  ].filter(Boolean).join('');
  const nomeCategoria = banco.categories.find((c) => c.id === p.category_id)?.name;
  return `<details class="card" data-id="${esc(p.id)}" ${abertos.has(p.id) ? 'open' : ''}>
    <summary>
      <img class="foto" src="${link(p.image_url)}" alt="" loading="lazy" width="64" height="64">
      <div><div class="nome">${esc(p.name)}</div>
        <div class="meta"><span>${esc(nomeCategoria)}</span><span>${lojas} loja${lojas === 1 ? '' : 's'}</span>${selos}</div></div>
      <div class="valores"><div class="usd">${menor == null ? 'Indisponível' : usd(menor)}</div>
        ${menor == null ? '' : `<div class="brl">${emReal(menor)}</div>`}${variacao(p)}${caixaAcompanhar(chaveDe(p), p.name)}</div>
    </summary><div class="corpo"></div></details>`;
}
function htmlCorpo({ p, ofertas }) {
  const mostrar = prefs.ocultar ? ofertas.filter((o) => o.in_stock) : ofertas;
  const linhas = mostrar.map((o) => {
    const fav = prefs.favoritas.includes(o.store_id);
    const status = !o.in_stock ? 'Indisponível' : o.prev_in_stock === false ? 'Voltou' : 'Disponível';
    return `<tr class="${o.in_stock ? '' : 'sem-estoque'}">
      <td><button type="button" class="estrela" data-estrela="${esc(o.store_id)}" aria-pressed="${fav}" aria-label="Favoritar ${esc(o.store_name)}">${fav ? '★' : '☆'}</button></td>
      <td><a href="${link(o.offer_url)}" target="_blank" rel="noopener">${esc(o.store_name)}</a>${status === 'Disponível' ? '' : `<div class="status-celular">${status}</div>`}</td>
      <td class="status">${status}</td>
      <td class="num">${usd(o.price_usd).replace('US$ ', '')}</td><td class="num">${emReal(o.price_usd).replace(/^R\$\s*/, '')}</td>
      <td><button type="button" class="copiar" data-copiar="${esc(o.store_id)}" aria-label="Copiar resumo e link de ${esc(o.store_name)}">Copiar</button></td></tr>`;
  }).join('');
  const alvo = prefs.alvos[p.id];
  return `<div class="acoes">
      <div class="moeda" role="group" aria-label="Moeda do gráfico">
        <button type="button" data-moeda="usd" aria-pressed="${!prefs.graficoEmReal}">US$</button><button type="button" data-moeda="brl" aria-pressed="${prefs.graficoEmReal}">R$</button></div>
      <label>Meu alvo US$ <input data-alvo inputmode="decimal" autocomplete="off" value="${alvo ? String(alvo).replace('.', ',') : ''}"></label>
      <a href="${link(p.source_url)}" target="_blank" rel="noopener">Ver no Compras Paraguai</a>
    </div>
    ${htmlGrafico(p)}
    <div class="rolagem"><table><thead><tr><th><span aria-label="Favorita">★</span></th><th>Loja</th><th class="status">Status</th><th class="num">US$</th><th class="num">R$</th><th>Resumo</th></tr></thead>
    <tbody>${linhas || '<tr><td colspan="6">Nenhuma loja com estoque.</td></tr>'}</tbody></table></div>`;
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
  card.querySelector('.corpo').innerHTML = htmlCorpo(visao(produtoDe(card)));
}
function desenharLista() {
  const itens = filtrados();
  $('contagem').textContent = `${itens.length} produto${itens.length === 1 ? '' : 's'}`;
  $('lista').innerHTML = itens.map(htmlCard).join('')
    || '<p class="vazio">Nenhum produto com esses filtros.<br>Limpe a busca ou desmarque um filtro.</p>';
  document.querySelectorAll('.card[open]').forEach(preencher);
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
  const linhas = banco.products.flatMap((p) => p.offers.map((o) =>
    [p.name, o.store_name, o.in_stock ? 'Disponível' : 'Indisponível', o.price_usd, cotacao() && o.price_usd ? o.price_usd * cotacao() : null, o.offer_url, o.last_seen_utc]));
  return '\ufeff' + [['Produto', 'Loja', 'Status', 'US$', 'R$', 'Link', 'Visto em (UTC)'], ...linhas].map((l) => l.map(celula).join(';')).join('\r\n');
}

// ---------- Eventos ----------
$('lista').addEventListener('toggle', (e) => {
  if (!e.target.matches('.card')) return;
  if (e.target.open) {
    abertos.add(e.target.dataset.id);
    if (!e.target.querySelector('.corpo').innerHTML) preencher(e.target);
  } else abertos.delete(e.target.dataset.id);
}, true);
$('lista').addEventListener('click', async (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const card = cardDe(b);
  if (b.dataset.estrela) {
    const id = b.dataset.estrela;
    prefs.favoritas = prefs.favoritas.includes(id) ? prefs.favoritas.filter((x) => x !== id) : [...prefs.favoritas, id];
    salvar(); desenharLista();
    document.querySelector(`.card[data-id="${card.dataset.id}"] [data-estrela="${CSS.escape(id)}"]`)?.focus();
  } else if (b.dataset.moeda) {
    prefs.graficoEmReal = b.dataset.moeda === 'brl';
    salvar();
    document.querySelectorAll('.card[open]').forEach(preencher);
    card.querySelector(`[data-moeda=${b.dataset.moeda}]`).focus();
  } else if (b.dataset.copiar) {
    const p = produtoDe(b), o = p.offers.find((x) => x.store_id === b.dataset.copiar);
    try {
      await navigator.clipboard.writeText(`${p.name}\n${o.store_name}: ${usd(o.price_usd)}${cotacao() ? ` (${emReal(o.price_usd)})` : ''}${o.in_stock ? '' : ' (indisponível)'}\n${o.offer_url}`);
      avisar('Copiado');
    } catch { avisar('Não consegui copiar'); }
  }
});
$('lista').addEventListener('change', (e) => {
  if (e.target.matches('[data-acompanhar]')) return marcar(e.target.dataset.acompanhar);
  if (!e.target.matches('[data-alvo]')) return;
  const id = cardDe(e.target).dataset.id, v = numero(e.target.value);
  if (e.target.value.trim() && !v) return avisar('Digite um valor como 950 ou 950,50');
  if (v) prefs.alvos[id] = v; else delete prefs.alvos[id];
  salvar(); desenharLista(); avisar(v ? 'Alvo salvo neste navegador' : 'Alvo removido');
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
  desenharLista();
});
$('busca').addEventListener('input', () => banco && desenharLista());
for (const [id, pref, campo] of [['loja', 'loja', 'value'], ['ordem', 'ordem', 'value'], ['so-favoritos', 'soFavoritos', 'checked'], ['ocultar', 'ocultar', 'checked']]) {
  if (id !== 'loja') $(id)[campo] = prefs[pref];
  $(id).addEventListener('change', () => { prefs[pref] = $(id)[campo]; salvar(); if (banco) desenharLista(); });
}
$('dolar-manual').value = prefs.dolarManual ? String(prefs.dolarManual).replace('.', ',') : '';
$('dolar-tipo').addEventListener('change', () => {
  prefs.dolarTipo = $('dolar-tipo').value;
  salvar(); if (banco) desenharLista();
  if (prefs.dolarTipo === 'manual' && !prefs.dolarManual) $('dolar-manual').focus();
});
$('dolar-manual').addEventListener('input', () => {
  prefs.dolarManual = numero($('dolar-manual').value, false);
  prefs.dolarTipo = prefs.dolarManual ? 'manual' : 'commercial_brl';
  $('dolar-tipo').value = prefs.dolarTipo;
  salvar(); if (banco) desenharLista();
});
$('backup-json').addEventListener('click', () => banco && baixarArquivo('precos-paraguai.json', 'application/json', JSON.stringify({ ...banco, local: prefs }, null, 2)));
$('backup-csv').addEventListener('click', () => banco && baixarArquivo('precos-paraguai.csv', 'text/csv;charset=utf-8', csv()));

async function carregar() {
  try {
    const r = await fetch('data/database.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    const novo = await r.json();
    if (novo.meta.last_run_utc !== banco?.meta.last_run_utc) {
      banco = novo;
      conferirPendentes();
      desenharFiltros(); desenharDolar(); desenharLista(); desenharEnvio();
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
