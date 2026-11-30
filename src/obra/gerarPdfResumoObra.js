// Geração dos PDFs da obra: o "Resumo Final" (obra encerrada) e o
// "Andamento da Obra" (a qualquer momento, com a obra correndo).
// Desenhado inteiramente com primitivas vetoriais do jsPDF (retângulos,
// linhas, texto) — sem depender de captura de tela (html2canvas) — para não
// ter problemas de fonte/CORS e para o texto do PDF continuar selecionável.
// Todos os números vêm do objeto `resumo` calculado por obraResumoCalc.js a
// partir dos lançamentos reais da obra; nada aqui é inventado.
import { jsPDF } from 'jspdf';
import { formatMoney, formatDateBR, formatPct, CORES_CATEGORIA } from '../domain';

const MARGEM = 40;
const RODAPE_Y = 800;

const COR = {
  verdeEscuro: [22, 101, 52],
  verde: [22, 163, 74],
  vermelho: [220, 38, 38],
  cinzaTexto: [68, 64, 60],
  cinzaClaro: [120, 113, 108],
  cinzaMuitoClaro: [168, 162, 158],
  linha: [231, 229, 228],
  fundoVerde: [240, 253, 244],
  fundoVermelho: [254, 242, 242],
  preto: [28, 25, 23],
  cinzaRef: [214, 211, 209],
};

