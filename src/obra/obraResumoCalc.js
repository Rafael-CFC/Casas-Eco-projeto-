// Cálculo puro do resumo final de uma obra (finalizada ou não).
// Reaproveita as mesmas funções de agregação do Dashboard Financeiro
// (dashboardCalc.js) para garantir que os números batem em todo o sistema —
// nenhum valor aqui é inventado, tudo vem de soma/filtro sobre os
// lançamentos reais daquela obra.
import { somarTotal, agruparPorCategoria, agruparPorFornecedor, evoluirPorPeriodo } from '../dashboard/dashboardCalc';
import { diasCorridos } from '../domain';
import { grupoDeGasto } from '../produtos/madeiras';
import { semAcento } from '../textUtils';
import { obraFoiIniciada } from './obraStatus';

// `grupos` é GRUPOS_GASTO (categorias do relatório, com Madeiras separada
// de Produtos da Loja) — ver src/produtos/madeiras.js.
export function calcularResumoObra(obra, todosLancamentos, grupos, topN = 8) {
  const lancamentosObra = todosLancamentos.filter((l) => l.obraId === obra.id);
  const totalGasto = somarTotal(lancamentosObra);
  const orcamento = obra.orcamento || null;
  const saldo = orcamento != null ? orcamento - totalGasto : null;
  const pctUtilizado = orcamento ? (totalGasto / orcamento) * 100 : null;
  const statusOrcamentario = orcamento == null ? null : (totalGasto > orcamento ? 'acima' : 'dentro');

  const porCategoria = agruparPorCategoria(lancamentosObra, grupos);
  const gastoPorProduto = agruparGastoPorProduto(lancamentosObra, grupos);
  const porFornecedor = agruparPorFornecedor(lancamentosObra, topN);
  const evolucaoMensal = evoluirPorPeriodo(lancamentosObra, 'mensal');

  const maioresDespesas = [...lancamentosObra]
    .sort((a, b) => (Number(b.total) || 0) - (Number(a.total) || 0))
    .slice(0, topN)
    .map((l) => ({
      descricao: l.descricao,
      categoria: l.categoria,
      categoriaLabel: (grupos[grupoDeGasto(l)] || {}).label || l.categoria,
      total: Number(l.total) || 0,
      data: l.data,
      fornecedorNome: l.fornecedorNome || '',
    }));

  // Duração conta do início REAL da obra (quando alguém apertou "Iniciar
  // obra"). Obras que nunca tiveram o início registrado caem no cadastro,
  // que é como era antes desta funcionalidade existir.
  const iniciada = obraFoiIniciada(obra);
  const dataInicio = obra.inicioObraEm || obra.criadoEm;
  const dataFim = obra.finalizadaEm ? obra.finalizadaEm.slice(0, 10) : new Date().toISOString().slice(0, 10);
  const duracaoDias = dataInicio ? Math.max(1, diasCorridos(dataInicio, dataFim)) : null;
  const duracaoMeses = duracaoDias ? Math.max(1, duracaoDias / 30) : null;
  const mediaGastoPorMes = duracaoMeses && evolucaoMensal.length > 1 ? totalGasto / duracaoMeses : null;

  return {
    lancamentosObra,
    totalGasto,
    orcamento,
    saldo,
    pctUtilizado,
    statusOrcamentario,
    qtdLancamentos: lancamentosObra.length,
    qtdItensDistintos: new Set(lancamentosObra.map((l) => l.descricao)).size,
    porCategoria,
    gastoPorProduto,
    qtdProdutosDistintos: gastoPorProduto.reduce((a, g) => a + g.itens.length, 0),
    porFornecedor,
    evolucaoMensal,
    maioresDespesas,
    dataInicio,
    inicioRegistrado: iniciada,
    dataCadastro: obra.criadoEm,
    dataFim,
    duracaoDias,
    mediaGastoPorMes,
  };
}

// ---- gasto por produto ----
//
// A lista de TUDO o que a obra consumiu, com o valor de cada item — é o
// que se confere no fechamento. O quadro de maiores despesas responde
// outra pergunta (as 8 compras mais caras, uma linha por compra); aqui
// cada produto aparece UMA vez, com as compras dele somadas: cimento
// comprado cinco vezes é uma linha de cinco compras, não cinco linhas.
//
// Os produtos saem separados por grupo de gasto (Madeiras, Produtos da
// Loja, Materiais Brutos, Mão de obra), cada grupo com seu subtotal, e a
// soma de todos os grupos é o total gasto da obra.
//
// A quantidade só é somada quando todas as compras do item estão na mesma
// unidade: juntar "10 UN + 3 KG" seria inventar uma unidade que não
// existe (mesma regra da busca de lançamentos).
export function agruparGastoPorProduto(lancamentos, grupos) {
  const vazio = () => new Map();
  const porGrupo = new Map(Object.keys(grupos).map((key) => [key, { key, label: grupos[key].label, total: 0, itens: vazio() }]));

  (lancamentos || []).forEach((l) => {
    const grupoKey = grupoDeGasto(l);
    if (!porGrupo.has(grupoKey)) {
      // lançamento com categoria que não existe mais não pode sumir da
      // conferência: ele aparece agrupado como "Outros"
      porGrupo.set(grupoKey, { key: grupoKey, label: (grupos[grupoKey] || {}).label || 'Outros', total: 0, itens: vazio() });
    }
    const grupo = porGrupo.get(grupoKey);
    const valor = Number(l.total) || 0;
    grupo.total += valor;

    const chave = semAcento(l.descricao).replace(/\s+/g, ' ').trim();
    if (!chave) return;
    const unidade = String(l.unidade || '').trim().toUpperCase();
    const atual = grupo.itens.get(chave);
    if (!atual) {
      grupo.itens.set(chave, {
        descricao: l.descricao,
        total: valor,
        compras: 1,
        quantidade: Number(l.quantidade) || 0,
        unidade,
        unidadeUnica: true,
        ultimaData: l.data || '',
      });
      return;
    }
    atual.total += valor;
    atual.compras += 1;
    atual.quantidade += Number(l.quantidade) || 0;
    if (unidade !== atual.unidade) atual.unidadeUnica = false;
    if ((l.data || '') > atual.ultimaData) atual.ultimaData = l.data || '';
  });

  return [...porGrupo.values()]
    .filter((g) => g.itens.size > 0)
    .map((g) => ({
      key: g.key,
      label: g.label,
      total: g.total,
      itens: [...g.itens.values()]
        .map((it) => ({
          descricao: it.descricao,
          total: it.total,
          compras: it.compras,
          // sem unidade comum, a quantidade não é mostrada
          quantidade: it.unidadeUnica && it.unidade ? it.quantidade : null,
          unidade: it.unidadeUnica ? it.unidade : '',
          ultimaData: it.ultimaData,
        }))
        .sort((a, b) => b.total - a.total),
    }));
}