function hexParaRgb(hex) {
  const limpo = (hex || '#a8a29e').replace('#', '');
  const n = parseInt(limpo, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

async function carregarLogoBase64() {
  try {
    const resp = await fetch('/logo-casas-eco.jpeg');
    if (!resp.ok) return null;
    const blob = await resp.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch (e) {
    return null;
  }
}

function quebrarPaginaSeNecessario(ctx, alturaNecessaria) {
  if (ctx.y + alturaNecessaria > RODAPE_Y - 10) {
    ctx.doc.addPage();
    ctx.y = MARGEM;
  }
}

// `reservar` é a altura do que vem LOGO ABAIXO do título. Sem isso o
// título cabia no pé da página, o conteúdo pulava para a seguinte, e
// sobrava um cabeçalho sozinho no rodapé.
function tituloSecao(ctx, texto, reservar = 44) {
  quebrarPaginaSeNecessario(ctx, 28 + reservar);
  ctx.doc.setFont('helvetica', 'bold');
  ctx.doc.setFontSize(11);
  ctx.doc.setTextColor(...COR.verdeEscuro);
  ctx.doc.text(texto, ctx.x, ctx.y);
  ctx.y += 6;
  ctx.doc.setDrawColor(...COR.linha);
  ctx.doc.setLineWidth(0.75);
  ctx.doc.line(ctx.x, ctx.y, ctx.x + ctx.largura, ctx.y);
  ctx.y += 16;
}

function linhaChaveValor(ctx, label, valor) {
  quebrarPaginaSeNecessario(ctx, 16);
  ctx.doc.setFont('helvetica', 'normal');
  ctx.doc.setFontSize(9.5);
  ctx.doc.setTextColor(...COR.cinzaClaro);
  ctx.doc.text(label, ctx.x, ctx.y);
  ctx.doc.setFont('helvetica', 'bold');
  ctx.doc.setTextColor(...COR.preto);
  ctx.doc.text(String(valor), ctx.x + ctx.largura, ctx.y, { align: 'right' });
  ctx.y += 15;
}

function iconeAlerta(ctx, cx, cy, acima) {
  // Ícone desenhado com formas vetoriais (círculo + triângulo) em vez de
  // caractere unicode (⚠/✓) — as fontes padrão do jsPDF (Helvetica) não têm
  // esses glifos e acabavam quebrando o espaçamento do texto ao lado.
  const cor = acima ? COR.vermelho : COR.verdeEscuro;
  ctx.doc.setDrawColor(...cor);
  ctx.doc.setFillColor(...cor);
  if (acima) {
    ctx.doc.setLineWidth(1.1);
    ctx.doc.lines([[3.5, -6], [3.5, 6], [-7, 0]], cx - 3.5, cy + 3, [1, 1], 'S', true);
    ctx.doc.setFontSize(7.5);
    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.text('!', cx, cy + 3.2, { align: 'center' });
  } else {
    ctx.doc.circle(cx, cy, 6, 'S');
    ctx.doc.setLineWidth(1.1);
    ctx.doc.lines([[2, 2.5], [4.5, -5.5]], cx - 3.5, cy + 1, [1, 1], 'S');
  }
}

function bannerConclusao(ctx, resumo) {
  const acima = resumo.statusOrcamentario === 'acima';
  const altura = 44;
  quebrarPaginaSeNecessario(ctx, altura + 12);
  ctx.doc.setFillColor(...(acima ? COR.fundoVermelho : COR.fundoVerde));
  ctx.doc.roundedRect(ctx.x, ctx.y, ctx.largura, altura, 4, 4, 'F');
  iconeAlerta(ctx, ctx.x + 16, ctx.y + 16, acima);
  ctx.doc.setFont('helvetica', 'bold');
  ctx.doc.setFontSize(10.5);
  ctx.doc.setTextColor(...(acima ? COR.vermelho : COR.verdeEscuro));
  ctx.doc.text(
    acima ? 'OBRA FINALIZADA ACIMA DO ORÇAMENTO' : 'OBRA FINALIZADA DENTRO DO ORÇAMENTO',
    ctx.x + 28,
    ctx.y + 18
  );
  ctx.doc.setFont('helvetica', 'normal');
  ctx.doc.setFontSize(9);
  ctx.doc.setTextColor(...COR.cinzaTexto);
  const detalhe = acima
    ? `Excedente de ${formatMoney(Math.abs(resumo.saldo))} · ${formatPct(resumo.pctUtilizado)} do orçamento utilizado`
    : `Economia de ${formatMoney(resumo.saldo)} · ${formatPct(resumo.pctUtilizado)} do orçamento utilizado`;
  ctx.doc.text(detalhe, ctx.x + 28, ctx.y + 32);
  ctx.y += altura + 18;
}

function graficoBarrasCategorias(ctx, porCategoria) {
  if (porCategoria.length === 0) {
    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(9);
    ctx.doc.setTextColor(...COR.cinzaMuitoClaro);
    ctx.doc.text('Nenhum lançamento registrado.', ctx.x, ctx.y);
    ctx.y += 18;
    return;
  }
  const alturaLinha = 22;
  const alturaTotal = porCategoria.length * alturaLinha + 6;
  quebrarPaginaSeNecessario(ctx, alturaTotal);
  const maxValor = Math.max(...porCategoria.map((c) => c.valor));
  const larguraBarraMax = ctx.largura - 170;
  porCategoria.forEach((c) => {
    const cor = hexParaRgb(CORES_CATEGORIA[c.key]);
    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(9);
    ctx.doc.setTextColor(...COR.cinzaTexto);
    ctx.doc.text(c.label, ctx.x, ctx.y + 5);
    const larguraBarra = maxValor > 0 ? Math.max(2, (c.valor / maxValor) * larguraBarraMax) : 2;
    ctx.doc.setFillColor(...cor);
    ctx.doc.roundedRect(ctx.x + 95, ctx.y - 6, larguraBarra, 10, 2, 2, 'F');
    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setTextColor(...COR.preto);
    ctx.doc.text(`${formatMoney(c.valor)} — ${formatPct(c.pct)}`, ctx.x + 95 + larguraBarraMax + 6, ctx.y + 5, { align: 'left' });
    ctx.y += alturaLinha;
  });
  ctx.y += 4;
}

function graficoEvolucao(ctx, evolucaoMensal) {
  if (evolucaoMensal.length < 2) return;
  const alturaGrafico = 110;
  quebrarPaginaSeNecessario(ctx, alturaGrafico + 20);
  const baseY = ctx.y + alturaGrafico;
  const maxValor = Math.max(...evolucaoMensal.map((m) => m.total), 1);
  const larguraUtil = ctx.largura;
  const espacamento = larguraUtil / evolucaoMensal.length;
  const larguraBarra = Math.min(28, espacamento * 0.5);

  ctx.doc.setDrawColor(...COR.linha);
  ctx.doc.setLineWidth(0.5);
  ctx.doc.line(ctx.x, baseY, ctx.x + larguraUtil, baseY);

  evolucaoMensal.forEach((m, i) => {
    const alturaBarra = (m.total / maxValor) * (alturaGrafico - 20);
    const cx = ctx.x + espacamento * i + espacamento / 2;
    ctx.doc.setFillColor(...COR.verde);
    ctx.doc.roundedRect(cx - larguraBarra / 2, baseY - alturaBarra, larguraBarra, alturaBarra, 1.5, 1.5, 'F');
    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(7.5);
    ctx.doc.setTextColor(...COR.cinzaClaro);
    ctx.doc.text(m.label, cx, baseY + 12, { align: 'center' });
  });
  ctx.y = baseY + 22;
}

function graficoComparacao(ctx, orcamento, totalGasto, rotulo = 'Custo real') {
  if (orcamento == null) return;
  const alturaBarra = 16;
  quebrarPaginaSeNecessario(ctx, alturaBarra * 2 + 40);
  const maxValor = Math.max(orcamento, totalGasto) * 1.05;
  const larguraMax = ctx.largura - 100;

  ctx.doc.setFont('helvetica', 'normal');
  ctx.doc.setFontSize(9);
  ctx.doc.setTextColor(...COR.cinzaTexto);
  ctx.doc.text('Orçamento', ctx.x, ctx.y + 5);
  ctx.doc.setFillColor(...COR.cinzaRef);
  ctx.doc.roundedRect(ctx.x + 70, ctx.y - 8, (orcamento / maxValor) * larguraMax, alturaBarra, 2, 2, 'F');
  ctx.doc.setFont('helvetica', 'bold');
  ctx.doc.setTextColor(...COR.preto);
  ctx.doc.text(formatMoney(orcamento), ctx.x + 70 + (orcamento / maxValor) * larguraMax + 6, ctx.y + 5);
  ctx.y += alturaBarra + 12;

  ctx.doc.setFont('helvetica', 'normal');
  ctx.doc.setTextColor(...COR.cinzaTexto);
  ctx.doc.text(rotulo, ctx.x, ctx.y + 5);
  const corBarra = totalGasto > orcamento ? COR.vermelho : COR.verde;
  ctx.doc.setFillColor(...corBarra);
  ctx.doc.roundedRect(ctx.x + 70, ctx.y - 8, (totalGasto / maxValor) * larguraMax, alturaBarra, 2, 2, 'F');
  ctx.doc.setFont('helvetica', 'bold');
  ctx.doc.setTextColor(...COR.preto);
  ctx.doc.text(formatMoney(totalGasto), ctx.x + 70 + (totalGasto / maxValor) * larguraMax + 6, ctx.y + 5);
  ctx.y += alturaBarra + 16;
}

function tabelaDespesas(ctx, itens) {
  if (itens.length === 0) {
    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(9);
    ctx.doc.setTextColor(...COR.cinzaMuitoClaro);
    ctx.doc.text('Nenhum lançamento registrado.', ctx.x, ctx.y);
    ctx.y += 18;
    return;
  }
  itens.forEach((item, i) => {
    quebrarPaginaSeNecessario(ctx, 16);
    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(9);
    ctx.doc.setTextColor(...COR.cinzaClaro);
    ctx.doc.text(`${i + 1}.`, ctx.x, ctx.y);
    ctx.doc.setTextColor(...COR.cinzaTexto);
    const descricao = item.fornecedorNome ? `${item.descricao} (${item.fornecedorNome})` : item.descricao;
    ctx.doc.text(descricao, ctx.x + 16, ctx.y, { maxWidth: ctx.largura - 140 });
    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setTextColor(...COR.preto);
    ctx.doc.text(formatMoney(item.total), ctx.x + ctx.largura, ctx.y, { align: 'right' });
    ctx.y += 15;
  });
  ctx.y += 3;
}

// Tudo o que a obra consumiu, item por item, agrupado por categoria —
// a lista que se confere no fechamento. Cada produto aparece uma vez, com
// as compras somadas, e cada grupo fecha com seu subtotal. A lista é
// longa de propósito: `quebrarPaginaSeNecessario` cuida das páginas.
function tabelaGastoPorProduto(ctx, grupos, totalGasto) {
  if (!grupos || grupos.length === 0) {
    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(9);
    ctx.doc.setTextColor(...COR.cinzaMuitoClaro);
    ctx.doc.text('Nenhum lançamento registrado.', ctx.x, ctx.y);
    ctx.y += 18;
    return;
  }

  grupos.forEach((grupo) => {
    // o cabeçalho do grupo não pode ficar sozinho no pé da página
    quebrarPaginaSeNecessario(ctx, 34);
    ctx.doc.setFillColor(...hexParaRgb(CORES_CATEGORIA[grupo.key] || '#a8a29e'));
    ctx.doc.circle(ctx.x + 3, ctx.y - 3, 3, 'F');
    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setFontSize(9);
    ctx.doc.setTextColor(...COR.cinzaTexto);
    ctx.doc.text(String(grupo.label).toUpperCase(), ctx.x + 12, ctx.y);
    ctx.doc.setTextColor(...COR.preto);
    ctx.doc.text(formatMoney(grupo.total), ctx.x + ctx.largura, ctx.y, { align: 'right' });
    ctx.y += 13;

    grupo.itens.forEach((item) => {
      quebrarPaginaSeNecessario(ctx, 15);
      ctx.doc.setFont('helvetica', 'normal');
      ctx.doc.setFontSize(9);
      ctx.doc.setTextColor(...COR.cinzaTexto);
      ctx.doc.text(String(item.descricao), ctx.x + 12, ctx.y, { maxWidth: ctx.largura - 190 });

      const detalhe = [
        item.quantidade != null ? `${formatarQuantidadeBR(item.quantidade)} ${item.unidade}` : null,
        item.compras > 1 ? `${item.compras} compras` : null,
      ].filter(Boolean).join(' · ');
      if (detalhe) {
        ctx.doc.setFontSize(8);
        ctx.doc.setTextColor(...COR.cinzaClaro);
        ctx.doc.text(detalhe, ctx.x + ctx.largura - 95, ctx.y, { align: 'right' });
      }

      ctx.doc.setFont('helvetica', 'normal');
      ctx.doc.setFontSize(9);
      ctx.doc.setTextColor(...COR.preto);
      ctx.doc.text(formatMoney(item.total), ctx.x + ctx.largura, ctx.y, { align: 'right' });
      ctx.y += 14;
    });
    ctx.y += 5;
  });

  quebrarPaginaSeNecessario(ctx, 22);
  ctx.doc.setDrawColor(...COR.linha);
  ctx.doc.line(ctx.x, ctx.y - 8, ctx.x + ctx.largura, ctx.y - 8);
  ctx.doc.setFont('helvetica', 'bold');
  ctx.doc.setFontSize(9.5);
  ctx.doc.setTextColor(...COR.cinzaTexto);
  ctx.doc.text('TOTAL DA OBRA', ctx.x, ctx.y + 4);
  ctx.doc.setTextColor(...COR.preto);
  ctx.doc.text(formatMoney(totalGasto), ctx.x + ctx.largura, ctx.y + 4, { align: 'right' });
  ctx.y += 20;
}

function formatarQuantidadeBR(n) {
  return (Number(n) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
}

function tabelaFornecedores(ctx, itens) {
  if (itens.length === 0) return;
  itens.forEach((f) => {
    quebrarPaginaSeNecessario(ctx, 16);
    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(9);
    ctx.doc.setTextColor(...COR.cinzaTexto);
    ctx.doc.text(f.nome, ctx.x, ctx.y);
    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setTextColor(...COR.preto);
    ctx.doc.text(formatMoney(f.total), ctx.x + ctx.largura, ctx.y, { align: 'right' });
    ctx.y += 15;
  });
  ctx.y += 3;
}

// ---- peças usadas só no PDF de andamento ----

// Uma faixa de aviso com o estado do orçamento. Igual à da obra
// finalizada, mas com três tons em vez de dois: a obra correndo pode
// estar dentro, apertada ou estourada, e são três conversas diferentes.
function bannerSituacao(ctx, { acima, titulo, detalhe }) {
  const altura = 44;
  quebrarPaginaSeNecessario(ctx, altura + 12);
  ctx.doc.setFillColor(...(acima ? COR.fundoVermelho : COR.fundoVerde));
  ctx.doc.roundedRect(ctx.x, ctx.y, ctx.largura, altura, 4, 4, 'F');
  iconeAlerta(ctx, ctx.x + 16, ctx.y + 16, acima);
  ctx.doc.setFont('helvetica', 'bold');
  ctx.doc.setFontSize(10.5);
  ctx.doc.setTextColor(...(acima ? COR.vermelho : COR.verdeEscuro));
  ctx.doc.text(titulo, ctx.x + 28, ctx.y + 18);
  ctx.doc.setFont('helvetica', 'normal');
  ctx.doc.setFontSize(9);
  ctx.doc.setTextColor(...COR.cinzaTexto);
  ctx.doc.text(detalhe, ctx.x + 28, ctx.y + 32, { maxWidth: ctx.largura - 40 });
  ctx.y += altura + 18;
}

function paragrafo(ctx, texto, { tamanho = 9, cor = COR.cinzaClaro } = {}) {
  ctx.doc.setFont('helvetica', 'normal');
  ctx.doc.setFontSize(tamanho);
  ctx.doc.setTextColor(...cor);
  const linhas = ctx.doc.splitTextToSize(texto, ctx.largura);
  quebrarPaginaSeNecessario(ctx, linhas.length * 12 + 4);
  ctx.doc.text(linhas, ctx.x, ctx.y);
  ctx.y += linhas.length * 12 + 6;
}

// Previsto x realizado, etapa por etapa. A barra vermelha passa do fim
// da barra de referência quando a etapa estourou — é para dar para ver
// de longe qual etapa está fora.
function barrasEtapas(ctx, pvr) {
  if (pvr.linhas.length === 0) {
    paragrafo(ctx, 'Esta obra não tem etapas cadastradas. Com etapas (fundação, alvenaria, cobertura...) o PDF mostra onde o dinheiro está estourando dentro da obra.', { cor: COR.cinzaMuitoClaro });
    return;
  }
  const larguraBarraMax = ctx.largura - 210;
  pvr.linhas.forEach((et) => {
    quebrarPaginaSeNecessario(ctx, 30);
    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(9);
    ctx.doc.setTextColor(...COR.cinzaTexto);
    ctx.doc.text(String(et.nome), ctx.x, ctx.y + 5, { maxWidth: 110 });

    const teto = Math.max(et.previsto || 0, et.realizado, 1);
    if (et.previsto != null) {
      ctx.doc.setFillColor(...COR.cinzaRef);
      ctx.doc.roundedRect(ctx.x + 118, ctx.y - 5, (et.previsto / teto) * larguraBarraMax, 9, 2, 2, 'F');
    }
    // etapa sem gasto nenhum não ganha barra: um risquinho de 1,5pt no
    // zero parece gasto e não é
    if (et.realizado > 0) {
      ctx.doc.setFillColor(...(et.estourou ? COR.vermelho : COR.verde));
      ctx.doc.roundedRect(ctx.x + 118, ctx.y - 2.5, Math.max(2, (et.realizado / teto) * larguraBarraMax), 4.5, 1.5, 1.5, 'F');
    }

    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setFontSize(8.5);
    ctx.doc.setTextColor(...COR.preto);
    const valor = et.previsto != null
      ? `${formatMoney(et.realizado)} / ${formatMoney(et.previsto)}`
      : formatMoney(et.realizado);
    ctx.doc.text(valor, ctx.x + ctx.largura, ctx.y + 5, { align: 'right' });
    ctx.y += 14;

    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(8);
    ctx.doc.setTextColor(...(et.estourou ? COR.vermelho : COR.cinzaClaro));
    ctx.doc.text(
      et.previsto == null
        ? 'sem orçamento nesta etapa'
        : et.estourou
          ? `passou ${formatMoney(-et.saldo)} do previsto`
          : `resta ${formatMoney(et.saldo)} (${Math.round(et.pct || 0)}% usado)`,
      ctx.x + 118,
      ctx.y + 3
    );
    ctx.y += 14;
  });
  if (pvr.semEtapa > 0) {
    ctx.y += 2;
    paragrafo(ctx, `${formatMoney(pvr.semEtapa)} de gasto não está em etapa nenhuma — esse valor não aparece em nenhuma barra acima.`, { cor: COR.cinzaTexto });
  }
}

function tabelaContas(ctx, contas, hojeISO) {
  if (contas.length === 0) {
    paragrafo(ctx, 'Nenhuma conta em aberto ligada a esta obra.', { cor: COR.cinzaMuitoClaro });
    return;
  }
  contas.forEach((c) => {
    quebrarPaginaSeNecessario(ctx, 16);
    const vencida = String(c.vencimento || '') < hojeISO;
    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(9);
    ctx.doc.setTextColor(...(vencida ? COR.vermelho : COR.cinzaClaro));
    ctx.doc.text(formatDateBR(c.vencimento), ctx.x, ctx.y);
    ctx.doc.setTextColor(...COR.cinzaTexto);
    const nome = [c.descricao, c.fornecedorNome].filter(Boolean).join(' · ');
    ctx.doc.text(`${nome}${vencida ? '  (vencida)' : ''}`, ctx.x + 62, ctx.y, { maxWidth: ctx.largura - 180 });
    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setTextColor(...(vencida ? COR.vermelho : COR.preto));
    ctx.doc.text(formatMoney(c.valor), ctx.x + ctx.largura, ctx.y, { align: 'right' });
    ctx.y += 15;
  });
  ctx.y += 3;
}

function tabelaLancamentos(ctx, itens) {
  if (itens.length === 0) {
    paragrafo(ctx, 'Nenhum lançamento registrado nesta obra ainda.', { cor: COR.cinzaMuitoClaro });
    return;
  }
  itens.forEach((l) => {
    quebrarPaginaSeNecessario(ctx, 16);
    ctx.doc.setFont('helvetica', 'normal');
    ctx.doc.setFontSize(9);
    ctx.doc.setTextColor(...COR.cinzaClaro);
    ctx.doc.text(formatDateBR(l.data), ctx.x, ctx.y);
    ctx.doc.setTextColor(...COR.cinzaTexto);
    const nome = l.fornecedorNome ? `${l.descricao} (${l.fornecedorNome})` : l.descricao;
    ctx.doc.text(nome, ctx.x + 62, ctx.y, { maxWidth: ctx.largura - 180 });
    ctx.doc.setFont('helvetica', 'bold');
    ctx.doc.setTextColor(...COR.preto);
    ctx.doc.text(formatMoney(l.total), ctx.x + ctx.largura, ctx.y, { align: 'right' });
    ctx.y += 15;
  });
  ctx.y += 3;
}

// O topo da folha: logo, marca, que documento é esse, o nome da obra e
// quando ele foi gerado. Os dois PDFs usam o mesmo.
async function cabecalho(ctx, { subtitulo, titulo, geradoEm }) {
  const { doc } = ctx;
  const logo = await carregarLogoBase64();
  if (logo) {
    try { doc.addImage(logo, 'JPEG', ctx.x, ctx.y, 34, 34); } catch (e) { /* segue sem logo */ }
  }
  const offsetTexto = logo ? 46 : 0;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(...COR.verdeEscuro);
  doc.text('CASAS ECO', ctx.x + offsetTexto, ctx.y + 15);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...COR.cinzaClaro);
  doc.text(subtitulo, ctx.x + offsetTexto, ctx.y + 29);
  ctx.y += 50;

  doc.setDrawColor(...COR.linha);
  doc.setLineWidth(1);
  doc.line(ctx.x, ctx.y, ctx.x + ctx.largura, ctx.y);
  ctx.y += 26;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...COR.preto);
  doc.text(titulo, ctx.x, ctx.y, { maxWidth: ctx.largura });
  ctx.y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...COR.cinzaClaro);
  doc.text(geradoEm, ctx.x, ctx.y);
  ctx.y += 26;
}

function rodape(doc, larguraPagina) {
  const totalPaginas = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPaginas; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COR.cinzaMuitoClaro);
    doc.text('Casas Eco · Custo de Obra', MARGEM, RODAPE_Y);
    doc.text(`página ${p} de ${totalPaginas}`, larguraPagina - MARGEM, RODAPE_Y, { align: 'right' });
  }
}

export async function gerarPdfResumoObra(obra, resumo) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const larguraPagina = doc.internal.pageSize.getWidth();
  const largura = larguraPagina - MARGEM * 2;
  const ctx = { doc, x: MARGEM, largura, y: MARGEM };

  await cabecalho(ctx, {
    subtitulo: 'Custo de Obra — Resumo Final',
    titulo: `RESUMO FINAL — ${obra.nome.toUpperCase()}`,
    geradoEm: `Documento gerado em ${formatDateBR(new Date().toISOString().slice(0, 10))}`,
  });

  // ---- informações da obra ----
  tituloSecao(ctx, 'INFORMAÇÕES DA OBRA');
  linhaChaveValor(ctx, 'Nome', obra.nome);
  if (obra.cliente) linhaChaveValor(ctx, 'Cliente', obra.cliente);
  if (obra.endereco) linhaChaveValor(ctx, 'Endereço', obra.endereco);
  linhaChaveValor(ctx, 'Data de início', `${formatDateBR(resumo.dataInicio)}${resumo.inicioRegistrado ? '' : ' (data de cadastro)'}`);
  linhaChaveValor(ctx, 'Data de finalização', obra.finalizadaEm ? formatDateBR(obra.finalizadaEm.slice(0, 10)) : '—');
  linhaChaveValor(ctx, 'Duração da obra', resumo.duracaoDias ? `${resumo.duracaoDias} dias` : '—');
  linhaChaveValor(ctx, 'Status', 'CONCLUÍDA');
  ctx.y += 8;

  // ---- resumo financeiro ----
  tituloSecao(ctx, 'RESUMO FINANCEIRO');
  if (resumo.orcamento != null) linhaChaveValor(ctx, 'Orçamento total', formatMoney(resumo.orcamento));
  linhaChaveValor(ctx, 'Custo total', formatMoney(resumo.totalGasto));
  if (resumo.saldo != null) linhaChaveValor(ctx, resumo.saldo < 0 ? 'Excedente' : 'Economia', formatMoney(Math.abs(resumo.saldo)));
  if (resumo.pctUtilizado != null) linhaChaveValor(ctx, 'Percentual do orçamento utilizado', formatPct(resumo.pctUtilizado));
  linhaChaveValor(ctx, 'Quantidade de lançamentos', String(resumo.qtdLancamentos));
  if (resumo.mediaGastoPorMes != null) linhaChaveValor(ctx, 'Média de gasto por mês', formatMoney(resumo.mediaGastoPorMes));
  ctx.y += 6;

  if (resumo.orcamento != null) bannerConclusao(ctx, resumo);

  // ---- gráfico 1: gastos por categoria ----
  tituloSecao(ctx, 'GASTOS POR CATEGORIA', Math.min(140, resumo.porCategoria.length * 22 + 10));
  graficoBarrasCategorias(ctx, resumo.porCategoria);
  ctx.y += 6;

  // ---- gráfico 2: evolução dos gastos ----
  if (resumo.evolucaoMensal.length > 1) {
    tituloSecao(ctx, 'EVOLUÇÃO DOS GASTOS', 132);
    graficoEvolucao(ctx, resumo.evolucaoMensal);
    ctx.y += 6;
  }

  // ---- gráfico 3: orçamento x custo real ----
  if (resumo.orcamento != null) {
    tituloSecao(ctx, 'ORÇAMENTO x CUSTO REAL', 80);
    graficoComparacao(ctx, resumo.orcamento, resumo.totalGasto);
    ctx.y += 6;
  }

  // ---- maiores despesas ----
  tituloSecao(ctx, 'MAIORES DESPESAS DA OBRA');
  tabelaDespesas(ctx, resumo.maioresDespesas);
  ctx.y += 6;

  // ---- tudo o que foi comprado ----
  tituloSecao(ctx, 'TODOS OS PRODUTOS DA OBRA');
  tabelaGastoPorProduto(ctx, resumo.gastoPorProduto, resumo.totalGasto);
  ctx.y += 6;

  // ---- fornecedores ----
  if (resumo.porFornecedor.length > 0) {
    tituloSecao(ctx, 'PRINCIPAIS FORNECEDORES');
    tabelaFornecedores(ctx, resumo.porFornecedor);
    ctx.y += 6;
  }

  // ---- observações ----
  if (obra.observacoesFinais) {
    tituloSecao(ctx, 'OBSERVAÇÕES DA OBRA');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(...COR.cinzaTexto);
    const linhas = doc.splitTextToSize(obra.observacoesFinais, largura);
    quebrarPaginaSeNecessario(ctx, linhas.length * 13);
    doc.text(linhas, ctx.x, ctx.y);
    ctx.y += linhas.length * 13 + 8;
  }

  rodape(doc, larguraPagina);
  doc.save(`Resumo Final - ${obra.nome}.pdf`);
}

// ---------------------------------------------------------------
// PDF do ANDAMENTO — a obra como ela está hoje
// ---------------------------------------------------------------
//
// O resumo final só existe quando a obra acaba. Este aqui pode ser
// tirado a qualquer momento, e responde a pergunta de quem está no meio
// da obra: quanto já foi, quanto falta, e para onde isso vai dar.
//
// A ordem das seções é a ordem em que a pergunta aparece: primeiro a
// situação do orçamento, depois a previsão de custo final (com a conta
// explicada do lado, como na tela), depois etapa por etapa, e só então o
// detalhamento — categorias, evolução, contas a pagar, maiores despesas,
// fornecedores e os últimos lançamentos.
//
// Nenhum número é calculado aqui: tudo vem pronto de obraResumoCalc.js e
// de financeiro/previsao.js, as mesmas funções que alimentam a tela. O
// PDF e a tela não podem discordar.
export async function gerarPdfAndamentoObra(obra, resumo, extras = {}) {
  const {
    previsao = null,
    ritmo = null,
    pvr = null,
    contasAbertas = [],
    ultimosLancamentos = [],
    hojeISO = new Date().toISOString().slice(0, 10),
    situacao = 'EM ANDAMENTO',
  } = extras;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const larguraPagina = doc.internal.pageSize.getWidth();
  const largura = larguraPagina - MARGEM * 2;
  const ctx = { doc, x: MARGEM, largura, y: MARGEM };

  const agora = new Date();
  const hora = `${String(agora.getHours()).padStart(2, '0')}:${String(agora.getMinutes()).padStart(2, '0')}`;

  await cabecalho(ctx, {
    subtitulo: 'Custo de Obra — Andamento da Obra',
    titulo: `ANDAMENTO — ${obra.nome.toUpperCase()}`,
    geradoEm: `Posição em ${formatDateBR(hojeISO)} às ${hora}`,
  });

  // ---- informações da obra ----
  tituloSecao(ctx, 'INFORMAÇÕES DA OBRA');
  linhaChaveValor(ctx, 'Nome', obra.nome);
  if (obra.cliente) linhaChaveValor(ctx, 'Cliente', obra.cliente);
  if (obra.endereco) linhaChaveValor(ctx, 'Endereço', obra.endereco);
  linhaChaveValor(ctx, 'Início da obra', `${formatDateBR(resumo.dataInicio)}${resumo.inicioRegistrado ? '' : ' (data de cadastro)'}`);
  linhaChaveValor(ctx, 'Tempo de obra', resumo.duracaoDias ? `${resumo.duracaoDias} dias` : '—');
  linhaChaveValor(ctx, 'Situação', situacao);
  ctx.y += 8;

  // ---- situação do orçamento ----
  tituloSecao(ctx, 'SITUAÇÃO DO ORÇAMENTO');
  if (resumo.orcamento != null) linhaChaveValor(ctx, 'Orçamento da obra', formatMoney(resumo.orcamento));
  linhaChaveValor(ctx, 'Gasto até agora', formatMoney(resumo.totalGasto));
  if (resumo.saldo != null) {
    linhaChaveValor(ctx, resumo.saldo < 0 ? 'Já passou do orçamento em' : 'Ainda resta do orçamento', formatMoney(Math.abs(resumo.saldo)));
  }
  if (resumo.pctUtilizado != null) linhaChaveValor(ctx, 'Percentual usado', formatPct(resumo.pctUtilizado));
  linhaChaveValor(ctx, 'Lançamentos registrados', String(resumo.qtdLancamentos));
  if (resumo.mediaGastoPorMes != null) linhaChaveValor(ctx, 'Média de gasto por mês', formatMoney(resumo.mediaGastoPorMes));
  ctx.y += 6;

  // A faixa: três estados, porque obra correndo pode estar dentro,
  // apertada ou já estourada — e cada uma pede uma atitude diferente.
  if (resumo.orcamento != null) {
    const pct = resumo.pctUtilizado || 0;
    if (pct > 100) {
      bannerSituacao(ctx, {
        acima: true,
        titulo: 'ACIMA DO ORÇAMENTO',
        detalhe: `Já passou ${formatMoney(Math.abs(resumo.saldo))} do orçamento · ${formatPct(pct)} utilizado. Daqui para frente, qualquer gasto aumenta o custo final.`,
      });
    } else if (pct >= 80) {
      bannerSituacao(ctx, {
        acima: true,
        titulo: 'ATENÇÃO: ORÇAMENTO APERTADO',
        detalhe: `${formatPct(pct)} do orçamento já utilizado. Restam ${formatMoney(resumo.saldo)} para terminar a obra.`,
      });
    } else {
      bannerSituacao(ctx, {
        acima: false,
        titulo: 'DENTRO DO ORÇAMENTO',
        detalhe: `${formatPct(pct)} utilizado · restam ${formatMoney(resumo.saldo)}.`,
      });
    }
  }

  // ---- previsão de custo final ----
  tituloSecao(ctx, 'PREVISÃO DE CUSTO FINAL', 70);
  if (!previsao || previsao.naoDaParaPrever) {
    paragrafo(ctx, previsao?.naoDaParaPrever || 'Sem dados suficientes para prever o custo final desta obra.', { cor: COR.cinzaMuitoClaro });
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(20);
    doc.setTextColor(...COR.preto);
    quebrarPaginaSeNecessario(ctx, 40);
    doc.text(formatMoney(previsao.previsto), ctx.x, ctx.y + 8);
    if (previsao.orcamento != null) {
      const estoura = previsao.previsto > previsao.orcamento;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...(estoura ? COR.vermelho : COR.verdeEscuro));
      doc.text(
        estoura
          ? `${formatMoney(previsao.previsto - previsao.orcamento)} acima do orçamento`
          : `${formatMoney(previsao.orcamento - previsao.previsto)} abaixo do orçamento`,
        ctx.x + 160,
        ctx.y + 8
      );
    }
    ctx.y += 22;
    // A conta fica escrita no papel: previsão sem origem é chute.
    paragrafo(ctx, `Como foi calculado: ${previsao.explicacao}`);
  }

  if (ritmo && ritmo.temRitmo) {
    linhaChaveValor(ctx, `Ritmo dos últimos ${ritmo.janela} dias`, `${formatMoney(ritmo.porDia)} por dia`);
    if (ritmo.jaEstourou) {
      linhaChaveValor(ctx, 'Orçamento', `ultrapassado em ${formatMoney(-ritmo.resta)}`);
    } else if (ritmo.acabaEm) {
      linhaChaveValor(ctx, 'Nesse ritmo, o orçamento termina em', `${formatDateBR(ritmo.acabaEm)} (${ritmo.diasAteAcabar} dias)`);
    }
  } else if (ritmo) {
    paragrafo(ctx, `Nenhum gasto nos últimos ${ritmo.janela} dias nesta obra — sem gasto recente não existe ritmo para medir.`, { cor: COR.cinzaMuitoClaro });
  }
  ctx.y += 6;

  // ---- etapas ----
  if (pvr) {
    tituloSecao(ctx, 'PREVISTO x REALIZADO, POR ETAPA', 60);
    barrasEtapas(ctx, pvr);
    ctx.y += 6;
  }

  // ---- categorias ----
  tituloSecao(ctx, 'GASTOS POR CATEGORIA', Math.min(140, resumo.porCategoria.length * 22 + 10));
  graficoBarrasCategorias(ctx, resumo.porCategoria);
  ctx.y += 6;

  // ---- evolução ----
  if (resumo.evolucaoMensal.length > 1) {
    tituloSecao(ctx, 'EVOLUÇÃO DOS GASTOS', 132);
    graficoEvolucao(ctx, resumo.evolucaoMensal);
    ctx.y += 6;
  }

  // ---- orçamento x gasto ----
  if (resumo.orcamento != null) {
    tituloSecao(ctx, 'ORÇAMENTO x GASTO ATÉ AGORA', 80);
    graficoComparacao(ctx, resumo.orcamento, resumo.totalGasto, 'Gasto até agora');
    ctx.y += 6;
  }

  // ---- contas a pagar ----
  tituloSecao(ctx, 'CONTAS A PAGAR DESTA OBRA');
  if (contasAbertas.length > 0) {
    const total = contasAbertas.reduce((a, c) => a + (Number(c.valor) || 0), 0);
    const vencidas = contasAbertas.filter((c) => String(c.vencimento || '') < hojeISO);
    paragrafo(
      ctx,
      `${contasAbertas.length} conta(s) em aberto, somando ${formatMoney(total)}`
        + (vencidas.length > 0 ? ` — ${vencidas.length} já vencida(s).` : '.')
        + ' Esse valor ainda não está no gasto acima: ele entra quando a compra é lançada na obra.',
      { cor: COR.cinzaTexto }
    );
  }
  tabelaContas(ctx, contasAbertas, hojeISO);
  ctx.y += 6;

  // ---- maiores despesas ----
  tituloSecao(ctx, 'MAIORES DESPESAS ATÉ AGORA');
  tabelaDespesas(ctx, resumo.maioresDespesas);
  ctx.y += 6;

  // ---- tudo o que foi comprado ----
  tituloSecao(ctx, 'TODOS OS PRODUTOS DA OBRA');
  tabelaGastoPorProduto(ctx, resumo.gastoPorProduto, resumo.totalGasto);
  ctx.y += 6;

  // ---- fornecedores ----
  if (resumo.porFornecedor.length > 0) {
    tituloSecao(ctx, 'PRINCIPAIS FORNECEDORES');
    tabelaFornecedores(ctx, resumo.porFornecedor);
    ctx.y += 6;
  }

  // ---- últimos lançamentos ----
  if (ultimosLancamentos.length > 0) {
    tituloSecao(ctx, 'ÚLTIMOS LANÇAMENTOS');
    tabelaLancamentos(ctx, ultimosLancamentos);
  }

  rodape(doc, larguraPagina);
  doc.save(`Andamento - ${obra.nome} - ${hojeISO}.pdf`);
}
