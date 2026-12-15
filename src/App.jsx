import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Package, Plus, Trash2, AlertCircle,
  ArrowLeft,
  Upload, ArrowUpRight, ArrowDownRight, CheckCircle2, X, Pencil, Copy,
  Home, Users, Receipt, FileText, Download, LayoutDashboard,
  ChevronsLeft, ChevronsRight, ShieldCheck, Lock, RotateCcw, ClipboardCheck,
  FileSignature, Settings, MoreHorizontal, Wallet, Boxes, Search, NotebookPen, Trees,
  LogOut, KeyRound, BarChart3, PlayCircle, CalendarDays, Repeat, FileUp, ClipboardList, Star, Sparkles,
  ArrowLeftRight, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, ArrowDownUp,
} from 'lucide-react';
import { upperInput, normalizeProductName, normalizeUnit, chaveFornecedor } from './textUtils';
import { todayISO, formatDateBR, formatMoney, parsePrecoBR, CATEGORIAS, GRUPOS_GASTO, CLS } from './domain';
import FinanceiroDashboard from './dashboard/FinanceiroDashboard';
import ToastStack from './ui/Toast';
import RelatorioContas from './contas/RelatorioContas';
import BoletosPorDia from './contas/BoletosPorDia';
import ColarListaModal from './obra/ColarListaModal';
import PrevisaoObra from './financeiro/PrevisaoObra';
import { calcularResumoObra } from './obra/obraResumoCalc';
import { gerarPdfAndamentoObra } from './obra/gerarPdfResumoObra';
import { previsaoCustoFinal, ritmoDeGasto, previstoVersusRealizado } from './financeiro/previsao';
import RelatorioMensal from './financeiro/RelatorioMensal';
import FormLancamento from './obra/FormLancamento';
import DetalheProduto from './produtos/DetalheProduto';
import Assistente from './assistente/Assistente';
import ImportarNotasXml from './contas/ImportarNotasXml';
import { nomeDaConta, proximoVencimentoBoleto, nomesDeDistribuidoras } from './contas/contasCalc';
import SeletorComBusca from './ui/SeletorComBusca';
import ContasFixas from './contas/ContasFixas';
import { mesDe, pendentesDoMes, rotuloMes } from './contas/contasFixasCalc';
import TrocarSenha from './auth/TrocarSenha';
import { sair } from './auth/authStore';
import { DashboardSkeleton } from './ui/Skeleton';
import SeletorTema from './ui/SeletorTema';
import FinalizarObraModal from './obra/FinalizarObraModal';
import IniciarObraModal from './obra/IniciarObraModal';
import {
  SITUACAO_OBRA, obraEstaConcluida, obraFoiIniciada, situacaoObra, diasDeObra, textoDiasDeObra,
} from './obra/obraStatus';
import SucessoFinalizacaoModal from './obra/SucessoFinalizacaoModal';
import {
  filtrarLancamentos, resumoLancamentos, textoQuantidades, lancamentosEmOutrasCategorias,
} from './obra/buscaLancamentos';
import ResumoFinalObra from './obra/ResumoFinalObra';
import { obrasNaOrdem, moverObra, posicaoDaObra } from './obra/ordemObras';
import { ehPagamentoDeMaoDeObra, nomesDeQuemRecebe, totalJaRecebido } from './obra/maoDeObra';
import { catalogoPorCategoria, filtrarOrdenarProdutos, ORDENS_CATALOGO } from './produtos/catalogoUtils';
import { CATEGORIA_MADEIRAS, caixariaComFornecedor, ehMadeira, fornecedorDasMadeiras, grupoDeGasto, madeirasSemFornecedor, migrarMadeirasParaSecao, tirarFornecedorDaCaixaria, vincularMadeirasAoFornecedor } from './produtos/madeiras';
import { classificar, aprenderCorrecao } from './produtos/classificacao';
import { historicoDePrecos, catalogoCompleto, possiveisDuplicados, alternarFavorito, ehFavorito } from './produtos/catalogoCentral';
import OrcamentoVenda from './venda/OrcamentoVenda';
import Contratos from './contratos/Contratos';
import Configuracoes from './config/Configuracoes';
import { normalizarConfiguracao, configuracaoVazia, categoriasNaOrdem, moverCategoria } from './config/configStore';
import {
  resumoParcelasDaObra, resumoParcelas, valorPagoParcela, saldoParcela, statusParcela, parcelaVencida,
  obraDoContrato, contratosSemObra, novaObraDoContrato,
} from './contratos/contratosStore';
import Crediario from './crediario/Crediario';
import { catalogoParaRetirada } from './crediario/crediarioCalc';
import { CATALOGO_VENDA } from './venda/catalogoVenda';
import Materiais from './analise/Materiais';
import BuscaGlobal from './analise/BuscaGlobal';
import { resumoDoMes, rankingMateriais, estatisticasMaterial } from './analise/analiseCalc';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div className="eco-tela bg-red-50 p-6">
          <div className="max-w-2xl mx-auto bg-white border-2 border-red-300 rounded-lg p-5">
            <p className="font-semibold text-red-700 mb-2">Deu um erro no software</p>
            <p className="text-sm text-stone-600 mb-3">Copia a mensagem abaixo e me manda no chat, assim eu acho e conserto exatamente o problema:</p>
            <pre className="text-xs bg-red-50 border border-red-200 rounded p-3 overflow-auto whitespace-pre-wrap">{String((this.state.error && this.state.error.stack) || this.state.error)}</pre>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function CustoObraAppBoundary({ usuario }) {
  return (
    <ErrorBoundary>
      <CustoObraApp usuario={usuario} />
    </ErrorBoundary>
  );
}


function parseImportado(texto) {
  const linhas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const itens = [];
  let invalidas = 0;
  linhas.forEach((linha, i) => {
    const sep = linha.includes(';') ? ';' : (linha.includes('\t') ? '\t' : ',');
    const partes = linha.split(sep).map((p) => p.trim().replace(/^"|"$/g, ''));
    if (partes.length < 2) { invalidas++; return; }
    const [nomeRaw, precoRaw, unidadeRaw] = partes;
    const preco = parsePrecoBR(precoRaw);
    // ignora possível linha de cabeçalho (primeira linha sem preço numérico)
    if (i === 0 && isNaN(preco)) return;
    if (!nomeRaw || isNaN(preco)) { invalidas++; return; }
    itens.push({ nome: normalizeProductName(nomeRaw), preco, unidade: normalizeUnit(unidadeRaw) || 'UN' });
  });
  return { itens, invalidas };
}

// `primario` marca os itens que aparecem direto na barra de baixo do
// celular; os demais ficam no botão "Mais". No computador a barra lateral
// mostra todos, sempre nesta ordem.
//
// `ordemMobile` decide a ordem só da barra do celular: "Madeiras" fica
// logo depois de "Início" porque é a tela que mais se abre no balcão,
// pelo celular, e antes ela ficava escondida dentro do "Mais". O
// Financeiro saiu da barra (continua no "Mais"): é tela de gráfico, de
// olhar no computador.
const NAV_ITEMS = [
  { key: 'home', label: 'Início', icon: Home, primario: true, ordemMobile: 1 },
  { key: 'assistente', label: 'Assistente', icon: Sparkles },
  { key: 'financeiro', label: 'Financeiro', icon: LayoutDashboard },
  { key: 'contratos', label: 'Contratos', icon: FileSignature, primario: true, ordemMobile: 4 },
  { key: 'catalogo', label: 'Catálogo', icon: Package },
  { key: 'crediario', label: 'Crediário', icon: NotebookPen },
  { key: 'materiais', label: 'Materiais', icon: Boxes },
  { key: 'fornecedores', label: 'Fornecedores', icon: Users },
  { key: 'contas', label: 'Contas', icon: Receipt, primario: true, ordemMobile: 3 },
  { key: 'venda', label: 'Madeiras', icon: Trees, primario: true, ordemMobile: 2 },
  { key: 'relatorios', label: 'Relatórios', icon: FileText },
  { key: 'configuracoes', label: 'Configurações', icon: Settings },
];

const PAGINA_META = {
  home: { titulo: 'Início', subtitulo: 'Visão geral de todas as obras' },
  assistente: { titulo: 'Assistente Casas Eco', subtitulo: 'Pergunte sobre as obras e receba o número, não o chute' },
  financeiro: { titulo: 'Financeiro', subtitulo: 'Indicadores, gráficos e alertas de custo' },
  catalogo: { titulo: 'Catálogo', subtitulo: 'Produtos e preços cadastrados' },
  crediario: { titulo: 'Crediário dos montadores', subtitulo: 'Anotação do que cada um pegou — não é venda, não gera nota nem imposto' },
  materiais: { titulo: 'Materiais', subtitulo: 'Preço médio, histórico e comparação entre fornecedores' },
  fornecedores: { titulo: 'Fornecedores', subtitulo: 'Cadastro e histórico de compras' },
  contas: { titulo: 'Contas a pagar', subtitulo: 'Distribuidora, valor e vencimento' },
  contratos: { titulo: 'Contratos', subtitulo: 'Contratos, memoriais e parcelas a receber' },
  venda: { titulo: 'Madeiras', subtitulo: 'Tabela de preços das madeiras e orçamento em PDF' },
  relatorios: { titulo: 'Relatórios', subtitulo: 'Exportações e resumos gerais' },
  configuracoes: { titulo: 'Configurações', subtitulo: 'Dados da empresa e modelos de contrato/memorial' },
};

function CustoObraApp({ usuario }) {
  const [obras, setObras] = useState([]);
  const [produtos, setProdutos] = useState([]);
  const [lancamentos, setLancamentos] = useState([]);
  const [etapas, setEtapas] = useState([]);
  const [fornecedores, setFornecedores] = useState([]);
  const [contas, setContas] = useState([]);
  const [contasFixas, setContasFixas] = useState([]);
  const [contratos, setContratos] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [montadores, setMontadores] = useState([]);
  const [crediario, setCrediario] = useState([]);
  // O que o dono já corrigiu na classificação dos itens ({ nome: {...} })
  // e os produtos que ele marcou como favoritos. Ver
  // src/produtos/classificacao.js e src/produtos/catalogoCentral.js.
  const [classificacoes, setClassificacoes] = useState({});
  const [favoritos, setFavoritos] = useState([]);
  // qual produto está com a ficha aberta no Catálogo (nome, não id: a
  // ficha junta o cadastro com o que só existe nos lançamentos)
  const [produtoDetalhe, setProdutoDetalhe] = useState(null);
  const [configuracao, setConfiguracao] = useState(configuracaoVazia);
  const [menuMaisAberto, setMenuMaisAberto] = useState(false);
  const [trocandoSenha, setTrocandoSenha] = useState(false);
  // 'registrar' = formulário do dia a dia | 'relatorio' = gráficos e filtros
  const [abaContas, setAbaContas] = useState('dia');
  const [buscaAberta, setBuscaAberta] = useState(false);
  const [materialFoco, setMaterialFoco] = useState(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState('');
  const [aviso, setAviso] = useState('');
  const [dialogo, setDialogo] = useState(null); // { tipo: 'confirm'|'prompt', mensagem, valor, onConfirmar }

  const backupInputRef = useRef(null);
  const [ultimoBackup, setUltimoBackup] = useState(() => {
    try { return localStorage.getItem('casaseco-ultimo-backup') || null; } catch (e) { return null; }
  });

  function confirmar(mensagem, onConfirmar) {
    setDialogo({ tipo: 'confirm', mensagem, onConfirmar });
  }
  function perguntar(mensagem, valorInicial, onConfirmar) {
    setDialogo({ tipo: 'prompt', mensagem, valor: valorInicial || '', onConfirmar });
  }

  const [sidebarColapsada, setSidebarColapsada] = useState(() => {
    try { return localStorage.getItem('casaseco-sidebar-colapsada') === '1'; } catch (e) { return false; }
  });
  useEffect(() => {
    try { localStorage.setItem('casaseco-sidebar-colapsada', sidebarColapsada ? '1' : '0'); } catch (e) { /* ignora */ }
  }, [sidebarColapsada]);

  const [view, setView] = useState('home');
  const [obraAtivaId, setObraAtivaId] = useState(null);
  const [categoriaAtiva, setCategoriaAtiva] = useState('produto_loja');
  // 'lista' = colar a lista de itens; 'nota' = ler a nota inteira
  // (fornecedor, data, número e itens). A tela é a mesma; o que muda é
  // o que o sistema procura no texto.
  const [colarListaAberta, setColarListaAberta] = useState(false);
  const [modoColar, setModoColar] = useState('lista');
  const [filtroObras, setFiltroObras] = useState('todas'); // 'todas' | 'andamento' | 'concluidas'
  // quando ligado, cada quadradinho de valor do card ganha setinhas para
  // mudar de lugar (ver "Reordenar valores" na tela de Obras)
  const [reordenandoCategorias, setReordenandoCategorias] = useState(false);
  // quando ligado, cada card de obra ganha setinhas para subir ou descer
  // na lista (ver "Reordenar obras" na tela de Início)
  const [reordenandoObras, setReordenandoObras] = useState(false);

  const [novaObraNome, setNovaObraNome] = useState('');
  const [novaObraOrcamento, setNovaObraOrcamento] = useState('');
  const [novaObraCliente, setNovaObraCliente] = useState('');
  const [novaObraEndereco, setNovaObraEndereco] = useState('');

  const [modalIniciarId, setModalIniciarId] = useState(null);
  const [modalFinalizarId, setModalFinalizarId] = useState(null);
  const [sucessoFinalizacaoId, setSucessoFinalizacaoId] = useState(null);

  useEffect(() => {
    (async () => {
      if (!window.storage) {
        setErro('Este ambiente não oferece armazenamento persistente — os dados não serão salvos entre sessões.');
        setLoading(false);
        return;
      }
      try {
        const [o, p, l, et, fo, co, cfx, ct, cl, cf, mt, cr, cls, fav] = await Promise.all([
          window.storage.get('obras', false).catch(() => null),
          window.storage.get('produtos', false).catch(() => null),
          window.storage.get('lancamentos', false).catch(() => null),
          window.storage.get('etapas', false).catch(() => null),
          window.storage.get('fornecedores', false).catch(() => null),
          window.storage.get('contas', false).catch(() => null),
          window.storage.get('contasFixas', false).catch(() => null),
          window.storage.get('contratos', false).catch(() => null),
          window.storage.get('clientes', false).catch(() => null),
          window.storage.get('configuracao', false).catch(() => null),
          window.storage.get('montadores', false).catch(() => null),
          window.storage.get('crediario', false).catch(() => null),
          window.storage.get('classificacoes', false).catch(() => null),
          window.storage.get('favoritos', false).catch(() => null),
        ]);

        // Migração não destrutiva: padroniza nome/unidade de produtos e
        // lançamentos já existentes para CAIXA ALTA, preservando id, preço,
        // estoque/histórico e relacionamentos. Só regrava no banco se algo
        // realmente mudou.
        const produtosCarregados = p ? JSON.parse(p.value) : [];
        const lancamentosCarregados = l ? JSON.parse(l.value) : [];

        const produtosNormalizados = produtosCarregados.map((prod) => {
          const nome = normalizeProductName(prod.nome);
          const unidade = normalizeUnit(prod.unidade) || prod.unidade;
          if (nome === prod.nome && unidade === prod.unidade) return prod;
          return { ...prod, nome, unidade };
        });
        const produtosMudaram = produtosNormalizados.some((prod, idx) => prod !== produtosCarregados[idx]);

        const lancamentosNormalizados = lancamentosCarregados.map((lanc) => {
          const descricao = normalizeProductName(lanc.descricao);
          const unidade = normalizeUnit(lanc.unidade) || lanc.unidade;
          if (descricao === lanc.descricao && unidade === lanc.unidade) return lanc;
          return { ...lanc, descricao, unidade };
        });

        // Madeira que foi lançada antes de existir a seção Madeiras (quase
        // sempre dentro de "Produtos da Loja") passa para a seção dela.
        // Troca só a categoria do lançamento: mesmo id, mesmo valor, mesma
        // data, mesma obra — ver migrarMadeirasParaSecao.
        const { lista: lancamentosComMadeiras, movidos: madeirasMovidas } =
          migrarMadeirasParaSecao(lancamentosNormalizados);

        const lancamentosMudaram = madeirasMovidas > 0
          || lancamentosNormalizados.some((lanc, idx) => lanc !== lancamentosCarregados[idx]);

        setObras(o ? JSON.parse(o.value) : []);
        setProdutos(produtosNormalizados);
        setLancamentos(lancamentosComMadeiras);
        setEtapas(et ? JSON.parse(et.value) : []);
        setFornecedores(fo ? JSON.parse(fo.value) : []);
        setContas(co ? JSON.parse(co.value) : []);
        setContasFixas(cfx ? JSON.parse(cfx.value) : []);
        setContratos(ct ? JSON.parse(ct.value) : []);
        setClientes(cl ? JSON.parse(cl.value) : []);
        setConfiguracao(normalizarConfiguracao(cf ? JSON.parse(cf.value) : null));
        setMontadores(mt ? JSON.parse(mt.value) : []);
        setCrediario(cr ? JSON.parse(cr.value) : []);
        setClassificacoes(cls ? JSON.parse(cls.value) : {});
        setFavoritos(fav ? JSON.parse(fav.value) : []);

        if (produtosMudaram) {
          window.storage.set('produtos', JSON.stringify(produtosNormalizados), false).catch(() => {});
        }
        if (lancamentosMudaram) {
          window.storage.set('lancamentos', JSON.stringify(lancamentosComMadeiras), false).catch(() => {});
        }
        if (madeirasMovidas > 0) {
          setAviso(madeirasMovidas === 1
            ? '1 lançamento de madeira foi para a seção Madeiras.'
            : `${madeirasMovidas} lançamentos de madeira foram para a seção Madeiras.`);
        }
      } catch (e) {
        setErro('Não foi possível carregar os dados salvos.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAviso(''), 3500);
    return () => clearTimeout(t);
  }, [aviso]);

  useEffect(() => {
    if (!erro) return;
    const t = setTimeout(() => setErro(''), 5500);
    return () => clearTimeout(t);
  }, [erro]);

  async function persist(key, value, setter) {
    setter(value);
    if (!window.storage) {
      setErro('Este ambiente não oferece armazenamento persistente — os dados não serão salvos entre sessões.');
      return false;
    }
    try {
      await window.storage.set(key, JSON.stringify(value), false);
      return true;
    } catch (e) {
      setErro(`Não foi possível salvar: ${e && e.message ? e.message : 'erro desconhecido'}`);
      return false;
    }
  }

  const salvarObras = (l) => persist('obras', l, setObras);
  const salvarProdutos = (l) => persist('produtos', l, setProdutos);
  const salvarLancamentos = (l) => persist('lancamentos', l, setLancamentos);
  const salvarEtapas = (l) => persist('etapas', l, setEtapas);
  const salvarFornecedores = (l) => persist('fornecedores', l, setFornecedores);
  const salvarContas = (l) => persist('contas', l, setContas);
  const salvarContasFixas = (l) => persist('contasFixas', l, setContasFixas);
  const salvarContratos = (l) => persist('contratos', l, setContratos);
  const salvarClientes = (l) => persist('clientes', l, setClientes);
  const salvarConfiguracao = (c) => persist('configuracao', c, setConfiguracao);
  // O crediário mora em duas chaves próprias, separadas de `lancamentos`:
  // é anotação interna, não custo de obra nem venda.
  const salvarMontadores = (l) => persist('montadores', l, setMontadores);
  const salvarCrediario = (l) => persist('crediario', l, setCrediario);
  const salvarClassificacoes = (c) => persist('classificacoes', c, setClassificacoes);
  const salvarFavoritos = (l) => persist('favoritos', l, setFavoritos);

  async function criarObra(e) {
    if (e && e.preventDefault) e.preventDefault();
    const nome = novaObraNome.trim();
    if (!nome) return;
    const orcamento = novaObraOrcamento.trim() ? parsePrecoBR(novaObraOrcamento) : null;
    const nova = {
      id: crypto.randomUUID(),
      nome,
      criadoEm: todayISO(),
      orcamento: isNaN(orcamento) ? null : orcamento,
      cliente: novaObraCliente.trim() || null,
      endereco: novaObraEndereco.trim() || null,
      status: 'em_andamento',
      // ver comentário em obra/obraStatus.js: cadastrar não é iniciar
      inicioObraEm: null,
    };
    const ok = await salvarObras([...obras, nova]);
    if (ok) {
      setAviso(`Obra "${nome}" criada. Clique em "Iniciar obra" no dia em que o serviço começar.`);
      setNovaObraNome('');
      setNovaObraOrcamento('');
      setNovaObraCliente('');
      setNovaObraEndereco('');
    }
  }

  // ---- início da obra ----
  // Cadastrar a obra (ou assinar o contrato) não é começar a obra. Só depois
  // que alguém informa a data real aqui é que os dias começam a contar.
  // As regras ficam em obra/obraStatus.js.
  async function iniciarObra(obraId, dataISO, observacao) {
    const atual = obras.find((o) => o.id === obraId);
    if (!atual || !dataISO) return;
    const jaIniciada = obraFoiIniciada(atual);
    const historico = [...(atual.historicoInicio || []), { tipo: jaIniciada ? 'corrigida' : 'iniciada', data: dataISO, registradoEm: new Date().toISOString() }];
    const ok = await salvarObras(obras.map((o) => o.id === obraId ? {
      ...o,
      inicioObraEm: dataISO,
      observacoesInicio: (observacao || '').trim(),
      historicoInicio: historico,
    } : o));
    if (ok) {
      setModalIniciarId(null);
      setAviso(jaIniciada
        ? `Data de início da obra "${atual.nome}" ajustada para ${formatDateBR(dataISO)}.`
        : `Obra "${atual.nome}" iniciada em ${formatDateBR(dataISO)}. A contagem de dias começou.`);
    }
  }

  function desfazerInicioObra(obraId) {
    const atual = obras.find((o) => o.id === obraId);
    if (!atual) return;
    confirmar(`Desfazer o início da obra "${atual.nome}"? Ela volta para "aguardando início" e a contagem de dias para. Os lançamentos não são apagados.`, async () => {
      const ok = await salvarObras(obras.map((o) => o.id === obraId ? { ...o, inicioObraEm: null } : o));
      if (ok) {
        setModalIniciarId(null);
        setAviso(`Início da obra "${atual.nome}" desfeito.`);
      }
    });
  }

  // ---- finalização / reabertura de obra ----
  // Obras antigas não têm o campo "status" — qualquer valor diferente de
  // 'concluida' vale como "em andamento", então nada quebra para quem já
  // tinha obras cadastradas antes destas funcionalidades existirem.
  async function finalizarObra(obraId, observacoes) {
    const atual = obras.find((o) => o.id === obraId);
    if (!atual) return;
    const agora = new Date().toISOString();
    const historico = [...(atual.historicoFinalizacao || []), { tipo: 'finalizada', data: agora }];
    const ok = await salvarObras(obras.map((o) => o.id === obraId ? {
      ...o,
      status: 'concluida',
      finalizadaEm: agora,
      observacoesFinais: (observacoes || '').trim(),
      historicoFinalizacao: historico,
    } : o));
    if (ok) {
      setModalFinalizarId(null);
      setSucessoFinalizacaoId(obraId);
    }
  }

  function pedirReaberturaObra(obraId) {
    const atual = obras.find((o) => o.id === obraId);
    if (!atual) return;
    confirmar(`Tem certeza que deseja reabrir a obra "${atual.nome}"? Ela volta para "em andamento" e novos lançamentos poderão ser feitos. O resumo já gerado não é apagado.`, () => {
      const agora = new Date().toISOString();
      const historico = [...(atual.historicoFinalizacao || []), { tipo: 'reaberta', data: agora }];
      salvarObras(obras.map((o) => o.id === obraId ? { ...o, status: 'em_andamento', historicoFinalizacao: historico } : o));
      setAviso(`Obra "${atual.nome}" reaberta.`);
    });
  }

  function removerObra(id, nome) {
    confirmar(`Remover a obra "${nome}"? Todos os lançamentos dela serão apagados.`, async () => {
      await salvarObras(obras.filter((o) => o.id !== id));
      await salvarLancamentos(lancamentos.filter((l) => l.obraId !== id));
      // o contrato não pode continuar apontando para uma obra que não
      // existe mais: sem isso ele fica preso a um vínculo quebrado e a
      // obra nunca mais é recriada
      const presos = contratos.filter((c) => c.obraId === id);
      if (presos.length > 0) {
        await salvarContratos(contratos.map((c) => (c.obraId === id ? { ...c, obraId: null } : c)));
      }
      if (obraAtivaId === id) { setView('home'); setObraAtivaId(null); }
    });
  }

  function definirOrcamento(id) {
    const atual = obras.find((o) => o.id === id);
    perguntar('Orçamento previsto para esta obra (R$):', atual && atual.orcamento ? String(atual.orcamento) : '', (texto) => {
      const valor = texto.trim() === '' ? null : parsePrecoBR(texto);
      salvarObras(obras.map((o) => o.id === id ? { ...o, orcamento: (valor === null || isNaN(valor)) ? null : valor } : o));
    });
  }

  function definirOrcamentoCategoria(obraId, categoria) {
    const atual = obras.find((o) => o.id === obraId);
    const atualCat = atual && atual.orcamentoCategorias ? atual.orcamentoCategorias[categoria] : null;
    perguntar(`Orçamento previsto para "${CATEGORIAS[categoria].label}" nesta obra (R$):`, atualCat ? String(atualCat) : '', (texto) => {
      const valor = texto.trim() === '' ? null : parsePrecoBR(texto);
      salvarObras(obras.map((o) => {
        if (o.id !== obraId) return o;
        const orcamentoCategorias = { ...(o.orcamentoCategorias || {}) };
        orcamentoCategorias[categoria] = (valor === null || isNaN(valor)) ? null : valor;
        return { ...o, orcamentoCategorias };
      }));
    });
  }

  // ---- PDF do andamento da obra ----
  //
  // O resumo final só existe quando a obra acaba. Este aqui sai a
  // qualquer momento, com a obra correndo: é para olhar como está indo,
  // mandar para o cliente ou levar impresso para a obra.
  //
  // Todos os números saem das MESMAS funções que desenham a tela
  // (obraResumoCalc e financeiro/previsao) — o papel e a tela não podem
  // discordar.
  const [gerandoPdfObra, setGerandoPdfObra] = useState(false);

  async function salvarPdfDaObra(obra) {
    if (!obra) return;
    setGerandoPdfObra(true);
    try {
      const hoje = todayISO();
      const resumo = calcularResumoObra(obra, lancamentos, GRUPOS_GASTO);
      const daObra = lancamentos.filter((l) => l.obraId === obra.id);
      await gerarPdfAndamentoObra(obra, resumo, {
        previsao: previsaoCustoFinal(obra, etapas, lancamentos, hoje),
        ritmo: ritmoDeGasto(obra, lancamentos, hoje),
        pvr: previstoVersusRealizado(obra, etapas, lancamentos),
        // conta em aberto ainda não é gasto lançado: entra no PDF como
        // "o que ainda vem", e o texto da seção diz isso
        contasAbertas: contas
          .filter((c) => c.obraId === obra.id && c.status !== 'pago')
          .sort((a, b) => String(a.vencimento || '').localeCompare(String(b.vencimento || ''))),
        ultimosLancamentos: [...daObra]
          .sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')))
          .slice(0, 12),
        hojeISO: hoje,
        situacao: SITUACAO_OBRA[situacaoObra(obra, hoje)].label.toUpperCase(),
      });
    } catch (e) {
      setErro('Não foi possível gerar o PDF desta obra. Tente de novo.');
    } finally {
      setGerandoPdfObra(false);
    }
  }

  // ---- etapas da obra ----
  const [novaEtapaNome, setNovaEtapaNome] = useState('');
  const [novaEtapaOrcamento, setNovaEtapaOrcamento] = useState('');

  function criarEtapa(obraId) {
    const nome = novaEtapaNome.trim();
    if (!nome) return;
    const orcamento = novaEtapaOrcamento.trim() ? parsePrecoBR(novaEtapaOrcamento) : null;
    const nova = { id: crypto.randomUUID(), obraId, nome, orcamento: isNaN(orcamento) ? null : orcamento, criadoEm: todayISO() };
    salvarEtapas([...etapas, nova]);
    setNovaEtapaNome('');
    setNovaEtapaOrcamento('');
  }

  function removerEtapa(id, nome) {
    confirmar(`Remover a etapa "${nome}"? Os lançamentos ligados a ela continuam na obra, só perdem a etapa.`, () => {
      salvarEtapas(etapas.filter((et) => et.id !== id));
      salvarLancamentos(lancamentos.map((l) => l.etapaId === id ? { ...l, etapaId: null } : l));
    });
  }

  function totalEtapa(etapaId) {
    return lancamentos.filter((l) => l.etapaId === etapaId).reduce((a, l) => a + l.total, 0);
  }

  // ---- dashboard geral (todas as obras) ----
  function gastosNoPeriodo(dias) {
    const limite = new Date();
    limite.setDate(limite.getDate() - dias);
    const limiteISO = limite.toISOString().slice(0, 10);
    return lancamentos.filter((l) => l.data >= limiteISO).reduce((a, l) => a + l.total, 0);
  }

  // Faixas de alerta de orçamento: 70% avisa, 85% alerta, 95% crítico,
  // 100% estourado.
  function faixaOrcamento(pct) {
    if (pct >= 100) return { tipo: 'red', rotulo: 'ultrapassou o orçamento' };
    if (pct >= 95) return { tipo: 'red', rotulo: 'em nível crítico' };
    if (pct >= 85) return { tipo: 'yellow', rotulo: 'em alerta' };
    if (pct >= 70) return { tipo: 'yellow', rotulo: 'em atenção' };
    return null;
  }

  function gerarAlertas() {
    const alertas = [];
    const hoje = todayISO();

    obras.forEach((o) => {
      if (o.status === 'concluida') return;
      const gasto = totalObra(o.id);
      if (o.orcamento) {
        const pct = (gasto / o.orcamento) * 100;
        const faixa = faixaOrcamento(pct);
        if (faixa) {
          alertas.push({
            tipo: faixa.tipo,
            texto: pct >= 100
              ? `"${o.nome}" ultrapassou o orçamento em ${formatMoney(gasto - o.orcamento)} (${pct.toFixed(0)}% utilizado).`
              : `"${o.nome}" está ${faixa.rotulo}: ${pct.toFixed(0)}% do orçamento utilizado (restam ${formatMoney(o.orcamento - gasto)}).`,
          });
        }
      }
      if (o.orcamentoCategorias) {
        Object.entries(o.orcamentoCategorias).forEach(([cat, valor]) => {
          if (!valor) return;
          const gastoCat = totalObraCategoria(o.id, cat);
          const pct = (gastoCat / valor) * 100;
          const faixa = faixaOrcamento(pct);
          if (faixa) {
            alertas.push({
              tipo: faixa.tipo,
              texto: pct >= 100
                ? `"${o.nome}": ${CATEGORIAS[cat].label} ultrapassou o orçamento em ${formatMoney(gastoCat - valor)}.`
                : `"${o.nome}": ${CATEGORIAS[cat].label} ${faixa.rotulo} — ${pct.toFixed(0)}% do orçamento.`,
            });
          }
        });
      }
    });

    // contas a pagar
    const vencidas = contas.filter((c) => c.status !== 'pago' && c.vencimento < hoje);
    if (vencidas.length > 0) {
      alertas.unshift({ tipo: 'red', texto: `${vencidas.length} conta(s) vencida(s), totalizando ${formatMoney(vencidas.reduce((a, c) => a + c.valor, 0))}.` });
    }

    // contas fixas do mês que ainda não foram lançadas. Sem esse aviso o
    // molde ficaria parado no cadastro e o boleto do mês passaria batido —
    // que é exatamente o esquecimento que a tela de fixas existe para evitar.
    const fixasPendentes = pendentesDoMes(contasFixas, contas, mesDe(hoje));
    if (fixasPendentes.length > 0) {
      const previsto = fixasPendentes.reduce((a, s) => a + (Number(s.fixa.valor) || 0), 0);
      alertas.unshift({
        tipo: 'yellow',
        texto: `${fixasPendentes.length} conta(s) fixa(s) de ${rotuloMes(mesDe(hoje))} ainda não lançada(s) — cerca de ${formatMoney(previsto)}.`,
      });
    }

    // parcelas de contrato atrasadas (dinheiro a receber do cliente).
    // Conta o que FALTA em cada parcela: se o cliente já pagou parte dela,
    // só o restante está em atraso.
    const parcelasAtrasadas = contratos
      .filter((c) => c.status !== 'cancelado' && c.status !== 'rascunho')
      .flatMap((c) => (c.parcelas || []).map((p) => ({ ...p, cliente: c.cliente?.nome })))
      .filter((p) => parcelaVencida(p, hoje));
    if (parcelasAtrasadas.length > 0) {
      alertas.unshift({
        tipo: 'yellow',
        texto: `${parcelasAtrasadas.length} parcela(s) de contrato em atraso a receber, totalizando ${formatMoney(parcelasAtrasadas.reduce((a, p) => a + saldoParcela(p), 0))}.`,
      });
    }

    // contratos parados em rascunho
    const rascunhos = contratos.filter((c) => c.status === 'rascunho');
    if (rascunhos.length > 0) {
      alertas.push({ tipo: 'yellow', texto: `${rascunhos.length} contrato(s) em rascunho aguardando conclusão.` });
    }

    return alertas;
  }

  // ---- fornecedores ----
  function upsertFornecedor(lista, nome) {
    const existente = lista.find((f) => chaveFornecedor(f.nome) === chaveFornecedor(nome));
    if (existente) return lista;
    return [...lista, { id: crypto.randomUUID(), nome, telefone: '', categoria: '', observacoes: '', criadoEm: todayISO() }];
  }

  function estatisticasFornecedor(nome) {
    const compras = lancamentos.filter((l) => chaveFornecedor(l.fornecedorNome) && chaveFornecedor(l.fornecedorNome) === chaveFornecedor(nome));
    const total = compras.reduce((a, l) => a + l.total, 0);
    const obrasRelacionadas = [...new Set(compras.map((l) => {
      const o = obras.find((ob) => ob.id === l.obraId);
      return o ? o.nome : null;
    }).filter(Boolean))];
    const ultima = compras.length > 0 ? compras.reduce((a, l) => (l.data > a ? l.data : a), compras[0].data) : null;
    return { total, numero: compras.length, media: compras.length > 0 ? total / compras.length : 0, ultima, obrasRelacionadas };
  }

  function removerFornecedor(id, nome) {
    confirmar(`Remover "${nome}" do cadastro de fornecedores? O histórico de compras continua nos lançamentos.`, () => {
      salvarFornecedores(fornecedores.filter((f) => f.id !== id));
    });
  }

  function atualizarFornecedor(id, campos) {
    return salvarFornecedores(fornecedores.map((f) => f.id === id ? { ...f, ...campos } : f));
  }

  // ---- contas a pagar ----
  //
  // De propósito só tem três campos: distribuidora, valor e vencimento. É
  // o que o dono quer controlar — quem ele tem que pagar, quanto e quando.
  // A distribuidora sai da mesma lista dos fornecedores, então basta
  // cadastrar uma vez e depois é só escolher.
  //
  // Uma nota fiscal quase nunca vem com um boleto só. Por isso quem grava
  // recebe uma LISTA de boletos da MESMA distribuidora e salva todos de
  // uma vez: um único gravar, para não sobrar meia nota lançada se a
  // internet cair no meio. Cada boleto continua sendo uma conta separada
  // na lista de baixo — some, marque como paga e apague um por um.

  async function criarContas(fornecedorNome, boletos) {
    const novas = boletos.map((b) => ({
      id: crypto.randomUUID(),
      fornecedorNome,
      valor: b.valor,
      vencimento: b.vencimento,
      status: 'pendente',
      criadoEm: todayISO(),
    }));
    const ok = await salvarContas([...contas, ...novas]);
    if (!ok) return false;
    salvarFornecedores(upsertFornecedor(fornecedores, fornecedorNome));
    const total = novas.reduce((a, c) => a + c.valor, 0);
    setAviso(novas.length === 1
      ? `Conta de ${fornecedorNome} criada.`
      : `${novas.length} boletos de ${fornecedorNome} registrados — ${formatMoney(total)}.`);
    return true;
  }

  // Os boletos que vieram do XML da nota fiscal. É o mesmo que `criarContas`
  // faz, com duas diferenças:
  //
  //   * podem vir de VÁRIAS distribuidoras de uma vez (o dono escolhe dez
  //     XML juntos), então o nome vem em cada item, não de fora;
  //   * cada conta guarda de onde veio — a chave da nota e o número da
  //     duplicata. É por aí que o sistema reconhece o mesmo XML escolhido
  //     duas vezes e não lança o boleto em dobro.
  //
  // Continua sendo uma gravação só: dez notas conferidas não podem virar
  // meia lista lançada porque a internet caiu no meio.
  async function importarBoletosDeNotas(itens) {
    if (!itens || itens.length === 0) return false;
    const novas = itens.map((i) => ({
      id: crypto.randomUUID(),
      fornecedorNome: i.fornecedorNome,
      valor: i.valor,
      vencimento: i.vencimento,
      status: 'pendente',
      chaveNfe: i.chaveNfe,
      numeroNota: i.numeroNota,
      numeroDuplicata: i.numeroDuplicata,
      origem: 'xml',
      criadoEm: todayISO(),
    }));
    const ok = await salvarContas([...contas, ...novas]);
    if (!ok) return false;

    let lista = fornecedores;
    novas.forEach((c) => { lista = upsertFornecedor(lista, c.fornecedorNome); });
    if (lista !== fornecedores) salvarFornecedores(lista);

    const total = novas.reduce((a, c) => a + c.valor, 0);
    const quantasNotas = new Set(novas.map((c) => c.chaveNfe)).size;
    setAviso(novas.length === 1
      ? `Boleto de ${novas[0].fornecedorNome} lançado — ${formatMoney(total)}.`
      : `${novas.length} boletos de ${quantasNotas} ${quantasNotas === 1 ? 'nota' : 'notas'} lançados — ${formatMoney(total)}.`);
    return true;
  }

  function marcarContaPaga(id) {
    salvarContas(contas.map((c) => c.id === id ? { ...c, status: c.status === 'pago' ? 'pendente' : 'pago' } : c));
  }

  function removerConta(conta) {
    confirmar(`Remover a conta de ${nomeDaConta(conta)} (${formatMoney(conta.valor)})?`, () => {
      salvarContas(contas.filter((c) => c.id !== conta.id));
    });
  }

  // ---- contas fixas do mês (energia, água, aluguel, internet, salário) ----
  //
  // O que fica guardado aqui é só o MOLDE: nome, valor de sempre e o dia do
  // vencimento. O boleto de cada mês é criado a partir dele e vira uma conta
  // a pagar normal, com `fixaId` apontando para o molde — é por esse campo
  // que a tela sabe o que já foi lançado no mês e o que ainda falta.
  //
  // Nada é lançado sozinho. Energia e água mudam de valor todo mês; criar
  // um boleto que ninguém conferiu daria um número errado no vencimento e
  // no total a pagar, que é justamente o que o dono usa para se organizar.

  async function salvarContaFixa({ id, nome, fornecedorNome, valor, diaVencimento, observacao }) {
    if (id) {
      const ok = await salvarContasFixas(contasFixas.map((f) => (
        f.id === id ? { ...f, nome, fornecedorNome, valor, diaVencimento, observacao } : f
      )));
      if (ok) setAviso(`${nome} atualizada. Os boletos já lançados não mudam.`);
      return;
    }
    const nova = {
      id: crypto.randomUUID(),
      nome, fornecedorNome, valor, diaVencimento, observacao,
      ativa: true,
      criadoEm: todayISO(),
    };
    const ok = await salvarContasFixas([...contasFixas, nova]);
    if (!ok) return;
    if (fornecedorNome) salvarFornecedores(upsertFornecedor(fornecedores, fornecedorNome));
    setAviso(`${nome} agora aparece todo mês, no dia ${diaVencimento}.`);
  }

  // Apagar e pausar mexem só no molde. O boleto que já foi lançado é uma
  // conta a pagar como qualquer outra e continua onde está — dívida
  // registrada não some porque o molde saiu do cadastro.
  function removerContaFixa(fixa) {
    confirmar(
      `Tirar ${fixa.nome} das contas fixas? Ela para de aparecer todo mês. Os boletos já lançados continuam nas contas a pagar.`,
      () => salvarContasFixas(contasFixas.filter((f) => f.id !== fixa.id))
    );
  }

  function alternarPausaContaFixa(fixa) {
    const pausando = fixa.ativa !== false;
    salvarContasFixas(contasFixas.map((f) => (f.id === fixa.id ? { ...f, ativa: !pausando } : f)));
    setAviso(pausando
      ? `${fixa.nome} pausada — não aparece mais no quadro do mês até você voltar a ativar.`
      : `${fixa.nome} voltou a ser cobrada todo mês.`);
  }

  async function criarContasDeFixas(itens) {
    const novas = itens.map(({ fixa, vencimento, valor }) => ({
      id: crypto.randomUUID(),
      // Quando o dono anotou quem cobra (CEMIG), a conta sai no nome dela,
      // que é como ela aparece no resto do sistema. Sem isso, o nome da
      // própria conta serve — melhor "ENERGIA ELÉTRICA" do que
      // "Sem distribuidora" na agenda de boletos.
      fornecedorNome: fixa.fornecedorNome || fixa.nome,
      descricao: fixa.nome,
      valor,
      vencimento,
      status: 'pendente',
      fixaId: fixa.id,
      criadoEm: todayISO(),
    }));
    const ok = await salvarContas([...contas, ...novas]);
    if (!ok) return;
    const total = novas.reduce((a, c) => a + c.valor, 0);
    setAviso(novas.length === 1
      ? `${itens[0].fixa.nome} lançada para ${formatDateBR(novas[0].vencimento)} — ${formatMoney(total)}.`
      : `${novas.length} contas fixas lançadas — ${formatMoney(total)}.`);
  }

  // Uma de cada vez pergunta o valor, já preenchido com o de sempre: é o
  // momento em que o dono está com a fatura na mão.
  function lancarContaFixa(fixa, vencimento) {
    perguntar(
      `Quanto veio de ${fixa.nome} com vencimento em ${formatDateBR(vencimento)}?`,
      (Number(fixa.valor) || 0).toFixed(2).replace('.', ','),
      (digitado) => {
        const valor = parsePrecoBR(digitado);
        if (isNaN(valor) || valor <= 0) { setErro('Informe um valor válido para lançar a conta.'); return; }
        criarContasDeFixas([{ fixa, vencimento, valor }]);
      }
    );
  }

  // Em bloco entra tudo pelo valor de sempre — serve para o mês em que nada
  // mudou. O que veio diferente se corrige depois, na lista de contas.
  function lancarTodasContasFixas(pendentes, mes) {
    const total = pendentes.reduce((a, s) => a + (Number(s.fixa.valor) || 0), 0);
    confirmar(
      `Lançar as ${pendentes.length} contas fixas de ${rotuloMes(mes)}, somando ${formatMoney(total)}? Cada uma entra pelo valor de sempre — o que veio diferente você corrige depois.`,
      () => criarContasDeFixas(pendentes.map((s) => ({ fixa: s.fixa, vencimento: s.vencimento, valor: s.fixa.valor })))
    );
  }

  function classificarConta(c) {
    if (c.status === 'pago') return 'pago';
    const hoje = todayISO();
    const em7 = new Date(); em7.setDate(em7.getDate() + 7);
    const em30 = new Date(); em30.setDate(em30.getDate() + 30);
    if (c.vencimento < hoje) return 'vencida';
    if (c.vencimento === hoje) return 'hoje';
    if (c.vencimento <= em7.toISOString().slice(0, 10)) return 'proximos7';
    if (c.vencimento <= em30.toISOString().slice(0, 10)) return 'proximos30';
    return 'futuro';
  }

  // ---- contratos ----
  // Salvar um contrato também mantém o cadastro de clientes e a obra em dia,
  // para o mesmo dado nunca precisar ser digitado duas vezes.
  async function salvarContrato(contrato) {
    const existe = contratos.some((c) => c.id === contrato.id);
    const lista = existe
      ? contratos.map((c) => (c.id === contrato.id ? contrato : c))
      : [contrato, ...contratos];
    const ok = await salvarContratos(lista);
    if (!ok) return false;

    // cliente: cria/atualiza no cadastro a partir dos dados do contrato
    const nomeCliente = (contrato.cliente?.nome || '').trim();
    if (nomeCliente) {
      const existente = clientes.find(
        (c) => c.id === contrato.clienteId || c.nome.trim().toLowerCase() === nomeCliente.toLowerCase()
      );
      const dados = {
        nome: nomeCliente,
        cpfCnpj: contrato.cliente.cpfCnpj || '',
        endereco: contrato.cliente.endereco || '',
        cidade: contrato.cliente.cidade || '',
        estado: contrato.cliente.estado || '',
        telefone: contrato.cliente.telefone || '',
        email: contrato.cliente.email || '',
      };
      if (existente) {
        salvarClientes(clientes.map((c) => (c.id === existente.id ? { ...c, ...dados } : c)));
      } else {
        salvarClientes([...clientes, { id: crypto.randomUUID(), ...dados, criadoEm: todayISO() }]);
      }
    }

    // obra: ao GERAR um contrato, a obra do cliente nasce junto, já com
    // cliente, endereço e orçamento vindos do próprio contrato.
    //
    // A pergunta aqui é "existe a obra?", e não "o contrato tem um
    // obraId?". Um obraId apontando para obra apagada é um vínculo
    // quebrado, e a pergunta antiga dava ele como resposta boa: a obra
    // nunca mais era criada, por mais que a pessoa gerasse o contrato de
    // novo. Perguntando pelas obras que existem, gerar outra vez conserta.
    if (contrato.status !== 'rascunho' && contrato.status !== 'cancelado' && nomeCliente) {
      const jaTem = obraDoContrato(obras, contrato);
      if (jaTem) {
        // a obra existe mas o contrato perdeu o fio — reata sem duplicar
        if (contrato.obraId !== jaTem.id) {
          await salvarContratos(lista.map((c) => (c.id === contrato.id ? { ...c, obraId: jaTem.id } : c)));
        }
      } else {
        const novaObra = novaObraDoContrato(contrato);
        const okObra = await salvarObras([...obras, novaObra]);
        if (okObra) {
          await salvarContratos(
            lista.map((c) => (c.id === contrato.id ? { ...c, obraId: novaObra.id } : c))
          );
          setAviso(`Obra "${novaObra.nome}" criada automaticamente a partir do contrato. Quando o serviço começar, abra a obra e clique em "Iniciar obra" para começar a contar os dias.`);
        }
      }
    }
    return true;
  }

  // Botão "Criar obra" da tela de Obras, para o contrato que ficou sem a
  // sua. Passa pelo mesmo caminho do salvamento, então vale a mesma regra
  // de não duplicar.
  async function criarObraDoContrato(contratoId) {
    const contrato = contratos.find((c) => c.id === contratoId);
    if (!contrato) return;
    await salvarContrato(contrato);
  }

  async function removerContrato(id) {
    return salvarContratos(contratos.filter((c) => c.id !== id));
  }

  async function atualizarParcelaContrato(contratoId, parcelaId, campos) {
    return salvarContratos(contratos.map((c) => (
      c.id === contratoId
        ? {
            ...c,
            parcelas: (c.parcelas || []).map((p) => (p.id === parcelaId ? { ...p, ...campos } : p)),
            atualizadoEm: todayISO(),
          }
        : c
    )));
  }

  // ---- formulário: cadastro/edição de fornecedor ----
  const [fnNome, setFnNome] = useState('');
  const [fnTelefone, setFnTelefone] = useState('');
  const [fnCategoria, setFnCategoria] = useState('');
  const [fnCnpj, setFnCnpj] = useState('');
  const [fnEmail, setFnEmail] = useState('');
  const [fnCidade, setFnCidade] = useState('');

  function limparFormFornecedor() {
    setFnNome(''); setFnTelefone(''); setFnCategoria('');
    setFnCnpj(''); setFnEmail(''); setFnCidade('');
  }

  async function cadastrarFornecedor() {
    setErro('');
    const nome = fnNome.trim();
    if (!nome) { setErro('Informe o nome do fornecedor.'); return; }
    const campos = {
      telefone: fnTelefone.trim(), categoria: fnCategoria.trim(),
      cnpj: fnCnpj.trim(), email: fnEmail.trim(), cidade: fnCidade.trim(),
    };
    const existente = fornecedores.find((f) => f.nome.toLowerCase() === nome.toLowerCase());
    let ok;
    if (existente) {
      ok = await atualizarFornecedor(existente.id, campos);
      if (ok) setAviso(`"${nome}" atualizado.`);
    } else {
      ok = await salvarFornecedores([...fornecedores, {
        id: crypto.randomUUID(), nome, ...campos, observacoes: '', criadoEm: todayISO(),
      }]);
      if (ok) setAviso(`"${nome}" cadastrado.`);
    }
    if (ok) limparFormFornecedor();
  }

  // ---- formulário: nova conta a pagar ----
  //
  // O formulário é o de uma NOTA FISCAL inteira, não o de um boleto: a
  // distribuidora fica em cima, escolhida uma vez só, e embaixo entra uma
  // linha por boleto que veio na nota. Chegou uma nota com três boletos,
  // são três linhas — sem repetir a distribuidora três vezes.
  const novoBoletoVazio = () => ({ id: crypto.randomUUID(), valor: '', vencimento: todayISO() });

  const [ctFornecedor, setCtFornecedor] = useState('');
  const [ctBoletos, setCtBoletos] = useState(() => [novoBoletoVazio()]);

  // As distribuidoras que aparecem para escolher. Não é só o cadastro de
  // fornecedores: entra também quem já cobrou um boleto, quem está numa
  // conta fixa e quem foi digitado num lançamento de obra. Nome que ficou
  // só na conta — de boleto antigo, de backup restaurado — voltava a
  // sumir da lista, e a distribuidora parecia não existir mais.
  const nomesDistribuidoras = useMemo(
    () => nomesDeDistribuidoras({ fornecedores, contas, contasFixas, lancamentos }),
    [fornecedores, contas, contasFixas, lancamentos]
  );

  function alterarBoleto(id, campos) {
    setCtBoletos((lista) => lista.map((b) => (b.id === id ? { ...b, ...campos } : b)));
  }

  // A linha nova já nasce com o valor da anterior e com o vencimento
  // seguindo o espaçamento que o dono já usou nesta nota (ver
  // proximoVencimentoBoleto). Com um boleto só na tela, a sugestão é dez
  // dias — o prazo curto é o que mais aparece nas notas da loja.
  // É só um chute para adiantar a digitação: os dois campos continuam
  // editáveis, e nada é gravado sem o dono conferir.
  function adicionarBoleto() {
    setCtBoletos((lista) => {
      const ultimo = lista[lista.length - 1];
      const sugerido = proximoVencimentoBoleto(lista.map((b) => b.vencimento));
      return [...lista, {
        id: crypto.randomUUID(),
        valor: ultimo ? ultimo.valor : '',
        vencimento: sugerido || todayISO(),
      }];
    });
  }

  // Tirar a última linha não faz sentido: o formulário sempre tem pelo
  // menos um boleto para preencher.
  function tirarBoleto(id) {
    setCtBoletos((lista) => (lista.length <= 1 ? lista : lista.filter((b) => b.id !== id)));
  }

  // Só entra na conta o que tem valor preenchido — a linha que o usuário
  // abriu e deixou em branco é simplesmente ignorada.
  function boletosPreenchidos(lista) {
    return lista.filter((b) => (parsePrecoBR(b.valor) || 0) > 0);
  }

  async function aoCriarConta() {
    setErro('');
    const fornecedorNome = ctFornecedor.trim();
    if (!fornecedorNome) { setErro('Escolha a distribuidora.'); return; }

    const preenchidos = boletosPreenchidos(ctBoletos);
    if (preenchidos.length === 0) { setErro('Informe o valor do boleto.'); return; }

    const boletos = [];
    for (const b of preenchidos) {
      const posicao = ctBoletos.indexOf(b) + 1;
      const valor = parsePrecoBR(b.valor);
      if (isNaN(valor) || valor <= 0) { setErro(`Boleto ${posicao}: informe um valor válido.`); return; }
      if (!b.vencimento) { setErro(`Boleto ${posicao}: informe a data de vencimento.`); return; }
      boletos.push({ valor, vencimento: b.vencimento });
    }

    const ok = await criarContas(fornecedorNome, boletos);
    if (ok) {
      // a distribuidora fica escolhida: quase sempre vem outra nota da
      // mesma de uma vez. Os boletos, esses sim, voltam para o zero.
      setCtBoletos([novoBoletoVazio()]);
    }
  }

  function baixarCSV(nomeArquivo, linhas) {
    const csv = linhas.map((linha) =>
      linha.map((campo) => `"${String(campo == null ? '' : campo).replace(/"/g, '""')}"`).join(';')
    ).join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nomeArquivo;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setAviso(`"${nomeArquivo}" baixado.`);
  }

  function exportarObraCSV(obra) {
    const itens = lancamentos.filter((l) => l.obraId === obra.id);
    const linhas = [['Data', 'Categoria', 'Descrição', 'Etapa', 'Fornecedor', 'Quantidade', 'Unidade', 'Valor Unit.', 'Total', 'Observação']];
    itens.forEach((l) => {
      const et = etapas.find((e) => e.id === l.etapaId);
      linhas.push([
        formatDateBR(l.data), GRUPOS_GASTO[grupoDeGasto(l)].label, l.descricao, et ? et.nome : '',
        l.fornecedorNome || '', l.quantidade, l.unidade, l.preco, l.total, l.observacao || '',
      ]);
    });
    baixarCSV(`${obra.nome.replace(/[^a-z0-9]+/gi, '-')}.csv`, linhas);
  }

  function exportarTudoCSV() {
    const linhas = [['Obra', 'Data', 'Categoria', 'Descrição', 'Etapa', 'Fornecedor', 'Quantidade', 'Unidade', 'Valor Unit.', 'Total', 'Observação']];
    lancamentos.forEach((l) => {
      const o = obras.find((ob) => ob.id === l.obraId);
      const et = etapas.find((e) => e.id === l.etapaId);
      linhas.push([
        o ? o.nome : '', formatDateBR(l.data), GRUPOS_GASTO[grupoDeGasto(l)].label, l.descricao, et ? et.nome : '',
        l.fornecedorNome || '', l.quantidade, l.unidade, l.preco, l.total, l.observacao || '',
      ]);
    });
    baixarCSV('extrato-completo.csv', linhas);
  }

  // Recebe a lista já filtrada quando vem do relatório; sem argumento
  // (o botão de Relatórios) exporta tudo.
  function exportarContasCSV(lista) {
    const linhas = [['Distribuidora', 'Valor', 'Vencimento', 'Status']];
    (Array.isArray(lista) ? lista : contas).forEach((c) => {
      linhas.push([nomeDaConta(c), c.valor, formatDateBR(c.vencimento), c.status === 'pago' ? 'Paga' : 'Pendente']);
    });
    baixarCSV('contas-a-pagar.csv', linhas);
  }

  function exportarContratosCSV() {
    const linhas = [['Número', 'Status', 'Cliente', 'CPF/CNPJ', 'Obra', 'Valor', 'Parcelas', 'Recebido', 'A receber', 'Gerado em']];
    contratos.forEach((c) => {
      const r = resumoParcelas(c.parcelas);
      linhas.push([
        c.numero || '(rascunho)', c.status, c.cliente?.nome || '', c.cliente?.cpfCnpj || '',
        (obras.find((ob) => ob.id === c.obraId) || {}).nome || '', c.valorTotal, (c.parcelas || []).length, r.recebido, r.aReceber,
        c.geradoEm ? formatDateBR(c.geradoEm) : '',
      ]);
    });
    baixarCSV('contratos.csv', linhas);
  }

  function exportarParcelasCSV() {
    const SITUACAO = { pago: 'Recebida', parcial: 'Recebida em parte', pendente: 'A receber' };
    const linhas = [['Contrato', 'Cliente', 'Obra', 'Parcela', 'Etapa', 'Valor', 'Vencimento', 'Situação', 'Valor pago', 'Falta receber', 'Quitada em']];
    contratos.forEach((c) => {
      (c.parcelas || []).forEach((p) => {
        linhas.push([
          c.numero || '(rascunho)', c.cliente?.nome || '', (obras.find((ob) => ob.id === c.obraId) || {}).nome || '',
          p.ordem, p.etapa || '', p.valor, p.vencimento ? formatDateBR(p.vencimento) : '',
          SITUACAO[statusParcela(p)], valorPagoParcela(p), saldoParcela(p),
          p.dataPagamento ? formatDateBR(p.dataPagamento) : '',
        ]);
      });
    });
    baixarCSV('parcelas-a-receber.csv', linhas);
  }

  function exportarMateriaisCSV() {
    const linhas = [['Material', 'Unidade', 'Quantidade', 'Compras', 'Total gasto', 'Preço médio', 'Menor preço', 'Maior preço', 'Último preço']];
    rankingMateriais(lancamentos).forEach((m) => {
      const st = estatisticasMaterial(lancamentos, m.descricao);
      linhas.push([
        m.descricao, m.unidade, m.quantidade, m.compras,
        st.totalGasto, st.precoMedio.toFixed(2), st.menorPreco, st.maiorPreco, st.ultimoPreco,
      ]);
    });
    baixarCSV('materiais.csv', linhas);
  }

  // ---- backup completo do sistema (baixar / restaurar) ----
  function exportarBackupCompleto() {
    const backup = {
      sistema: 'casaseco-custo-obra',
      versaoBackup: 1,
      geradoEm: new Date().toISOString(),
      dados: { obras, produtos, lancamentos, etapas, fornecedores, contas, contasFixas, contratos, clientes, montadores, crediario, configuracao },
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const carimbo = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup-casaseco-${carimbo}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    try { localStorage.setItem('casaseco-ultimo-backup', new Date().toISOString()); } catch (e) { /* ignora */ }
    setUltimoBackup(new Date().toISOString());
    setAviso('Backup completo baixado. Guarde esse arquivo em um lugar seguro (e-mail, Google Drive, pendrive).');
  }

  function abrirSeletorRestauracao() {
    if (backupInputRef.current) backupInputRef.current.click();
  }

  function handleArquivoRestauracao(e) {
    const arquivo = e.target.files && e.target.files[0];
    e.target.value = ''; // permite escolher o mesmo arquivo de novo depois, se precisar
    if (!arquivo) return;

    const leitor = new FileReader();
    leitor.onload = () => {
      let backup;
      try {
        backup = JSON.parse(leitor.result);
      } catch (err) {
        setErro('Esse arquivo não é um backup válido (não é um JSON legível).');
        return;
      }
      const dados = backup && backup.dados;
      // As listas opcionais são opcionais de propósito: backups antigos,
      // feitos antes de um módulo existir, não têm a chave e continuam
      // válidos — restauram sem ela, em vez de serem rejeitados.
      const chavesObrigatorias = ['obras', 'produtos', 'lancamentos', 'etapas', 'fornecedores', 'contas'];
      const listasOpcionais = ['contratos', 'clientes', 'montadores', 'crediario', 'contasFixas'];
      const valido = dados
        && chavesObrigatorias.every((k) => Array.isArray(dados[k]))
        && listasOpcionais.every((k) => dados[k] === undefined || Array.isArray(dados[k]));
      if (!valido) {
        setErro('Esse arquivo não parece um backup do Casas Eco (faltam dados esperados).');
        return;
      }
      confirmar(
        `Restaurar este backup vai SUBSTITUIR todos os dados atuais (obras, lançamentos, catálogo, fornecedores e contas) pelos dados do arquivo${backup.geradoEm ? ` de ${formatDateBR(backup.geradoEm.slice(0, 10))}` : ''}. O que está salvo agora será perdido. Tem certeza?`,
        () => aplicarRestauracao(dados)
      );
    };
    leitor.onerror = () => setErro('Não foi possível ler o arquivo selecionado.');
    leitor.readAsText(arquivo);
  }

  async function aplicarRestauracao(dados) {
    const resultados = await Promise.all([
      salvarObras(dados.obras),
      salvarProdutos(dados.produtos),
      salvarLancamentos(dados.lancamentos),
      salvarEtapas(dados.etapas),
      salvarFornecedores(dados.fornecedores),
      salvarContas(dados.contas),
      salvarContasFixas(dados.contasFixas || []),
      salvarContratos(dados.contratos || []),
      salvarClientes(dados.clientes || []),
      salvarMontadores(dados.montadores || []),
      salvarCrediario(dados.crediario || []),
      salvarConfiguracao(normalizarConfiguracao(dados.configuracao || null)),
    ]);
    if (resultados.every(Boolean)) {
      setAviso('Backup restaurado com sucesso.');
    } else {
      setErro('Alguns dados podem não ter sido restaurados. Confira e tente novamente se necessário.');
    }
  }

  // Gasto por categoria do RELATÓRIO: a madeira é somada à parte, em vez de
  // ficar dentro de "Produtos da Loja" inflando o total da loja (ver
  // grupoDeGasto em src/produtos/madeiras.js).
  function gastosPorCategoriaGeral() {
    return Object.entries(GRUPOS_GASTO).map(([key, grupo]) => ({
      label: grupo.label,
      total: lancamentos.filter((l) => grupoDeGasto(l) === key).reduce((a, l) => a + l.total, 0),
    })).filter((c) => c.total > 0).sort((a, b) => b.total - a.total);
  }

  function gastosPorFornecedorGeral() {
    const porNome = {};
    lancamentos.forEach((l) => {
      const nome = String(l.fornecedorNome || '').trim();
      if (!nome) return;
      const k = chaveFornecedor(nome);
      if (!porNome[k]) porNome[k] = { nome, total: 0 };
      porNome[k].total += l.total;
    });
    return Object.values(porNome).sort((a, b) => b.total - a.total);
  }

  async function vincularMadeirasAntigas(distribuidora) {
    const atualizados = vincularMadeirasAoFornecedor(lancamentos, distribuidora);
    const quantos = atualizados.filter((l, i) => l !== lancamentos[i]).length;
    if (quantos === 0) return;
    const ok = await salvarLancamentos(atualizados);
    if (!ok) return;
    salvarFornecedores(upsertFornecedor(fornecedores, distribuidora));
    setAviso(`${quantos} lançamento(s) de madeira vinculado(s) a ${distribuidora}.`);
  }

  // Sobe (-1) ou desce (1) uma obra uma casa na tela de Início. A troca é
  // com a obra vizinha VISÍVEL, para o filtro de obras não atrapalhar —
  // ver src/obra/ordemObras.js. Nenhum dado da obra é tocado.
  function reordenarObra(id, direcao, idsVisiveis) {
    const ordem = moverObra(obras, configuracao.ordemObras, id, direcao, idsVisiveis);
    salvarConfiguracao({ ...configuracao, ordemObras: ordem });
  }

  // Move um quadradinho de valor uma casa para a esquerda (-1) ou para a
  // direita (1). A ordem vale para todas as obras e é salva na
  // configuração, então segue igual no celular.
  function reordenarCategoria(key, direcao) {
    const ordem = moverCategoria(configuracao, key, direcao);
    salvarConfiguracao({ ...configuracao, ordemCategoriasObra: ordem });
  }

  // A caixaria é comprada em outro lugar, mas o sistema já preencheu a
  // distribuidora nela no passado. Isto tira o nome só desses
  // lançamentos — o gasto, a data e a obra continuam onde estão; o que
  // some é a atribuição errada no relatório por fornecedor.
  async function tirarDistribuidoraDaCaixaria(distribuidora) {
    const atualizados = tirarFornecedorDaCaixaria(lancamentos, distribuidora);
    const quantos = atualizados.filter((l, i) => l !== lancamentos[i]).length;
    if (quantos === 0) return;
    const ok = await salvarLancamentos(atualizados);
    if (!ok) return;
    setAviso(`${quantos} lançamento(s) de caixaria não está(ão) mais em ${distribuidora}.`);
  }

  async function copiarResumoObra(obra) {
    const itens = lancamentos.filter((l) => l.obraId === obra.id);
    let texto = `RESUMO DA OBRA: ${obra.nome}\n`;
    texto += `Cadastrada em: ${formatDateBR(obra.criadoEm)}\n`;
    texto += obraFoiIniciada(obra)
      ? `Início da obra: ${formatDateBR(obra.inicioObraEm)} (${textoDiasDeObra(obra)})\n`
      : 'Início da obra: ainda não registrado\n';
    if (obra.orcamento) texto += `Orçamento: ${formatMoney(obra.orcamento)}\n`;
    texto += `Total gasto: ${formatMoney(totalObra(obra.id))}\n\n`;
    Object.entries(GRUPOS_GASTO).forEach(([key, grupo]) => {
      const doGrupo = itens.filter((i) => grupoDeGasto(i) === key);
      if (doGrupo.length === 0) return;
      const totalDoGrupo = doGrupo.reduce((a, i) => a + (Number(i.total) || 0), 0);
      texto += `--- ${grupo.label} (${formatMoney(totalDoGrupo)}) ---\n`;
      doGrupo.forEach((i) => {
        // Pagamento de mão de obra não tem quantidade nem preço unitário:
        // escrever "1  x R$ 500,00 = R$ 500,00" só confundiria quem lê.
        texto += ehPagamentoDeMaoDeObra(i.categoria)
          ? `${formatDateBR(i.data)} | ${i.descricao} | ${formatMoney(i.total)}\n`
          : `${formatDateBR(i.data)} | ${i.descricao} | ${i.quantidade} ${i.unidade} x ${formatMoney(i.preco)} = ${formatMoney(i.total)}\n`;
      });
      texto += '\n';
    });
    try {
      await navigator.clipboard.writeText(texto);
      setAviso('Resumo copiado! Já pode colar num WhatsApp, e-mail etc.');
    } catch (e) {
      setErro('Não foi possível copiar automaticamente. Selecione e copie manualmente se precisar.');
    }
  }

  function totalObra(obraId) {
    return lancamentos.filter((l) => l.obraId === obraId).reduce((a, l) => a + l.total, 0);
  }

  function totalObraCategoria(obraId, categoria) {
    return lancamentos
      .filter((l) => l.obraId === obraId && l.categoria === categoria)
      .reduce((a, l) => a + l.total, 0);
  }

  function abrirObra(id) {
    setObraAtivaId(id);
    setCategoriaAtiva('produto_loja');
    setView('obra');
  }

  function removerLancamento(id) {
    salvarLancamentos(lancamentos.filter((l) => l.id !== id));
  }

  // ---- catálogo global de produtos da loja ----
  const [npNome, setNpNome] = useState('');
  const [npUnidade, setNpUnidade] = useState('UN');
  const [npPreco, setNpPreco] = useState('');
  const [npEditandoId, setNpEditandoId] = useState(null);

  // Devolve a MESMA lista quando nada mudou de verdade (mesmo preço, mesma
  // unidade). Antes, comprar duas vezes o mesmo item pelo mesmo preço
  // reescrevia o catálogo inteiro no banco e ainda acrescentava uma linha
  // repetida no histórico de preço. Com o catálogo do PDV isso era quase
  // 700 KB subindo a cada lançamento, sem nenhuma informação nova.
  function upsertProduto(lista, { nome, preco, unidade }, hoje) {
    const nomeNormalizado = normalizeProductName(nome);
    const unidadeNormalizada = normalizeUnit(unidade);
    const idx = lista.findIndex((p) => p.nome.toLowerCase() === nomeNormalizado.toLowerCase());
    if (idx >= 0) {
      const existente = lista[idx];
      const mesmoPreco = Number(existente.preco) === Number(preco);
      const mesmaUnidade = !unidadeNormalizada || existente.unidade === unidadeNormalizada;
      if (mesmoPreco && mesmaUnidade) return lista;
      const historico = [...(existente.historico || []), { preco: existente.preco, data: existente.atualizadoEm }];
      const copia = lista.slice();
      copia[idx] = { ...existente, preco, unidade: unidadeNormalizada || existente.unidade, atualizadoEm: hoje, historico };
      return copia;
    }
    return [...lista, {
      id: crypto.randomUUID(), nome: nomeNormalizado, unidade: unidadeNormalizada || 'UN', preco,
      criadoEm: hoje, atualizadoEm: hoje, historico: [],
    }];
  }

  function editarProduto(produto) {
    setNpEditandoId(produto.id);
    setNpNome(produto.nome);
    setNpUnidade(produto.unidade);
    setNpPreco(String(produto.preco));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelarEdicaoProduto() {
    setNpEditandoId(null);
    setNpNome(''); setNpUnidade('UN'); setNpPreco('');
  }

  async function cadastrarProduto(e) {
    if (e && e.preventDefault) e.preventDefault();
    setErro('');
    const nome = normalizeProductName(npNome);
    const unidade = normalizeUnit(npUnidade) || 'UN';
    const preco = parsePrecoBR(npPreco);
    if (!nome || isNaN(preco) || preco < 0) {
      setErro('Preencha o nome e um preço válido para o produto.');
      return;
    }
    const hoje = todayISO();

    if (npEditandoId) {
      // edição de um produto existente (permite até renomear, sem duplicar)
      const duplicado = produtos.find((p) => p.id !== npEditandoId && p.nome.toLowerCase() === nome.toLowerCase());
      if (duplicado) {
        setErro(`Já existe um produto chamado "${nome}" no catálogo.`);
        return;
      }
      const original = produtos.find((p) => p.id === npEditandoId);
      const historico = original && original.preco !== preco
        ? [...(original.historico || []), { preco: original.preco, data: original.atualizadoEm }]
        : (original ? original.historico || [] : []);
      const ok = await salvarProdutos(produtos.map((p) => p.id === npEditandoId
        ? { ...p, nome, unidade, preco, atualizadoEm: hoje, historico }
        : p));
      if (ok) {
        setAviso(`"${nome}" atualizado.`);
        cancelarEdicaoProduto();
      }
      return;
    }

    const ok = await salvarProdutos(upsertProduto(produtos, { nome, preco, unidade }, hoje));
    if (ok) {
      setAviso(`"${nome}" salvo no catálogo.`);
      setNpNome(''); setNpPreco('');
    }
  }

  function removerProduto(id, nome) {
    confirmar(`Remover "${nome}" do catálogo?`, () => {
      salvarProdutos(produtos.filter((p) => p.id !== id));
      if (npEditandoId === id) cancelarEdicaoProduto();
    });
  }

  // ---- busca do catálogo ----
  const [buscaCatalogo, setBuscaCatalogo] = useState('');
  const [ordemCatalogo, setOrdemCatalogo] = useState('nome');

  // ---- importação do PDV ----
  const [importAberto, setImportAberto] = useState(false);
  const [importTexto, setImportTexto] = useState('');
  const [importPreview, setImportPreview] = useState(null);

  function analisarImportacao() {
    setErro('');
    const { itens, invalidas } = parseImportado(importTexto);
    if (itens.length === 0) {
      setErro('Não encontrei nenhum produto válido no texto/arquivo. Formato esperado: nome, preço (uma linha por produto).');
      setImportPreview(null);
      return;
    }
    const novos = [];
    const atualizados = [];
    itens.forEach((it) => {
      const existente = produtos.find((p) => p.nome.toLowerCase() === it.nome.toLowerCase());
      if (existente) atualizados.push({ ...it, precoAntigo: existente.preco });
      else novos.push(it);
    });
    setImportPreview({ itens, novos, atualizados, invalidas });
  }

  function handleArquivoImport(e) {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setImportTexto(String(ev.target.result || ''));
    reader.onerror = () => setErro('Não foi possível ler o arquivo.');
    reader.readAsText(file, 'utf-8');
  }

  function confirmarImportacao() {
    if (!importPreview) return;
    const hoje = todayISO();
    let lista = produtos.slice();
    importPreview.itens.forEach((it) => { lista = upsertProduto(lista, it, hoje); });
    salvarProdutos(lista);
    setAviso(`Importação concluída: ${importPreview.novos.length} novo(s), ${importPreview.atualizados.length} atualizado(s).`);
    setImportPreview(null);
    setImportTexto('');
    setImportAberto(false);
  }

  // ---- lançamento dentro de uma obra ----
  //
  // Os campos do formulário NÃO moram aqui: eles ficam dentro do próprio
  // formulário (src/obra/FormLancamento.jsx). O App é uma tela só, com
  // dezenas de estados, e cada tecla digitada num campo daqui
  // re-renderizava tudo — no celular, com o catálogo do PDV carregado,
  // isso dava mais de um décimo de segundo de atraso por letra. O que o
  // App guarda é só QUAL lançamento está sendo editado.
  const [editandoId, setEditandoId] = useState(null);
  const [buscaLancamento, setBuscaLancamento] = useState('');

  // ---- reconhecimento do item (catálogo inteligente) ----
  //
  // Quem responde o que é o item: primeiro o que o dono já corrigiu,
  // depois o que ele já lançou, depois o catálogo local de palavras. Ver
  // src/produtos/classificacao.js — nenhuma dessas três chama rede.
  const classificarItem = useCallback(
    (nome) => classificar(nome, { lancamentos, aprendidas: classificacoes }),
    [lancamentos, classificacoes]
  );
  const historicoDoProduto = useCallback(
    (nome) => historicoDePrecos(nome, lancamentos, obras),
    [lancamentos, obras]
  );
  // A correção do dono vira regra para sempre, para o sistema não errar
  // duas vezes a mesma coisa.
  function corrigirClassificacao(nome, escolha) {
    salvarClassificacoes(aprenderCorrecao(classificacoes, nome, escolha));
  }

  // Abrir um lançamento para editar: o formulário se remonta já com os
  // valores dele (ver a `key` do FormLancamento lá embaixo).
  function editarLancamento(item) {
    setCategoriaAtiva(item.categoria);
    setEditandoId(item.id);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Grava o que o formulário entregou. A validação (campo vazio, valor
  // inválido) já aconteceu lá dentro; aqui fica só a parte que mexe em
  // dado: catálogo, fornecedor e a lista de lançamentos.
  async function salvarLancamento({ nome, quantidade, preco, unidade, data, observacao, etapaId, fornecedorNome, subcategoria, tipo }) {
    setErro('');
    const hoje = data || todayISO();
    let produtoId = null;

    // categoria "produto da loja": o catálogo acompanha o que foi
    // comprado, como uma planilha. A LISTA nova é montada aqui, mas a
    // gravação dela não segura o lançamento: ver o Promise.all abaixo.
    let listaProdutos = null;
    if (categoriaAtiva === 'produto_loja') {
      listaProdutos = upsertProduto(produtos, { nome, preco, unidade }, hoje);
      const encontrado = listaProdutos.find((p) => p.nome.toLowerCase() === nome.toLowerCase());
      produtoId = encontrado ? encontrado.id : null;
    }

    if (fornecedorNome) {
      salvarFornecedores(upsertFornecedor(fornecedores, fornecedorNome));
    }

    // Item de nome amadeirado lançado DE PROPÓSITO em outra seção
    // ("FORRO PVC" em Produtos da Loja) fica marcado, e aí nem a migração
    // nem os relatórios o puxam para Madeiras.
    const secaoManual = categoriaAtiva !== CATEGORIA_MADEIRAS && ehMadeira(nome, categoriaAtiva);
    const pagamento = ehPagamentoDeMaoDeObra(categoriaAtiva);

    const item = {
      id: editandoId || crypto.randomUUID(),
      obraId: obraAtivaId,
      categoria: categoriaAtiva,
      secaoManual,
      produtoId,
      descricao: nome,
      unidade,
      quantidade,
      preco,
      total: quantidade * preco,
      data: hoje,
      observacao,
      etapaId,
      fornecedorNome,
      // o que o sistema reconheceu (ou o que o dono corrigiu): fica
      // gravado para o relatório não ter que adivinhar de novo
      subcategoria: subcategoria || null,
      tipo: tipo || null,
    };

    // As duas gravações saem JUNTAS, não uma esperando a outra. Antes o
    // catálogo (quase 700 KB) subia primeiro e só então a lista de
    // lançamentos: o item levava mais de dois segundos para aparecer na
    // tela, mesmo já estando pronto aqui. Quem escreve na tela é o
    // `salvarLancamentos`, que atualiza o estado antes de falar com o
    // banco — por isso o item aparece na hora.
    const listaFinal = editandoId
      ? lancamentos.map((l) => (l.id === editandoId ? item : l))
      : [item, ...lancamentos];

    const [ok, okProduto] = await Promise.all([
      salvarLancamentos(listaFinal),
      listaProdutos && listaProdutos !== produtos ? salvarProdutos(listaProdutos) : Promise.resolve(true),
    ]);

    if (ok && okProduto) {
      setAviso(editandoId
        ? `"${item.descricao}" atualizado.`
        : pagamento
          ? `${formatMoney(item.total)} pagos a ${item.descricao} em ${formatDateBR(item.data)}.`
          : `"${item.descricao}" lançado.`);
    }
    if (ok) setEditandoId(null);
    return ok;
  }

  // ---- lista colada ----
  //
  // A compra inteira numa gravação só. É o mesmo lançamento de sempre,
  // com três diferenças: a data, a distribuidora, a etapa e a observação
  // vêm de fora (valem para a lista toda, que é uma compra só), os itens
  // chegam prontos da tela de conferência, e tudo é gravado de uma vez —
  // meia lista lançada porque a internet caiu no meio seria pior do que
  // não ter lançado nada.
  async function lancarListaColada(itens, { data, fornecedorNome, etapaId, observacao }) {
    if (!itens || itens.length === 0) return false;
    const quando = data || todayISO();

    // Produto da loja continua alimentando o catálogo, igual ao
    // lançamento de um item só.
    let listaProdutos = produtos;
    if (categoriaAtiva === 'produto_loja') {
      itens.forEach((i) => {
        listaProdutos = upsertProduto(listaProdutos, { nome: i.descricao, preco: i.preco, unidade: i.unidade }, quando);
      });
      const okProduto = await salvarProdutos(listaProdutos);
      if (!okProduto) return false;
    }

    const novos = itens.map((i) => ({
      id: crypto.randomUUID(),
      obraId: obraAtivaId,
      categoria: categoriaAtiva,
      secaoManual: categoriaAtiva !== CATEGORIA_MADEIRAS && ehMadeira(i.descricao, categoriaAtiva),
      produtoId: categoriaAtiva === 'produto_loja'
        ? (listaProdutos.find((p) => p.nome.toLowerCase() === i.descricao.toLowerCase()) || {}).id || null
        : null,
      descricao: i.descricao,
      unidade: i.unidade,
      quantidade: i.quantidade,
      preco: i.preco,
      total: i.quantidade * i.preco,
      data: quando,
      observacao: observacao || '',
      etapaId: etapaId || null,
      fornecedorNome: fornecedorNome || '',
    }));

    const ok = await salvarLancamentos([...novos, ...lancamentos]);
    if (!ok) return false;
    if (fornecedorNome) salvarFornecedores(upsertFornecedor(fornecedores, fornecedorNome));
    const total = novos.reduce((a, l) => a + l.total, 0);
    setAviso(novos.length === 1
      ? `"${novos[0].descricao}" lançado — ${formatMoney(total)}.`
      : `${novos.length} itens lançados — ${formatMoney(total)}.`);
    return true;
  }

  // ---- contas pesadas, feitas uma vez por mudança de dado ----
  //
  // Tudo daqui varre o catálogo inteiro e a lista de lançamentos. Sem o
  // useMemo, cada tecla digitada no formulário refazia TODAS elas (o app
  // inteiro re-renderiza a cada tecla), e com o catálogo do PDV isso dava
  // uns quatro décimos de segundo de atraso por letra. Agora só refazem
  // quando o dado de que dependem muda.
  const catalogoAtivo = useMemo(
    () => catalogoPorCategoria(categoriaAtiva, produtos, lancamentos),
    [categoriaAtiva, produtos, lancamentos]
  );
  // Mão de obra não tem catálogo de item: o que se repete é o NOME de quem
  // recebe. Ver src/obra/maoDeObra.js.
  const pagamentoMaoDeObra = ehPagamentoDeMaoDeObra(categoriaAtiva);
  const nomesQuemRecebe = useMemo(
    () => (pagamentoMaoDeObra ? nomesDeQuemRecebe({ lancamentos, montadores }) : []),
    [pagamentoMaoDeObra, lancamentos, montadores]
  );
  // lista que a tela do Catálogo mostra: o catálogo inteiro passado pela
  // busca e pela ordenação escolhidas na própria tela.
  const produtosDoCatalogo = useMemo(
    () => filtrarOrdenarProdutos(produtos, buscaCatalogo, ordemCatalogo),
    [produtos, buscaCatalogo, ordemCatalogo]
  );
  // catálogo oferecido no crediário: produtos cadastrados + tabela de
  // madeiras, que são as duas listas de itens que a loja já tem.
  const catalogoCrediario = useMemo(() => catalogoParaRetirada(produtos, CATALOGO_VENDA), [produtos]);
  // lançamentos de madeira que ficaram sem fornecedor (os de antes do
  // vínculo com a distribuidora existir) — a tela de Configurações
  // oferece corrigir todos de uma vez
  const madeirasPendentes = useMemo(() => madeirasSemFornecedor(lancamentos), [lancamentos]);

  // caixaria que ficou com a distribuidora anotada — a mesma tela oferece
  // tirar, porque essa madeira é comprada em outro lugar
  const caixariaNaDistribuidora = useMemo(
    () => caixariaComFornecedor(lancamentos, fornecedorDasMadeiras(configuracao)),
    [lancamentos, configuracao]
  );

  // Produtos que podem ser o mesmo item escrito de dois jeitos. O
  // sistema NUNCA junta sozinho — só mostra o par para o dono decidir.
  // Ver possiveisDuplicados em src/produtos/catalogoCentral.js.
  const duplicadosDoCatalogo = useMemo(
    () => possiveisDuplicados(catalogoCompleto({ produtos, lancamentos, obras, favoritos })),
    [produtos, lancamentos, obras, favoritos]
  );

  if (loading) {
    return <DashboardSkeleton />;
  }

  const obraAtiva = obras.find((o) => o.id === obraAtivaId);
  const obraConcluida = obraEstaConcluida(obraAtiva);
  const etapasDaObra = obraAtiva ? etapas.filter((et) => et.obraId === obraAtiva.id) : [];
  const lancamentoEmEdicao = editandoId ? lancamentos.find((l) => l.id === editandoId) || null : null;

  const paginaAtual = (view === 'obra' || view === 'resumo') && obraAtiva
    ? {
        titulo: obraAtiva.nome,
        subtitulo: view === 'resumo'
          ? 'Resumo final da obra'
          : `${obraFoiIniciada(obraAtiva) ? textoDiasDeObra(obraAtiva) : 'Obra ainda não iniciada'}${obraConcluida ? ' · Concluída' : ''}`,
      }
    : (PAGINA_META[view] || PAGINA_META.home);
  const obraDoModalIniciar = modalIniciarId ? obras.find((o) => o.id === modalIniciarId) : null;
  const obraDoModalFinalizar = modalFinalizarId ? obras.find((o) => o.id === modalFinalizarId) : null;
  const obraDoSucesso = sucessoFinalizacaoId ? obras.find((o) => o.id === sucessoFinalizacaoId) : null;

  return (
    <div className="eco-tela bg-stone-50 text-stone-800 flex">
      {/* ---- barra lateral (desktop) ---- */}
      <aside className={`hidden sm:flex flex-col eco-sidebar bg-white border-r border-stone-200 flex-shrink-0 ${sidebarColapsada ? 'w-[76px]' : 'w-64'}`}>
        <button
          onClick={() => { setView('home'); setObraAtivaId(null); }}
          className="h-16 flex items-center gap-2.5 px-4 border-b border-stone-100 overflow-hidden flex-shrink-0"
        >
          <img src="/logo-casas-eco.jpeg" alt="Casas Eco" className="h-8 w-8 object-contain rounded flex-shrink-0" />
          {!sidebarColapsada && (
            <span className="flex flex-col leading-tight text-left overflow-hidden whitespace-nowrap">
              <span className="font-bold text-green-800 text-sm tracking-tight">CASAS ECO</span>
              <span className="text-xs text-stone-400">Custo de Obra</span>
            </span>
          )}
        </button>

        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const ativo = view === item.key || (item.key === 'home' && (view === 'obra' || view === 'resumo'));
            return (
              <button
                key={item.key}
                onClick={() => { setView(item.key); if (item.key === 'home') setObraAtivaId(null); }}
                title={sidebarColapsada ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150 ${
                  sidebarColapsada ? 'justify-center' : ''
                } ${ativo ? 'bg-green-50 text-green-700' : 'text-stone-500 hover:bg-stone-100 hover:text-stone-800'}`}
              >
                <Icon size={18} className="flex-shrink-0" />
                {!sidebarColapsada && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-stone-100 space-y-1">
          {sidebarColapsada
            ? <div className="flex justify-center pb-1"><SeletorTema modo="botao" /></div>
            : <SeletorTema className="mb-1.5" />}
          {!sidebarColapsada && (
            <div className="flex items-center gap-1.5 text-xs px-2 py-1.5">
              <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${window.storage ? 'bg-green-500' : 'bg-red-500'}`}></span>
              <span className={window.storage ? 'text-green-700' : 'text-red-500'}>
                {window.storage ? 'Salvamento ativo' : 'Salvamento indisponível'}
              </span>
            </div>
          )}
          {!sidebarColapsada && usuario?.email && (
            <p className="text-[11px] text-stone-400 px-2 truncate" title={usuario.email}>{usuario.email}</p>
          )}
          <div className={`flex gap-1 ${sidebarColapsada ? 'flex-col' : ''}`}>
            <button
              onClick={() => setTrocandoSenha(true)}
              title="Trocar minha senha"
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition-colors duration-150"
            >
              <KeyRound size={16} />
              {!sidebarColapsada && <span className="text-xs">Senha</span>}
            </button>
            <button
              onClick={sair}
              title="Sair"
              className="flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition-colors duration-150"
            >
              <LogOut size={16} />
              {!sidebarColapsada && <span className="text-xs">Sair</span>}
            </button>
          </div>
          <button
            onClick={() => setSidebarColapsada((v) => !v)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700 transition-colors duration-150"
          >
            {sidebarColapsada ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
          </button>
        </div>
      </aside>

      {/* barra de navegação fixa embaixo, só no celular: os itens principais
          ficam à mão e o resto abre no botão "Mais" */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 bg-white/95 backdrop-blur border-t border-stone-200 flex z-20 eco-rodape-seguro">
        {NAV_ITEMS.filter((i) => i.primario).sort((a, b) => a.ordemMobile - b.ordemMobile).map((item) => {
          const Icon = item.icon;
          const ativo = view === item.key || (item.key === 'home' && (view === 'obra' || view === 'resumo'));
          return (
            <button
              key={item.key}
              onClick={() => { setView(item.key); if (item.key === 'home') setObraAtivaId(null); }}
              className={`flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] leading-tight transition-colors duration-150 ${ativo ? 'text-green-700' : 'text-stone-400'}`}
            >
              <Icon size={18} />
              <span className="truncate max-w-full px-0.5">{item.label}</span>
            </button>
          );
        })}
        {(() => {
          const secundarios = NAV_ITEMS.filter((i) => !i.primario);
          const ativoNoMais = secundarios.some((i) => i.key === view);
          return (
            <button
              onClick={() => setMenuMaisAberto(true)}
              className={`flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] leading-tight transition-colors duration-150 ${ativoNoMais ? 'text-green-700' : 'text-stone-400'}`}
            >
              <MoreHorizontal size={18} />
              <span className="truncate max-w-full px-0.5">Mais</span>
            </button>
          );
        })()}
      </nav>

      {/* painel "Mais" (celular) */}
      {menuMaisAberto && createPortal(
        <>
          <div className="fixed inset-0 bg-black/30 z-40 animate-fade-in sm:hidden" onClick={() => setMenuMaisAberto(false)} />
          <div className="fixed inset-x-0 bottom-0 z-50 rounded-t-2xl shadow-popover bg-white animate-sheet-up sm:hidden eco-rodape-seguro">
            <div className="flex justify-center pt-2 pb-1">
              <span className="w-10 h-1 rounded-full bg-stone-200" />
            </div>
            <div className="flex items-center justify-between px-4 pb-2 border-b border-stone-100">
              <p className="text-sm font-semibold text-stone-700">Todas as áreas</p>
              <button onClick={() => setMenuMaisAberto(false)} className="eco-icon-btn -mr-1.5">
                <X size={16} />
              </button>
            </div>
            <div className="p-2 grid grid-cols-3 gap-1.5">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const ativo = view === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => {
                      setView(item.key);
                      if (item.key === 'home') setObraAtivaId(null);
                      setMenuMaisAberto(false);
                    }}
                    className={`flex flex-col items-center justify-center gap-1.5 py-3.5 rounded-xl border text-[11px] font-medium transition-colors ${
                      ativo ? 'bg-green-50 border-green-200 text-green-800' : 'bg-white border-stone-200 text-stone-600'
                    }`}
                  >
                    <Icon size={20} />
                    <span className="truncate max-w-full px-1">{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="px-4 pt-3 border-t border-stone-100">
              <SeletorTema />
            </div>
            <div className="px-4 pb-6 mb-16 pt-3 flex items-center gap-2">
              {usuario?.email && (
                <p className="text-[11px] text-stone-400 truncate flex-1" title={usuario.email}>{usuario.email}</p>
              )}
              <button
                onClick={() => { setMenuMaisAberto(false); setTrocandoSenha(true); }}
                className="eco-btn-secondary eco-btn-xs flex-shrink-0"
              >
                <KeyRound size={12} /> Senha
              </button>
              <button onClick={sair} className="eco-btn-secondary eco-btn-xs flex-shrink-0">
                <LogOut size={12} /> Sair
              </button>
            </div>
          </div>
        </>,
        document.body
      )}

      {trocandoSenha && createPortal(
        <TrocarSenha
          onFechar={() => setTrocandoSenha(false)}
          onPronto={() => { setTrocandoSenha(false); setAviso('Senha trocada.'); }}
        />,
        document.body
      )}

      {/* ---- coluna principal ---- */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b border-stone-200 px-4 sm:px-6 py-3 flex items-center gap-3">
          <button
            onClick={() => { setView('home'); setObraAtivaId(null); }}
            className="sm:hidden flex-shrink-0"
          >
            <img src="/logo-casas-eco.jpeg" alt="Casas Eco" className="h-8 w-8 object-contain rounded" />
          </button>
          <div className="min-w-0 flex-1">
            <h1 className="text-base sm:text-lg font-semibold text-stone-900 truncate">{paginaAtual.titulo}</h1>
            <p className="text-xs text-stone-400 truncate hidden sm:block">{paginaAtual.subtitulo}</p>
          </div>
          <button
            onClick={() => setBuscaAberta(true)}
            className="flex items-center gap-2 flex-shrink-0 text-stone-400 hover:text-stone-700 sm:border sm:border-stone-200 sm:rounded-lg sm:px-3 sm:py-1.5 sm:hover:border-stone-300 transition-colors"
            title="Buscar em todo o sistema"
          >
            <Search size={17} />
            <span className="hidden sm:inline text-xs">Buscar…</span>
          </button>
          <span className="sm:hidden inline-block w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: window.storage ? '#22c55e' : '#ef4444' }}></span>
        </header>

        <main key={view} className="flex-1 w-full max-w-5xl mx-auto px-4 py-6 eco-espaco-rodape sm:pb-6 animate-fade-in-up">
          {/* ---------------- HOME: lista de obras ---------------- */}
        {view === 'home' && (
          <div className="space-y-6">
            {obras.length > 0 && (() => {
              const totalGastoGeral = obras.reduce((a, o) => a + totalObra(o.id), 0);
              const alertas = gerarAlertas();
              const hoje = todayISO();
              const em7 = new Date(); em7.setDate(em7.getDate() + 7);
              const em7ISO = em7.toISOString().slice(0, 10);
              const contasVencidas = contas.filter((c) => c.status !== 'pago' && c.vencimento < hoje);
              const contasProx7 = contas.filter((c) => c.status !== 'pago' && c.vencimento >= hoje && c.vencimento <= em7ISO);
              return (
                <div className="space-y-3">
                  <div className="eco-stagger grid grid-cols-2 lg:grid-cols-3 gap-3">
                    <div className="eco-card p-3">
                      <p className="text-xs text-stone-500">Gasto total</p>
                      <p className="text-lg font-semibold text-green-800">{formatMoney(totalGastoGeral)}</p>
                    </div>
                    <div className="eco-card p-3">
                      <p className="text-xs text-stone-500">Obras ativas</p>
                      <p className="text-lg font-semibold text-stone-900">{obras.length}</p>
                    </div>
                    <div className="eco-card p-3">
                      <p className="text-xs text-stone-500">Gasto no mês</p>
                      <p className="text-lg font-semibold text-stone-900">{formatMoney(gastosNoPeriodo(30))}</p>
                    </div>
                    <div className="eco-card p-3">
                      <p className="text-xs text-stone-500">Gasto na semana</p>
                      <p className="text-lg font-semibold text-stone-900">{formatMoney(gastosNoPeriodo(7))}</p>
                    </div>
                    <div className="eco-card p-3">
                      <p className="text-xs text-stone-500">Contas vencidas</p>
                      <p className={`text-lg font-semibold ${contasVencidas.length > 0 ? 'text-red-600' : 'text-stone-900'}`}>{contasVencidas.length}</p>
                    </div>
                    <div className="eco-card p-3">
                      <p className="text-xs text-stone-500">Contas em 7 dias</p>
                      <p className="text-lg font-semibold text-stone-900">{contasProx7.length}</p>
                    </div>
                  </div>
                  {/* ---- resumo do mês ---- */}
                  {(() => {
                    const r = resumoDoMes({ lancamentos, obras, contas, GRUPOS_GASTO }, hoje);
                    if (r.lancamentosNoMes === 0 && r.totalAnterior === 0) return null;
                    const subiu = r.variacaoPct != null && r.variacaoPct > 0;
                    return (
                      <div className="eco-card p-4">
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <p className="text-sm font-semibold text-stone-700">Resumo do mês</p>
                          {r.variacaoPct != null && (
                            <span className={`eco-badge border ${subiu ? 'bg-red-50 text-red-700 border-red-200' : 'bg-green-50 text-green-700 border-green-200'}`}>
                              {subiu ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
                              {Math.abs(r.variacaoPct).toFixed(0)}% vs. mês anterior
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                          <div>
                            <p className="text-xs text-stone-400">Gasto no mês</p>
                            <p className="text-base font-semibold text-stone-900">{formatMoney(r.total)}</p>
                            <p className="text-[11px] text-stone-400">{r.lancamentosNoMes} lançamentos</p>
                          </div>
                          <div>
                            <p className="text-xs text-stone-400">Obra que mais gastou</p>
                            <p className="text-sm font-semibold text-stone-900 truncate">{r.topObra?.nome || '—'}</p>
                            {r.topObra && <p className="text-[11px] text-stone-400">{formatMoney(r.topObra.valor)}</p>}
                          </div>
                          <div>
                            <p className="text-xs text-stone-400">Categoria que mais consumiu</p>
                            <p className="text-sm font-semibold text-stone-900 truncate">{r.topCategoria?.label || '—'}</p>
                            {r.topCategoria && <p className="text-[11px] text-stone-400">{formatMoney(r.topCategoria.valor)}</p>}
                          </div>
                          <div>
                            <p className="text-xs text-stone-400">Fornecedor que mais recebeu</p>
                            <p className="text-sm font-semibold text-stone-900 truncate">{r.topFornecedor?.nome || '—'}</p>
                            {r.topFornecedor && <p className="text-[11px] text-stone-400">{formatMoney(r.topFornecedor.valor)}</p>}
                          </div>
                        </div>
                        {r.variacoesMateriais.length > 0 && (
                          <div className="mt-3 pt-3 border-t border-stone-100">
                            <p className="text-xs text-stone-400 mb-1.5">Materiais que mudaram de preço em relação ao mês passado</p>
                            <div className="space-y-1">
                              {r.variacoesMateriais.map((v) => (
                                <div key={v.descricao} className="flex items-center justify-between gap-2 text-xs">
                                  <span className="text-stone-600 truncate">{v.descricao}</span>
                                  <span className={`font-medium flex-shrink-0 ${v.pct > 0 ? 'text-red-600' : 'text-green-700'}`}>
                                    {v.pct > 0 ? '+' : ''}{v.pct.toFixed(0)}% ({formatMoney(v.de)} → {formatMoney(v.para)})
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {alertas.length > 0 && (
                    <div className="space-y-1.5 eco-stagger">
                      {alertas.map((a, i) => (
                        <div key={i} className={`text-sm px-3 py-2 rounded-lg border flex items-center gap-2 ${
                          a.tipo === 'red' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-amber-50 border-amber-200 text-amber-700'
                        }`}>
                          <AlertCircle size={14} className="flex-shrink-0" /> {a.texto}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="eco-card p-4 flex flex-col sm:flex-row flex-wrap gap-3 items-end">
              <div className="w-full sm:flex-1 min-w-0">
                <label className="text-xs text-stone-500 block mb-1">Nova obra</label>
                <input
                  value={novaObraNome}
                  onChange={(e) => setNovaObraNome(e.target.value)}
                  placeholder="Ex: Residencial Vista Alegre"
                  className="eco-input"
                />
              </div>
              <div className="w-full sm:w-48">
                <label className="text-xs text-stone-500 block mb-1">Cliente (opcional)</label>
                <input
                  value={novaObraCliente}
                  onChange={(e) => setNovaObraCliente(e.target.value)}
                  placeholder="Ex: João da Silva"
                  className="eco-input"
                />
              </div>
              <div className="w-full sm:w-40">
                <label className="text-xs text-stone-500 block mb-1">Orçamento (opcional)</label>
                <input
                  value={novaObraOrcamento}
                  onChange={(e) => setNovaObraOrcamento(e.target.value)}
                  placeholder="0,00"
                  inputMode="decimal"
                  className="eco-input"
                />
              </div>
              <button type="button" onClick={criarObra} className="eco-btn-primary w-full sm:w-auto">
                <Plus size={15} /> Criar obra
              </button>
            </div>

            {/* ---- contrato fechado que ficou sem obra ----
                Enquanto o vínculo entre contrato e obra dependia de um fio
                só, dava para um contrato gerado ficar sem obra nenhuma e
                ninguém saber. Aqui ele aparece, com o botão que cria a
                obra que faltou. */}
            {(() => {
              const semObra = contratosSemObra(contratos, obras);
              if (semObra.length === 0) return null;
              return (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
                  <p className="text-sm font-medium text-amber-800 flex items-center gap-1.5 mb-2">
                    <AlertCircle size={15} className="flex-shrink-0" />
                    {semObra.length === 1
                      ? 'Um contrato fechado está sem obra cadastrada'
                      : `${semObra.length} contratos fechados estão sem obra cadastrada`}
                  </p>
                  <div className="space-y-1.5">
                    {semObra.map((c) => (
                      <div key={c.id} className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-xs text-amber-800/80 min-w-0">
                          {c.cliente?.nome || 'sem cliente'}
                          {c.numero ? ` · contrato nº ${c.numero}` : ''}
                          {c.valorTotal ? ` · ${formatMoney(c.valorTotal)}` : ''}
                        </span>
                        <button
                          onClick={() => criarObraDoContrato(c.id)}
                          className="eco-btn-primary eco-btn-xs flex-shrink-0"
                        >
                          <Plus size={12} /> Criar obra
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {obras.length > 0 && (
              <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex gap-1 bg-stone-100 rounded-md p-0.5 w-fit">
                {[
                  ['todas', 'Todas', obras.length],
                  ['aguardando', 'Aguardando início', obras.filter((o) => situacaoObra(o) === 'aguardando_inicio').length],
                  ['andamento', 'Em andamento', obras.filter((o) => !obraEstaConcluida(o) && obraFoiIniciada(o)).length],
                  ['concluidas', 'Concluídas', obras.filter((o) => obraEstaConcluida(o)).length],
                ].map(([key, label, quantas]) => (
                  <button
                    key={key}
                    onClick={() => setFiltroObras(key)}
                    className={`text-xs px-3 py-1.5 rounded transition-colors duration-150 ${filtroObras === key ? 'bg-white text-green-700 shadow-sm font-medium' : 'text-stone-500'}`}
                  >
                    {label} ({quantas})
                  </button>
                ))}
              </div>

              {/* Os quadradinhos de valor de cada obra ficam na ordem que o
                  dono quiser: quem olha primeiro a madeira põe madeira na
                  frente. A ordem é a mesma em todas as obras e fica salva
                  nas Configurações, então vale também no celular. */}
              <div className="flex items-center gap-2">
              <button
                onClick={() => { setReordenandoObras((v) => !v); setReordenandoCategorias(false); }}
                className={`text-xs px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-colors duration-150 ${
                  reordenandoObras
                    ? 'border-green-300 bg-green-50 text-green-700'
                    : 'border-stone-200 text-stone-500 hover:border-stone-300'
                }`}
              >
                <ArrowDownUp size={13} />
                {reordenandoObras ? 'Pronto' : 'Reordenar obras'}
              </button>

              <button
                onClick={() => { setReordenandoCategorias((v) => !v); setReordenandoObras(false); }}
                className={`text-xs px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-colors duration-150 ${
                  reordenandoCategorias
                    ? 'border-green-300 bg-green-50 text-green-700'
                    : 'border-stone-200 text-stone-500 hover:border-stone-300'
                }`}
              >
                <ArrowLeftRight size={13} />
                {reordenandoCategorias ? 'Pronto' : 'Reordenar valores'}
              </button>
              </div>
              </div>
            )}

            {(() => {
              // "Em andamento" agora quer dizer obra que JÁ COMEÇOU. As que
              // ainda não tiveram o início registrado (inclusive as antigas)
              // ficam em "Aguardando início" — por isso os contadores em cada
              // filtro, para nenhuma obra parecer ter sumido.
              const obrasFiltradas = obrasNaOrdem(obras, configuracao.ordemObras).filter((o) => {
                if (filtroObras === 'aguardando') return situacaoObra(o) === 'aguardando_inicio';
                if (filtroObras === 'andamento') return !obraEstaConcluida(o) && obraFoiIniciada(o);
                if (filtroObras === 'concluidas') return obraEstaConcluida(o);
                return true;
              });
              const VAZIO = {
                aguardando: 'Nenhuma obra aguardando início.',
                andamento: 'Nenhuma obra em andamento no momento.',
                concluidas: 'Nenhuma obra concluída no momento.',
              };
              if (obras.length === 0) {
                return <p className="text-center text-stone-400 py-10">Nenhuma obra cadastrada. Crie a primeira acima.</p>;
              }
              if (obrasFiltradas.length === 0) {
                return <p className="text-center text-stone-400 py-10">{VAZIO[filtroObras] || 'Nenhuma obra nesse filtro.'}</p>;
              }
              // quem está na tela agora: subir uma obra troca com a de
              // cima do FILTRO atual, não com uma que está escondida
              const idsVisiveis = obrasFiltradas.map((o) => o.id);
              return (
                <div className="eco-stagger grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {obrasFiltradas.map((o, indice) => {
                    const gasto = totalObra(o.id);
                    const pct = o.orcamento ? Math.min(100, (gasto / o.orcamento) * 100) : null;
                    // O que o CLIENTE já pagou desta obra, e o que falta.
                    // Sai das parcelas do contrato — é receita, e não se
                    // mistura com o gasto logo acima, que é custo.
                    const rec = resumoParcelasDaObra(contratos, o.id);
                    const concluida = obraEstaConcluida(o);
                    const situacao = situacaoObra(o);
                    const sit = SITUACAO_OBRA[situacao];
                    return (
                      <div key={o.id} className={`eco-card eco-card-hover p-4 ${concluida ? 'border-green-200' : ''} ${reordenandoObras ? 'border-green-300' : ''}`}>
                        {/* Barra de reordenar, FORA do botão do card: dentro
                            dele a setinha abriria a obra em vez de mover. A
                            troca é com a obra vizinha da tela, respeitando o
                            filtro ativo (ver src/obra/ordemObras.js). */}
                        {reordenandoObras && (
                          <div className="flex items-center justify-between gap-2 mb-3 pb-2 border-b border-stone-100">
                            <span className="text-xs font-medium text-stone-400">
                              {posicaoDaObra(obras, configuracao.ordemObras, o.id)}ª na lista
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => reordenarObra(o.id, -1, idsVisiveis)}
                                disabled={indice === 0}
                                aria-label={`Subir ${o.nome}`}
                                className="eco-icon-btn disabled:opacity-25"
                              >
                                <ChevronUp size={16} />
                              </button>
                              <button
                                type="button"
                                onClick={() => reordenarObra(o.id, 1, idsVisiveis)}
                                disabled={indice === obrasFiltradas.length - 1}
                                aria-label={`Descer ${o.nome}`}
                                className="eco-icon-btn disabled:opacity-25"
                              >
                                <ChevronDown size={16} />
                              </button>
                            </div>
                          </div>
                        )}
                        <button onClick={() => abrirObra(o.id)} className="w-full text-left">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <p className="font-semibold text-stone-900 truncate">{o.nome}</p>
                            <span className={`eco-badge border flex-shrink-0 ${sit.cls}`}>
                              {concluida && <CheckCircle2 size={12} />}
                              {sit.label}
                            </span>
                          </div>
                          <p className="text-xs text-stone-400 mb-3">
                            {obraFoiIniciada(o)
                              ? `início ${formatDateBR(o.inicioObraEm)} · ${textoDiasDeObra(o)}`
                              : `cadastrada em ${formatDateBR(o.criadoEm)} · obra ainda não iniciada`}
                            {concluida && o.finalizadaEm && ` · finalizada em ${formatDateBR(o.finalizadaEm.slice(0, 10))}`}
                          </p>
                          <p className="text-2xl font-semibold text-green-800 mb-1">{formatMoney(gasto)}</p>
                          {o.orcamento ? (
                            <div className="mb-3">
                              <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                                <div className={`h-full ${pct >= 100 ? 'bg-red-500' : 'bg-green-500'}`} style={{ width: `${pct}%` }}></div>
                              </div>
                              <p className="text-xs text-stone-400 mt-1">{pct.toFixed(0)}% de {formatMoney(o.orcamento)}</p>
                            </div>
                          ) : (
                            <p className="text-xs text-stone-300 mb-3">sem orçamento definido</p>
                          )}

                          {/* ---- quanto o cliente já pagou desta obra ---- */}
                          {rec.quantidade > 0 ? (
                            <div className="mb-3 pt-2 border-t border-stone-100">
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <span className="text-xs text-stone-400">
                                  Pago pelo cliente
                                  <span className="text-stone-300"> · de {formatMoney(rec.total)}</span>
                                </span>
                                <span className="text-xs text-stone-400">
                                  {rec.quitadas}/{rec.quantidade} parcelas
                                </span>
                              </div>
                              <div className="flex items-baseline justify-between gap-2">
                                <span className="text-sm font-semibold text-green-800">{formatMoney(rec.recebido)}</span>
                                {rec.aReceber > 0 ? (
                                  <span className={`text-sm font-semibold ${rec.vencidas > 0 ? 'text-red-600' : 'text-amber-700'}`}>
                                    falta {formatMoney(rec.aReceber)}
                                  </span>
                                ) : (
                                  <span className="text-sm font-medium text-green-700">tudo recebido</span>
                                )}
                              </div>
                              <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden mt-1.5">
                                <div className="h-full bg-green-500" style={{ width: `${rec.pctRecebido}%` }}></div>
                              </div>
                              <p className="text-xs text-stone-400 mt-1">
                                {rec.pctRecebido.toFixed(0)}% recebido
                                {rec.vencidas > 0 && (
                                  <span className="text-red-600">
                                    {` · ${rec.vencidas} parcela${rec.vencidas > 1 ? 's' : ''} atrasada${rec.vencidas > 1 ? 's' : ''}`}
                                  </span>
                                )}
                              </p>
                            </div>
                          ) : (
                            <p className="text-xs text-stone-300 mb-3">sem contrato com parcelas</p>
                          )}

                        </button>

                        {/* Fora do botão do card de propósito: dentro dele,
                            as setinhas de reordenar seriam botão dentro de
                            botão — o toque abriria a obra em vez de mover o
                            quadradinho. */}
                        <div className="flex flex-wrap gap-2">
                          {categoriasNaOrdem(configuracao).map(([key, cat], i, lista) => {
                            const Icon = cat.icon;
                            const c = CLS[cat.cls];
                            if (!reordenandoCategorias) {
                              return (
                                <span key={key} className={`eco-badge ${c.bg} ${c.text} border ${c.border}`}>
                                  <Icon size={12} /> {formatMoney(totalObraCategoria(o.id, key))}
                                </span>
                              );
                            }
                            return (
                              <span key={key} className={`eco-badge ${c.bg} ${c.text} border ${c.border} gap-0.5`}>
                                <button
                                  type="button"
                                  onClick={() => reordenarCategoria(key, -1)}
                                  disabled={i === 0}
                                  aria-label={`Mover ${cat.label} para a esquerda`}
                                  className="px-1.5 py-1 -my-1 disabled:opacity-25 active:scale-90 transition-transform"
                                >
                                  <ChevronLeft size={13} />
                                </button>
                                <Icon size={12} /> {formatMoney(totalObraCategoria(o.id, key))}
                                <button
                                  type="button"
                                  onClick={() => reordenarCategoria(key, 1)}
                                  disabled={i === lista.length - 1}
                                  aria-label={`Mover ${cat.label} para a direita`}
                                  className="px-1.5 py-1 -my-1 disabled:opacity-25 active:scale-90 transition-transform"
                                >
                                  <ChevronRight size={13} />
                                </button>
                              </span>
                            );
                          })}
                        </div>
                        <div className="flex items-center gap-3 mt-3 flex-wrap">
                          {!concluida && !obraFoiIniciada(o) && (
                            <button onClick={() => setModalIniciarId(o.id)} className="eco-btn-primary eco-btn-xs">
                              <PlayCircle size={12} /> Iniciar obra
                            </button>
                          )}
                          {!concluida && (
                            <button onClick={() => definirOrcamento(o.id)} className="text-xs text-stone-400 hover:text-green-700 flex items-center gap-1 transition-colors">
                              <Pencil size={12} /> {o.orcamento ? 'Editar orçamento' : 'Definir orçamento'}
                            </button>
                          )}
                          {concluida && (
                            <button onClick={() => { setObraAtivaId(o.id); setView('resumo'); }} className="text-xs text-green-700 hover:text-green-800 flex items-center gap-1 transition-colors">
                              <ClipboardCheck size={12} /> Ver resumo final
                            </button>
                          )}
                          <button onClick={() => removerObra(o.id, o.nome)} className="text-xs text-stone-400 hover:text-red-600 flex items-center gap-1 transition-colors">
                            <Trash2 size={12} /> Remover obra
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </div>
        )}

        {/* ---------------- DASHBOARD FINANCEIRO ---------------- */}
        {view === 'financeiro' && (
          <FinanceiroDashboard
            obras={obras}
            lancamentos={lancamentos}
            fornecedores={fornecedores}
            contas={contas}
            etapas={etapas}
          />
        )}

        {/* ---------------- CATÁLOGO DE PRODUTOS (global) ---------------- */}
        {view === 'catalogo' && (
          <div className="space-y-6">
            <button onClick={() => setView('home')} className="text-sm text-stone-500 hover:text-stone-800 flex items-center gap-1 transition-colors">
              <ArrowLeft size={14} /> Voltar
            </button>

            <div className="bg-white border-2 border-green-200 rounded-xl shadow-soft p-4">
              <button
                onClick={() => setImportAberto((v) => !v)}
                className="eco-btn-primary font-semibold"
              >
                <Upload size={15} /> Importar produtos do PDV
              </button>

              {importAberto && (
                <div className="mt-4 space-y-3">
                  <p className="text-xs text-stone-500">
                    Exporte a lista do seu sistema PDV como CSV ou texto (uma linha por produto: <span className="font-mono">nome, preço</span>, opcionalmente uma 3ª coluna com a unidade) e envie o arquivo, ou cole o conteúdo abaixo.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="eco-btn-secondary eco-btn-sm cursor-pointer">
                      <Upload size={14} /> Escolher arquivo
                      <input type="file" accept=".csv,.txt" onChange={handleArquivoImport} className="hidden" />
                    </label>
                    <span className="text-xs text-stone-400">ou cole abaixo</span>
                  </div>
                  <textarea
                    value={importTexto}
                    onChange={(e) => setImportTexto(e.target.value)}
                    rows={5}
                    placeholder={'Cimento CP-II 50kg, 34.90, saco\nAreia média, 65.00, m³\nVergalhão 3/8, 28.50, un'}
                    className="eco-input font-mono"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={analisarImportacao}
                      disabled={!importTexto.trim()}
                      className="eco-btn-dark eco-btn-sm"
                    >
                      Analisar
                    </button>
                    {importPreview && (
                      <button
                        onClick={() => { setImportPreview(null); setImportTexto(''); setImportAberto(false); }}
                        className="eco-btn-secondary eco-btn-sm"
                      >
                        <X size={14} /> Cancelar
                      </button>
                    )}
                  </div>

                  {importPreview && (
                    <div className="border border-stone-200 rounded-lg p-3 bg-stone-50 space-y-2">
                      <p className="text-sm text-stone-700">
                        <strong>{importPreview.novos.length}</strong> produto(s) novo(s) e{' '}
                        <strong>{importPreview.atualizados.length}</strong> com preço atualizado
                        {importPreview.invalidas > 0 && <> — {importPreview.invalidas} linha(s) ignorada(s)</>}.
                      </p>
                      <div className="max-h-40 overflow-y-auto text-xs space-y-1">
                        {importPreview.atualizados.slice(0, 20).map((it, i) => (
                          <div key={'a' + i} className="flex justify-between text-stone-600">
                            <span>{it.nome}</span>
                            <span>{formatMoney(it.precoAntigo)} → <strong>{formatMoney(it.preco)}</strong></span>
                          </div>
                        ))}
                        {importPreview.novos.slice(0, 20).map((it, i) => (
                          <div key={'n' + i} className="flex justify-between text-green-700">
                            <span>{it.nome} <span className="text-xs uppercase">novo</span></span>
                            <span>{formatMoney(it.preco)}</span>
                          </div>
                        ))}
                      </div>
                      <button
                        onClick={confirmarImportacao}
                        className="eco-btn-primary eco-btn-sm"
                      >
                        <CheckCircle2 size={14} /> Confirmar importação
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="eco-card p-4 flex flex-col sm:flex-row flex-wrap gap-3 items-end">
              <div className="w-full sm:flex-1 min-w-0">
                <label className="text-xs text-stone-500 block mb-1">Produto</label>
                <input
                  value={npNome}
                  onChange={(e) => setNpNome(upperInput(e.target.value))}
                  placeholder="Ex: Cimento CP-II 50kg"
                  list="lista-produtos-existentes"
                  className="eco-input"
                />
                <datalist id="lista-produtos-existentes">
                  {produtos.map((p) => <option key={p.id} value={p.nome} />)}
                </datalist>
              </div>
              <div className="w-full sm:w-28">
                <label className="text-xs text-stone-500 block mb-1">Unidade</label>
                <input value={npUnidade} onChange={(e) => setNpUnidade(upperInput(e.target.value))} placeholder="UN, SACO, M³..."
                  className="eco-input" />
              </div>
              <div className="w-full sm:w-32">
                <label className="text-xs text-stone-500 block mb-1">Preço (R$)</label>
                <input value={npPreco} onChange={(e) => setNpPreco(e.target.value)} placeholder="0,00" inputMode="decimal"
                  className="eco-input" />
              </div>
              <button type="button" onClick={cadastrarProduto} className="eco-btn-primary w-full sm:w-auto">
                <Plus size={15} /> {npEditandoId ? 'Salvar edição' : 'Salvar'}
              </button>
              {npEditandoId && (
                <button type="button" onClick={cancelarEdicaoProduto} className="eco-btn-secondary w-full sm:w-auto">
                  Cancelar
                </button>
              )}
            </div>

            <div className="eco-card p-3 flex flex-col sm:flex-row gap-3 sm:items-center">
              <div className="relative flex-1 min-w-0">
                <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-300" />
                <input
                  value={buscaCatalogo}
                  onChange={(e) => setBuscaCatalogo(e.target.value)}
                  placeholder="Pesquisar produto pelo nome ou unidade…"
                  className="eco-input pl-9"
                />
                {buscaCatalogo && (
                  <button
                    onClick={() => setBuscaCatalogo('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 eco-icon-btn"
                    title="Limpar busca"
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-stone-500 whitespace-nowrap">Ordenar por</label>
                <select
                  value={ordemCatalogo}
                  onChange={(e) => setOrdemCatalogo(e.target.value)}
                  className="eco-input sm:w-56"
                >
                  {ORDENS_CATALOGO.map((o) => (
                    <option key={o.key} value={o.key}>{o.label}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Mesmo item escrito de dois jeitos. O sistema não junta
                sozinho: mostra o par e deixa o dono decidir, porque
                juntar errado estraga preço e histórico. */}
            {duplicadosDoCatalogo.length > 0 && (
              <div className="eco-card p-3 border-amber-200 bg-amber-50">
                <p className="text-sm text-amber-800 font-medium mb-1.5">
                  {duplicadosDoCatalogo.length === 1
                    ? '1 par de produtos pode ser o mesmo item'
                    : `${duplicadosDoCatalogo.length} pares de produtos podem ser o mesmo item`}
                </p>
                <ul className="space-y-1">
                  {duplicadosDoCatalogo.slice(0, 5).map((d, i) => (
                    <li key={i} className="text-xs text-amber-700 leading-snug">
                      <button onClick={() => setProdutoDetalhe(d.a.nome)} className="underline">{d.a.nome}</button>
                      {' e '}
                      <button onClick={() => setProdutoDetalhe(d.b.nome)} className="underline">{d.b.nome}</button>
                      <span className="text-amber-600"> — {d.motivo}</span>
                    </li>
                  ))}
                </ul>
                <p className="text-[11px] text-amber-600 mt-1.5">
                  Nada foi juntado. Para unificar, renomeie um dos dois para ficar igual ao outro.
                </p>
              </div>
            )}

            <div className="eco-card overflow-hidden">
              <div className="overflow-x-auto">
              <table className="w-full text-sm min-w-[560px]">
                <thead className="bg-stone-50 text-stone-500 text-xs uppercase tracking-wide font-semibold">
                  <tr>
                    <th className="text-left px-3 py-2">Produto</th>
                    <th className="text-left px-3 py-2">Unidade</th>
                    <th className="text-right px-3 py-2">Preço atual</th>
                    <th className="text-left px-3 py-2">Atualizado em</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {produtos.length === 0 && (
                    <tr><td colSpan={5} className="px-3 py-6 text-center text-stone-400">Nenhum produto cadastrado ainda.</td></tr>
                  )}
                  {produtos.length > 0 && produtosDoCatalogo.length === 0 && (
                    <tr><td colSpan={5} className="px-3 py-6 text-center text-stone-400">Nenhum produto encontrado para "{buscaCatalogo.trim()}".</td></tr>
                  )}
                  {produtosDoCatalogo.map((p) => {
                    const anterior = p.historico && p.historico.length > 0 ? p.historico[p.historico.length - 1] : null;
                    const variacao = anterior && anterior.preco > 0 ? ((p.preco - anterior.preco) / anterior.preco) * 100 : null;
                    return (
                      <tr key={p.id} className="border-t border-stone-100 eco-table-row">
                        <td className="px-3 py-2">
                          <button
                            onClick={() => setProdutoDetalhe(p.nome)}
                            className="text-left hover:text-green-700 hover:underline flex items-center gap-1"
                            title="Ver histórico de preço e em que obras foi usado"
                          >
                            {ehFavorito(favoritos, p.nome) && <Star size={12} className="text-amber-500 flex-shrink-0" fill="currentColor" />}
                            {p.nome}
                          </button>
                        </td>
                        <td className="px-3 py-2 text-stone-500">{p.unidade}</td>
                        <td className="px-3 py-2 text-right">
                          <div className="font-medium">{formatMoney(p.preco)}</div>
                          {variacao !== null && Math.abs(variacao) >= 0.5 && (
                            <div className={`text-xs flex items-center justify-end gap-0.5 ${variacao > 0 ? 'text-red-500' : 'text-green-600'}`}>
                              {variacao > 0 ? <ArrowUpRight size={11} /> : <ArrowDownRight size={11} />}
                              {Math.abs(variacao).toFixed(0)}%
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-2 text-stone-500">{formatDateBR(p.atualizadoEm)}</td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <button onClick={() => editarProduto(p)} className="eco-icon-btn mr-1" title="Editar produto">
                            <Pencil size={15} />
                          </button>
                          <button onClick={() => removerProduto(p.id, p.nome)} className="eco-icon-btn-danger" title="Remover produto">
                            <Trash2 size={15} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              </div>
              {produtos.length > 0 && (
                <p className="px-3 py-2 border-t border-stone-100 text-xs text-stone-400">
                  {buscaCatalogo.trim()
                    ? `${produtosDoCatalogo.length} de ${produtos.length} produto(s) encontrado(s)`
                    : `${produtos.length} produto(s) no catálogo`}
                </p>
              )}
            </div>
          </div>
        )}

        {produtoDetalhe && createPortal(
          <DetalheProduto
            nome={produtoDetalhe}
            lancamentos={lancamentos}
            obras={obras}
            favoritos={favoritos}
            onFavoritar={(nome) => salvarFavoritos(alternarFavorito(favoritos, nome))}
            onFechar={() => setProdutoDetalhe(null)}
          />,
          document.body
        )}

        {view === 'assistente' && (
          <Assistente lancamentos={lancamentos} obras={obras} contas={contas} hojeISO={todayISO()} />
        )}

        {/* ---------------- FORNECEDORES ---------------- */}
        {view === 'fornecedores' && (() => {
          const nomeExistente = fornecedores.find((f) => f.nome.toLowerCase() === fnNome.trim().toLowerCase());
          return (
            <div className="space-y-6">
              <div className="eco-card p-4 flex flex-col sm:flex-row flex-wrap gap-3 items-end">
                <div className="w-full sm:flex-1 min-w-0">
                  <label className="text-xs text-stone-500 block mb-1">Fornecedor</label>
                  <input value={fnNome} onChange={(e) => setFnNome(e.target.value)} placeholder="Ex: Depósito São José"
                    list="lista-fornecedores-cadastro"
                    className="eco-input" />
                  <datalist id="lista-fornecedores-cadastro">
                    {fornecedores.map((f) => <option key={f.id} value={f.nome} />)}
                  </datalist>
                </div>
                <div className="w-full sm:w-40">
                  <label className="text-xs text-stone-500 block mb-1">Telefone</label>
                  <input value={fnTelefone} onChange={(e) => setFnTelefone(e.target.value)} placeholder="(00) 00000-0000"
                    className="eco-input" />
                </div>
                <div className="w-full sm:w-40">
                  <label className="text-xs text-stone-500 block mb-1">Categoria</label>
                  <input value={fnCategoria} onChange={(e) => setFnCategoria(e.target.value)} placeholder="Ex: Materiais"
                    className="eco-input" />
                </div>
                <div className="w-full sm:w-44">
                  <label className="text-xs text-stone-500 block mb-1">CNPJ</label>
                  <input value={fnCnpj} onChange={(e) => setFnCnpj(e.target.value)} placeholder="00.000.000/0001-00"
                    className="eco-input" />
                </div>
                <div className="w-full sm:w-36">
                  <label className="text-xs text-stone-500 block mb-1">Cidade</label>
                  <input value={fnCidade} onChange={(e) => setFnCidade(e.target.value)} placeholder="Cidade"
                    className="eco-input" />
                </div>
                <div className="w-full sm:flex-1 sm:min-w-[180px]">
                  <label className="text-xs text-stone-500 block mb-1">E-mail</label>
                  <input value={fnEmail} onChange={(e) => setFnEmail(e.target.value)} placeholder="contato@fornecedor.com"
                    className="eco-input" />
                </div>
                <button type="button" onClick={cadastrarFornecedor} className="eco-btn-primary w-full sm:w-auto">
                  <Plus size={15} /> {nomeExistente ? 'Atualizar' : 'Salvar'}
                </button>
              </div>

              {fornecedores.length === 0 ? (
                <p className="text-center text-stone-400 py-10">Nenhum fornecedor cadastrado ainda. Eles também entram aqui sozinhos quando você digita o nome num lançamento.</p>
              ) : (
                <div className="eco-stagger grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {fornecedores.slice().sort((a, b) => a.nome.localeCompare(b.nome)).map((f) => {
                    const stats = estatisticasFornecedor(f.nome);
                    return (
                      <div key={f.id} className="eco-card p-4 transition-colors duration-150 hover:border-stone-300">
                        <div className="flex items-start justify-between">
                          <div className="min-w-0">
                            <p className="font-semibold text-stone-900">{f.nome}</p>
                            {(f.telefone || f.categoria || f.cidade) && (
                              <p className="text-xs text-stone-400 flex items-center gap-2 mt-0.5 flex-wrap">
                                {f.telefone && <span className="flex items-center gap-1"><Phone size={11} /> {f.telefone}</span>}
                                {f.cidade && <span>{f.cidade}</span>}
                                {f.categoria && <span>{f.categoria}</span>}
                              </p>
                            )}
                            {(f.cnpj || f.email) && (
                              <p className="text-xs text-stone-400 mt-0.5 truncate">
                                {[f.cnpj, f.email].filter(Boolean).join(' · ')}
                              </p>
                            )}
                          </div>
                          <div className="flex flex-shrink-0">
                            <button
                              onClick={() => {
                                setFnNome(f.nome); setFnTelefone(f.telefone || ''); setFnCategoria(f.categoria || '');
                                setFnCnpj(f.cnpj || ''); setFnEmail(f.email || ''); setFnCidade(f.cidade || '');
                                window.scrollTo({ top: 0, behavior: 'smooth' });
                              }}
                              className="eco-icon-btn"
                              title="Editar fornecedor"
                            >
                              <Pencil size={14} />
                            </button>
                            <button onClick={() => removerFornecedor(f.id, f.nome)} className="eco-icon-btn-danger" title="Remover fornecedor">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 mt-3 text-sm">
                          <div>
                            <p className="text-xs text-stone-400">Total comprado</p>
                            <p className="font-medium text-stone-800">{formatMoney(stats.total)}</p>
                          </div>
                          <div>
                            <p className="text-xs text-stone-400">Nº de compras</p>
                            <p className="font-medium text-stone-800">{stats.numero}</p>
                          </div>
                          <div>
                            <p className="text-xs text-stone-400">Última compra</p>
                            <p className="font-medium text-stone-800">{stats.ultima ? formatDateBR(stats.ultima) : '—'}</p>
                          </div>
                          <div>
                            <p className="text-xs text-stone-400">Obras</p>
                            <p className="font-medium text-stone-800">{stats.obrasRelacionadas.length > 0 ? stats.obrasRelacionadas.join(', ') : '—'}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* ---------------- CONTAS A PAGAR ---------------- */}
        {view === 'contas' && (() => {
          const grupos = {
            vencida: { label: 'Vencidas', cls: 'text-red-700 bg-red-50 border-red-200' },
            hoje: { label: 'Vencem hoje', cls: 'text-amber-700 bg-amber-50 border-amber-200' },
            proximos7: { label: 'Próximos 7 dias', cls: 'text-stone-700 bg-stone-50 border-stone-200' },
            proximos30: { label: 'Próximos 30 dias', cls: 'text-stone-700 bg-stone-50 border-stone-200' },
            futuro: { label: 'Mais adiante', cls: 'text-stone-700 bg-stone-50 border-stone-200' },
            pago: { label: 'Pagas', cls: 'text-green-700 bg-green-50 border-green-200' },
          };
          const contasPorGrupo = {};
          Object.keys(grupos).forEach((g) => { contasPorGrupo[g] = []; });
          contas.forEach((c) => { contasPorGrupo[classificarConta(c)].push(c); });

          const abas = [['dia', 'Por dia', CalendarDays], ['registrar', 'Registrar', Plus], ['xml', 'Importar XML', FileUp], ['fixas', 'Fixas do mês', Repeat], ['relatorio', 'Relatório', BarChart3]];

          return (
            <div className="space-y-6">
              {/* As abas QUEBRAM em mais de uma linha no celular. Em fila
                  única, as cinco somavam 605px num espaço de 358: a página
                  inteira esticava para caber e o navegador respondia
                  afastando a tela — era a tela "se ajeitando" sozinha ao
                  abrir Contas. Quebrando, cada aba continua inteira e
                  visível, sem rolagem lateral escondendo as últimas. */}
              <div className="flex flex-wrap gap-1.5">
                {abas.map(([key, label, Icon]) => (
                  <button
                    key={key}
                    onClick={() => setAbaContas(key)}
                    className={`flex items-center gap-1.5 text-sm font-medium px-3 py-2 rounded-lg border whitespace-nowrap transition-colors ${
                      abaContas === key ? 'bg-green-700 text-white border-green-700' : 'bg-white text-stone-600 border-stone-200 hover:border-stone-300'
                    }`}
                  >
                    <Icon size={15} /> {label}
                  </button>
                ))}
              </div>

              {abaContas === 'dia' && (
                <BoletosPorDia contas={contas} onMarcarPaga={marcarContaPaga} />
              )}

              {abaContas === 'fixas' && (
                <ContasFixas
                  fixas={contasFixas}
                  contas={contas}
                  fornecedores={fornecedores}
                  onSalvarFixa={salvarContaFixa}
                  onRemoverFixa={removerContaFixa}
                  onAlternarPausa={alternarPausaContaFixa}
                  onLancar={lancarContaFixa}
                  onLancarTodas={lancarTodasContasFixas}
                  onMarcarPaga={marcarContaPaga}
                />
              )}

              {abaContas === 'xml' && (
                <ImportarNotasXml
                  contas={contas}
                  nomesDistribuidoras={nomesDistribuidoras}
                  cnpjEmpresa={configuracao?.contratada?.cnpj}
                  onImportar={importarBoletosDeNotas}
                />
              )}

              {abaContas === 'relatorio' && (
                <RelatorioContas contas={contas} onExportarCSV={exportarContasCSV} />
              )}

              {abaContas === 'registrar' && (() => {
                const preenchidos = boletosPreenchidos(ctBoletos);
                const totalDaNota = preenchidos.reduce((a, b) => a + parsePrecoBR(b.valor), 0);
                const quantos = preenchidos.length;
                return (<>
              {/* O formulário é o da nota fiscal inteira: distribuidora em
                  cima, uma linha por boleto embaixo. */}
              <div className="eco-card p-4 space-y-4">
                <div>
                  <label className="text-xs text-stone-500 block mb-1">Distribuidora</label>
                  <SeletorComBusca
                    value={ctFornecedor}
                    onChange={setCtFornecedor}
                    nomes={nomesDistribuidoras}
                    titulo="Distribuidora"
                    placeholder="Digite ou escolha a distribuidora"
                    buscaPlaceholder="Procurar distribuidora…"
                    textoNovo="Cadastrar nova"
                    textoListaVazia="Nenhuma distribuidora cadastrada ainda — digite o nome."
                    contagem={{ singular: 'distribuidora cadastrada', plural: 'distribuidoras cadastradas' }}
                  />
                  <p className="text-xs text-stone-400 mt-1">
                    Digite parte do nome para procurar. Escolhida uma vez só — vale para todos os boletos da nota.
                  </p>
                </div>

                <div className="space-y-2 max-w-xl">
                  <div className="flex items-center gap-2">
                    <span className="w-4 flex-shrink-0" />
                    <span className="flex-1 min-w-0 text-xs text-stone-500">Valor do boleto (R$)</span>
                    <span className="w-36 sm:w-44 flex-shrink-0 text-xs text-stone-500">Vencimento</span>
                    <span className="w-8 flex-shrink-0" />
                  </div>

                  {ctBoletos.map((b, i) => (
                    <div key={b.id} className="flex items-center gap-2">
                      <span className="w-4 flex-shrink-0 text-xs text-stone-400 text-right tabular-nums">{i + 1}</span>
                      <input
                        value={b.valor}
                        onChange={(e) => alterarBoleto(b.id, { valor: e.target.value })}
                        placeholder="0,00"
                        inputMode="decimal"
                        aria-label={`Valor do boleto ${i + 1}`}
                        className="eco-input flex-1 min-w-0"
                      />
                      <input
                        type="date"
                        value={b.vencimento}
                        onChange={(e) => alterarBoleto(b.id, { vencimento: e.target.value })}
                        aria-label={`Vencimento do boleto ${i + 1}`}
                        className="eco-input w-36 sm:w-44 flex-shrink-0"
                      />
                      <button
                        type="button"
                        onClick={() => tirarBoleto(b.id)}
                        disabled={ctBoletos.length === 1}
                        aria-label={`Tirar o boleto ${i + 1}`}
                        className="eco-icon-btn eco-icon-btn-danger flex-shrink-0 disabled:opacity-0 disabled:pointer-events-none"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}

                  <button type="button" onClick={adicionarBoleto} className="eco-btn-secondary eco-btn-sm">
                    <Plus size={14} /> Mais um boleto
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-t border-stone-100 pt-3">
                  <p className="text-sm text-stone-500">
                    {quantos === 0 ? (
                      'Preencha o valor de cada boleto da nota.'
                    ) : (
                      <>
                        {quantos} {quantos === 1 ? 'boleto' : 'boletos'} ·{' '}
                        <span className="font-medium text-stone-800">{formatMoney(totalDaNota)}</span>
                      </>
                    )}
                  </p>
                  <button type="button" onClick={aoCriarConta} className="eco-btn-primary w-full sm:w-auto">
                    <Plus size={15} /> {quantos > 1 ? `Registrar ${quantos} boletos` : 'Registrar'}
                  </button>
                </div>
              </div>

              {contas.length === 0 ? (
                <p className="text-center text-stone-400 py-10">Nenhuma conta cadastrada ainda.</p>
              ) : (
                Object.entries(grupos).map(([key, g]) => {
                  const lista = contasPorGrupo[key];
                  if (lista.length === 0) return null;
                  const totalGrupo = lista.reduce((a, c) => a + c.valor, 0);
                  return (
                    <div key={key}>
                      <div className={`text-sm font-medium px-3 py-1.5 rounded-t border ${g.cls} flex justify-between`}>
                        <span>{g.label} ({lista.length})</span>
                        <span>{formatMoney(totalGrupo)}</span>
                      </div>
                      <div className="bg-white border border-t-0 border-stone-200 rounded-b-lg overflow-hidden">
                        {lista.map((c) => (
                          <div key={c.id} className="px-3 py-2 border-t border-stone-100 first:border-t-0 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className={`text-sm truncate ${c.status === 'pago' ? 'line-through text-stone-400' : 'text-stone-800'}`}>{nomeDaConta(c)}</p>
                              <p className="text-xs text-stone-400">vence {formatDateBR(c.vencimento)}</p>
                            </div>
                            <div className="flex items-center gap-3 flex-shrink-0">
                              <span className="text-sm font-medium">{formatMoney(c.valor)}</span>
                              <button onClick={() => marcarContaPaga(c.id)} className={`text-xs px-2 py-1 rounded-lg border transition-colors duration-150 active:scale-[0.97] ${c.status === 'pago' ? 'border-stone-300 text-stone-500' : 'border-green-300 text-green-700 hover:bg-green-50'}`}>
                                {c.status === 'pago' ? 'Reabrir' : 'Paga'}
                              </button>
                              <button onClick={() => removerConta(c)} className="eco-icon-btn-danger">
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
              </>);
              })()}
            </div>
          );
        })()}

        {/* ---------------- CREDIÁRIO DOS MONTADORES ---------------- */}
        {view === 'crediario' && (
          <Crediario
            montadores={montadores}
            movimentos={crediario}
            obras={obras}
            catalogoProdutos={catalogoCrediario}
            onSalvarMontadores={salvarMontadores}
            onSalvarMovimentos={salvarCrediario}
            onAviso={setAviso}
            onErro={setErro}
            onConfirmar={confirmar}
          />
        )}

        {/* ---------------- MATERIAIS ---------------- */}
        {view === 'materiais' && (
          <Materiais
            lancamentos={lancamentos}
            obras={obras}
            materialInicial={materialFoco}
            onLimparMaterialInicial={() => setMaterialFoco(null)}
          />
        )}

        {/* ---------------- CONTRATOS ---------------- */}
        {view === 'contratos' && (
          <Contratos
            contratos={contratos}
            config={configuracao}
            obras={obras}
            clientes={clientes}
            onSalvarContrato={salvarContrato}
            onRemoverContrato={removerContrato}
            onAtualizarParcela={atualizarParcelaContrato}
            onAviso={setAviso}
            onErro={setErro}
            onConfirmar={confirmar}
          />
        )}

        {/* ---------------- CONFIGURAÇÕES ---------------- */}
        {view === 'configuracoes' && (
          <Configuracoes
            config={configuracao}
            madeirasPendentes={madeirasPendentes}
            caixariaNaDistribuidora={caixariaNaDistribuidora}
            onTirarDistribuidoraDaCaixaria={tirarDistribuidoraDaCaixaria}
            onSalvarConfig={salvarConfiguracao}
            onVincularMadeiras={vincularMadeirasAntigas}
            onAviso={setAviso}
            onErro={setErro}
            onConfirmar={confirmar}
          />
        )}

        {/* ---------------- MADEIRAS (tabela de preços e orçamento ao cliente) ---------------- */}
        {view === 'venda' && (
          <OrcamentoVenda onAviso={setAviso} onErro={setErro} />
        )}

        {/* ---------------- RELATÓRIOS ---------------- */}
        {view === 'relatorios' && (() => {
          const porCategoria = gastosPorCategoriaGeral();
          const porFornecedor = gastosPorFornecedorGeral();
          const totalGeral = lancamentos.reduce((a, l) => a + l.total, 0);
          return (
            <div className="space-y-6">
              {/* O fechamento do mês vem primeiro: é o que o dono abre
                  Relatórios para ver. Exportar é o que ele faz depois. */}
              <RelatorioMensal
                lancamentos={lancamentos}
                obras={obras}
                contas={contas}
                hojeISO={todayISO()}
              />

              <div className="eco-card p-4">
                <p className="text-sm font-semibold text-stone-700 mb-3">Exportar dados</p>
                <div className="flex flex-wrap gap-2">
                  <button onClick={exportarTudoCSV} className="eco-btn-secondary eco-btn-sm">
                    <Download size={14} /> Extrato completo (CSV)
                  </button>
                  <button onClick={exportarContasCSV} className="eco-btn-secondary eco-btn-sm">
                    <Download size={14} /> Contas a pagar (CSV)
                  </button>
                  <button onClick={exportarMateriaisCSV} className="eco-btn-secondary eco-btn-sm">
                    <Download size={14} /> Materiais e preços (CSV)
                  </button>
                  <button onClick={exportarContratosCSV} className="eco-btn-secondary eco-btn-sm">
                    <Download size={14} /> Contratos (CSV)
                  </button>
                  <button onClick={exportarParcelasCSV} className="eco-btn-secondary eco-btn-sm">
                    <Download size={14} /> Parcelas a receber (CSV)
                  </button>
                </div>
                {obras.length > 0 && (
                  <>
                    <p className="text-xs text-stone-500 mt-4 mb-2">Exportar uma obra específica:</p>
                    <div className="flex flex-wrap gap-2">
                      {obras.map((o) => (
                        <button key={o.id} onClick={() => exportarObraCSV(o)} className="eco-btn-secondary eco-btn-xs">
                          <Download size={12} /> {o.nome}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <p className="text-xs text-stone-400 mt-3">Os arquivos CSV abrem direto no Excel, Google Sheets ou similar.</p>
              </div>

              {(() => {
                const dias = ultimoBackup ? Math.floor((Date.now() - new Date(ultimoBackup).getTime()) / 86400000) : null;
                const atrasado = dias === null || dias >= 7;
                return (
                  <div className={`eco-card p-4 ${atrasado ? 'border-amber-300 bg-amber-50/40' : 'border-green-200'}`}>
                    <div className="flex items-start gap-2.5 mb-3">
                      <ShieldCheck size={20} className={`flex-shrink-0 mt-0.5 ${atrasado ? 'text-amber-500' : 'text-green-600'}`} />
                      <div>
                        <p className="text-sm font-semibold text-stone-700">Backup completo do sistema</p>
                        <p className="text-xs text-stone-500 mt-0.5">
                          Baixa um arquivo com TODOS os dados (obras, lançamentos, catálogo, fornecedores e contas). Guarde esse arquivo fora do site — no e-mail, Google Drive, pendrive — como uma cópia de segurança independente do site.
                        </p>
                        <p className={`text-xs mt-1.5 font-medium ${atrasado ? 'text-amber-700' : 'text-green-700'}`}>
                          {ultimoBackup
                            ? `Último backup: ${formatDateBR(ultimoBackup.slice(0, 10))} (${dias === 0 ? 'hoje' : dias === 1 ? 'há 1 dia' : `há ${dias} dias`})${atrasado ? ' — considere fazer um novo' : ''}`
                            : 'Nenhum backup feito ainda neste navegador — recomendado fazer o primeiro agora.'}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button onClick={exportarBackupCompleto} className="eco-btn-primary eco-btn-sm">
                        <Download size={14} /> Baixar backup completo
                      </button>
                      <button onClick={abrirSeletorRestauracao} className="eco-btn-secondary eco-btn-sm">
                        <Upload size={14} /> Restaurar backup
                      </button>
                      <input
                        ref={backupInputRef}
                        type="file"
                        accept="application/json,.json"
                        onChange={handleArquivoRestauracao}
                        className="hidden"
                      />
                    </div>
                    <p className="text-xs text-stone-400 mt-3">
                      "Restaurar backup" substitui todos os dados atuais pelos do arquivo escolhido — use só se precisar recuperar dados perdidos.
                    </p>
                  </div>
                );
              })()}

              <div className="eco-stagger grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="eco-card p-4">
                  <p className="text-sm font-semibold text-stone-700">Gastos por categoria</p>
                  <p className="text-xs text-stone-400 mb-3">
                    <Trees size={11} className="inline -mt-0.5" /> Madeiras conta separado — não está somada dentro de Produtos da Loja nem de Materiais Brutos.
                  </p>
                  {porCategoria.length === 0 ? (
                    <p className="text-xs text-stone-400">Sem lançamentos ainda.</p>
                  ) : (
                    <div className="space-y-2">
                      {porCategoria.map((c) => (
                        <div key={c.label}>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-stone-600">{c.label}</span>
                            <span className="font-medium text-stone-800">{formatMoney(c.total)}</span>
                          </div>
                          <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                            <div className="h-full bg-green-600" style={{ width: `${totalGeral > 0 ? (c.total / totalGeral) * 100 : 0}%` }}></div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="eco-card p-4">
                  <p className="text-sm font-semibold text-stone-700 mb-3">Gastos por fornecedor</p>
                  {porFornecedor.length === 0 ? (
                    <p className="text-xs text-stone-400">Nenhum lançamento com fornecedor informado ainda.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {porFornecedor.slice(0, 8).map((f) => (
                        <div key={f.nome} className="flex justify-between text-sm">
                          <span className="text-stone-600">{f.nome}</span>
                          <span className="font-medium text-stone-800">{formatMoney(f.total)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* ---------------- DETALHE DA OBRA ---------------- */}
        {view === 'obra' && obraAtiva && (
          <div className="space-y-6">
            <button onClick={() => { setView('home'); setObraAtivaId(null); }} className="text-sm text-stone-500 hover:text-stone-800 flex items-center gap-1 transition-colors">
              <ArrowLeft size={14} /> Todas as obras
            </button>

            <div className="flex items-center justify-between flex-wrap gap-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-xl font-semibold text-stone-900">{obraAtiva.nome}</h2>
                  <span className={`eco-badge border ${SITUACAO_OBRA[situacaoObra(obraAtiva)].cls}`}>
                    {obraConcluida && <CheckCircle2 size={12} />}
                    {SITUACAO_OBRA[situacaoObra(obraAtiva)].label}
                  </span>
                </div>
                <p className="text-xs text-stone-400">
                  {obraFoiIniciada(obraAtiva)
                    ? `início da obra em ${formatDateBR(obraAtiva.inicioObraEm)} · ${textoDiasDeObra(obraAtiva)}`
                    : `cadastrada em ${formatDateBR(obraAtiva.criadoEm)} · obra ainda não iniciada`}
                  {obraConcluida && obraAtiva.finalizadaEm && ` · Finalizada em: ${formatDateBR(obraAtiva.finalizadaEm.slice(0, 10))}`}
                </p>
              </div>
              {/* No celular estes botões não podem quebrar o nome no meio
                  ("PDF / da / obra" ocupava três linhas): cada um fica
                  inteiro e a LINHA é que quebra. */}
              <div className="flex items-center flex-wrap gap-2 sm:gap-3">
                <button
                  onClick={() => salvarPdfDaObra(obraAtiva)}
                  disabled={gerandoPdfObra}
                  className="eco-btn-secondary eco-btn-sm whitespace-nowrap"
                  title="Salva um PDF com a obra como ela está hoje"
                >
                  <FileText size={14} />
                  {gerandoPdfObra ? 'Gerando…' : <>PDF<span className="hidden sm:inline">&nbsp;da obra</span></>}
                </button>
                <button onClick={() => exportarObraCSV(obraAtiva)} className="eco-btn-secondary eco-btn-sm whitespace-nowrap">
                  <Download size={14} /> CSV
                </button>
                <button onClick={() => copiarResumoObra(obraAtiva)} className="eco-btn-secondary eco-btn-sm whitespace-nowrap">
                  <Copy size={14} /> Copiar<span className="hidden sm:inline">&nbsp;resumo</span>
                </button>
                <div className="text-right">
                  <p className="text-xs text-stone-500">Total da obra</p>
                  <p className="text-xl font-semibold text-green-800">{formatMoney(totalObra(obraAtiva.id))}</p>
                </div>
              </div>
            </div>

            {/* ---- início da obra: a data em que o pessoal realmente entrou na
                 obra, que é o que faz os dias começarem a contar ---- */}
            {!obraConcluida && (
              obraFoiIniciada(obraAtiva) ? (
                <div className="eco-card p-4 border-blue-200 bg-blue-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <CalendarDays size={20} className="text-blue-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-blue-900">
                        {situacaoObra(obraAtiva) === 'programada'
                          ? `Início programado para ${formatDateBR(obraAtiva.inicioObraEm)}`
                          : `${diasDeObra(obraAtiva)} ${diasDeObra(obraAtiva) === 1 ? 'dia' : 'dias'} de obra`}
                      </p>
                      <p className="text-xs text-blue-800/80">
                        Contando desde {formatDateBR(obraAtiva.inicioObraEm)}.
                        {obraAtiva.observacoesInicio ? ` ${obraAtiva.observacoesInicio}` : ''}
                      </p>
                    </div>
                  </div>
                  <button onClick={() => setModalIniciarId(obraAtiva.id)} className="eco-btn-secondary eco-btn-sm flex-shrink-0">
                    <Pencil size={14} /> Corrigir data de início
                  </button>
                </div>
              ) : (
                <div className="eco-card p-4 border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <PlayCircle size={20} className="text-stone-400 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-stone-700">Obra ainda não iniciada</p>
                      <p className="text-xs text-stone-400">
                        O contrato é assinado num dia e a obra começa em outro. Registre o dia em que a
                        obra começou de verdade — é dele que sai a contagem de dias.
                      </p>
                    </div>
                  </div>
                  <button onClick={() => setModalIniciarId(obraAtiva.id)} className="eco-btn-primary eco-btn-sm flex-shrink-0">
                    <PlayCircle size={14} /> Iniciar obra
                  </button>
                </div>
              )
            )}

            {/* ---- ação de encerramento da obra: separada das ações do dia a dia ---- */}
            {obraConcluida ? (
              <div className="eco-card p-4 border-green-200 bg-green-50/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck size={20} className="text-green-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-green-800">Obra concluída</p>
                    <p className="text-xs text-green-700/80">Os lançamentos e o orçamento ficam protegidos contra alteração acidental. Reabra a obra se precisar corrigir algo.</p>
                  </div>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <button onClick={() => pedirReaberturaObra(obraAtiva.id)} className="eco-btn-secondary eco-btn-sm">
                    <RotateCcw size={14} /> Reabrir obra
                  </button>
                  <button onClick={() => setView('resumo')} className="eco-btn-primary eco-btn-sm">
                    <ClipboardCheck size={14} /> Ver resumo final
                  </button>
                </div>
              </div>
            ) : (
              <div className="eco-card p-4 border-green-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck size={20} className="text-stone-400 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-stone-700">Encerramento da obra</p>
                    <p className="text-xs text-stone-400">Quando a obra terminar, finalize para consolidar o resumo financeiro e travar os lançamentos.</p>
                  </div>
                </div>
                <button onClick={() => setModalFinalizarId(obraAtiva.id)} className="eco-btn-dark eco-btn-sm flex-shrink-0">
                  <CheckCircle2 size={14} /> Finalizar obra
                </button>
              </div>
            )}

            {obraAtiva.orcamento ? (
              <div className="eco-card p-3">
                <div className="w-full h-2 bg-stone-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${totalObra(obraAtiva.id) >= obraAtiva.orcamento ? 'bg-red-500' : 'bg-green-500'}`}
                    style={{ width: `${Math.min(100, (totalObra(obraAtiva.id) / obraAtiva.orcamento) * 100)}%` }}
                  ></div>
                </div>
                <p className="text-xs text-stone-500 mt-1.5">
                  {formatMoney(totalObra(obraAtiva.id))} de {formatMoney(obraAtiva.orcamento)} orçados
                  {' — '}
                  {totalObra(obraAtiva.id) > obraAtiva.orcamento
                    ? `estourou em ${formatMoney(totalObra(obraAtiva.id) - obraAtiva.orcamento)}`
                    : `restam ${formatMoney(obraAtiva.orcamento - totalObra(obraAtiva.id))}`}
                  {!obraConcluida && (
                    <>
                      {' · '}
                      <button onClick={() => definirOrcamento(obraAtiva.id)} className="underline hover:text-green-700">editar</button>
                    </>
                  )}
                </p>
              </div>
            ) : !obraConcluida ? (
              <button onClick={() => definirOrcamento(obraAtiva.id)} className="text-xs text-stone-400 hover:text-green-700 flex items-center gap-1 transition-colors">
                <Pencil size={12} /> Definir orçamento para esta obra
              </button>
            ) : null}

            {/* ---- contrato e parcelas a receber desta obra ---- */}
            {(() => {
              const contratosDaObra = contratos.filter((c) => c.obraId === obraAtiva.id && c.status !== 'cancelado');
              const resumoRec = resumoParcelasDaObra(contratos, obraAtiva.id);
              if (contratosDaObra.length === 0) {
                return (
                  <div className="eco-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <FileSignature size={20} className="text-stone-400 flex-shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-semibold text-stone-700">Contrato</p>
                        <p className="text-xs text-stone-400">
                          Esta obra ainda não tem contrato. Ao gerar, os dados da obra já vão preenchidos.
                        </p>
                      </div>
                    </div>
                    <button onClick={() => setView('contratos')} className="eco-btn-secondary eco-btn-sm flex-shrink-0">
                      <FileSignature size={14} /> Gerar contrato
                    </button>
                  </div>
                );
              }
              return (
                <div className="eco-card p-4">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <p className="text-sm font-semibold text-stone-700 flex items-center gap-1.5">
                      <Wallet size={15} /> Contrato e recebimentos
                    </p>
                    <button onClick={() => setView('contratos')} className="text-xs text-stone-500 underline hover:text-green-700 flex-shrink-0">
                      abrir contratos
                    </button>
                  </div>
                  {contratosDaObra.map((c) => (
                    <p key={c.id} className="text-xs text-stone-500 mb-1.5">
                      {c.numero ? `Contrato nº ${c.numero}` : 'Contrato (rascunho)'} · {formatMoney(c.valorTotal)}
                      {' · '}<span className="uppercase">{c.status}</span>
                    </p>
                  ))}
                  {resumoRec.quantidade > 0 && (
                    <div className="grid grid-cols-3 gap-2 mt-2">
                      <div className="bg-stone-50 rounded-lg p-2">
                        <p className="text-[11px] text-stone-400">Contratado</p>
                        <p className="text-sm font-semibold text-stone-800">{formatMoney(resumoRec.total)}</p>
                      </div>
                      <div className="bg-green-50 rounded-lg p-2">
                        <p className="text-[11px] text-green-700/70">Recebido</p>
                        <p className="text-sm font-semibold text-green-800">{formatMoney(resumoRec.recebido)}</p>
                      </div>
                      <div className={`rounded-lg p-2 ${resumoRec.vencidas > 0 ? 'bg-red-50' : 'bg-amber-50'}`}>
                        <p className={`text-[11px] ${resumoRec.vencidas > 0 ? 'text-red-700/70' : 'text-amber-700/70'}`}>
                          Falta receber{resumoRec.vencidas > 0 ? ` (${resumoRec.vencidas} atrasada${resumoRec.vencidas > 1 ? 's' : ''})` : ''}
                        </p>
                        <p className={`text-sm font-semibold ${resumoRec.vencidas > 0 ? 'text-red-700' : 'text-amber-700'}`}>
                          {formatMoney(resumoRec.aReceber)}
                        </p>
                      </div>
                    </div>
                  )}
                  {resumoRec.quantidade > 0 && (
                    <div className="mt-2">
                      <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                        <div className="h-full bg-green-500" style={{ width: `${resumoRec.pctRecebido}%` }}></div>
                      </div>
                      <p className="text-xs text-stone-400 mt-1">
                        {resumoRec.pctRecebido.toFixed(0)}% recebido · {resumoRec.quitadas} de {resumoRec.quantidade} parcelas quitadas
                        {resumoRec.parciais > 0 ? ` · ${resumoRec.parciais} recebida${resumoRec.parciais > 1 ? 's' : ''} em parte` : ''}
                      </p>
                    </div>
                  )}
                  <p className="text-[11px] text-stone-400 mt-2">
                    Parcelas são o que o cliente paga à Casas Eco (receita) — não se misturam com o custo da obra acima.
                  </p>
                </div>
              );
            })()}

            <nav className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.entries(CATEGORIAS).map(([key, cat]) => {
                const Icon = cat.icon;
                const c = CLS[cat.cls];
                const ativo = categoriaAtiva === key;
                return (
                  <button
                    key={key}
                    onClick={() => { setCategoriaAtiva(key); setEditandoId(null); }}
                    // Com quatro seções, o rótulo e o valor só cabem
                    // lado a lado em tela larga: em 4 colunas "Materiais
                    // Brutos R$ 1.320,00" numa linha só virava
                    // "Materia... R$ 1...". Até lá, um embaixo do outro.
                    className={`min-w-0 text-xs lg:text-sm px-2 lg:px-3 py-2 rounded-lg border flex flex-col lg:flex-row items-center justify-center gap-0.5 lg:gap-1.5 text-center transition-colors duration-150 ${
                      ativo ? `${c.solid} text-white border-transparent` : `bg-white ${c.text} ${c.border}`
                    }`}
                  >
                    <span className="flex items-center gap-1 min-w-0">
                      <Icon size={15} className="flex-shrink-0" /> <span className="truncate">{cat.label}</span>
                    </span>
                    <span className="opacity-80 lg:ml-1 truncate">{formatMoney(totalObraCategoria(obraAtiva.id, key))}</span>
                  </button>
                );
              })}
            </nav>

            {(() => {
              const orcCat = obraAtiva.orcamentoCategorias ? obraAtiva.orcamentoCategorias[categoriaAtiva] : null;
              const gastoCat = totalObraCategoria(obraAtiva.id, categoriaAtiva);
              return (
                <div className="eco-card p-3">
                  {orcCat ? (
                    <>
                      <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${gastoCat >= orcCat ? 'bg-red-500' : 'bg-green-500'}`}
                          style={{ width: `${Math.min(100, (gastoCat / orcCat) * 100)}%` }}
                        ></div>
                      </div>
                      <p className="text-xs text-stone-500 mt-1.5">
                        Orçamento de {CATEGORIAS[categoriaAtiva].label}: {formatMoney(gastoCat)} de {formatMoney(orcCat)}
                        {!obraConcluida && (
                          <>
                            {' · '}
                            <button onClick={() => definirOrcamentoCategoria(obraAtiva.id, categoriaAtiva)} className="underline hover:text-green-700">editar</button>
                          </>
                        )}
                      </p>
                    </>
                  ) : !obraConcluida ? (
                    <button onClick={() => definirOrcamentoCategoria(obraAtiva.id, categoriaAtiva)} className="text-xs text-stone-400 hover:text-green-700 flex items-center gap-1 transition-colors">
                      <Pencil size={12} /> Definir orçamento para {CATEGORIAS[categoriaAtiva].label}
                    </button>
                  ) : (
                    <p className="text-xs text-stone-300">Sem orçamento definido para {CATEGORIAS[categoriaAtiva].label}.</p>
                  )}
                </div>
              );
            })()}

            {/* ---- Previsão desta obra ----
                Fica acima das etapas de propósito: a primeira coisa que o
                dono quer saber não é onde o dinheiro foi, é onde ele vai
                parar. Vem fechada, e só calcula quando é aberta. */}
            <PrevisaoObra
              obra={obraAtiva}
              etapas={etapas}
              lancamentos={lancamentos}
              obras={obras}
              hojeISO={todayISO()}
            />

            {/* ---- Etapas da obra ---- */}
            <div className="eco-card p-4">
              <p className="text-sm font-semibold text-stone-700 mb-3">Etapas da obra</p>
              {obraConcluida && (
                <p className="text-xs text-stone-400 flex items-center gap-1 mb-3"><Lock size={12} /> Obra concluída — reabra para adicionar ou remover etapas.</p>
              )}
              {!obraConcluida && (
              <div className="flex flex-col sm:flex-row flex-wrap gap-3 items-end mb-4">
                <div className="w-full sm:flex-1 min-w-0">
                  <label className="text-xs text-stone-500 block mb-1">Nome da etapa</label>
                  <input value={novaEtapaNome} onChange={(e) => setNovaEtapaNome(e.target.value)} placeholder="Ex: Fundação, Alvenaria, Cobertura..."
                    className="eco-input" />
                </div>
                <div className="w-full sm:w-40">
                  <label className="text-xs text-stone-500 block mb-1">Orçamento (opcional)</label>
                  <input value={novaEtapaOrcamento} onChange={(e) => setNovaEtapaOrcamento(e.target.value)} placeholder="0,00" inputMode="decimal"
                    className="eco-input" />
                </div>
                <button type="button" onClick={() => criarEtapa(obraAtiva.id)} className="eco-btn-dark w-full sm:w-auto">
                  <Plus size={15} /> Adicionar etapa
                </button>
              </div>
              )}

              {etapas.filter((et) => et.obraId === obraAtiva.id).length === 0 ? (
                <p className="text-xs text-stone-400">Nenhuma etapa criada ainda. Etapas ajudam a saber onde o dinheiro está indo dentro da obra (fundação, alvenaria, cobertura...).</p>
              ) : (
                <div className="space-y-2">
                  {etapas.filter((et) => et.obraId === obraAtiva.id).map((et) => {
                    const gasto = totalEtapa(et.id);
                    const pct = et.orcamento ? Math.min(100, (gasto / et.orcamento) * 100) : null;
                    return (
                      <div key={et.id} className="border border-stone-100 rounded-lg p-2.5 transition-colors duration-150 hover:border-stone-200">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-medium text-stone-800">{et.nome}</p>
                          <div className="flex items-center gap-2">
                            <p className="text-sm text-stone-600">{formatMoney(gasto)}{et.orcamento ? ` / ${formatMoney(et.orcamento)}` : ''}</p>
                            {!obraConcluida && (
                              <button onClick={() => removerEtapa(et.id, et.nome)} className="eco-icon-btn-danger">
                                <Trash2 size={14} />
                              </button>
                            )}
                          </div>
                        </div>
                        {et.orcamento && (
                          <div className="w-full h-1.5 bg-stone-100 rounded-full overflow-hidden mt-1.5">
                            <div className={`h-full ${pct >= 100 ? 'bg-red-500' : 'bg-green-500'}`} style={{ width: `${pct}%` }}></div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {obraConcluida && (
              <p className="text-xs text-stone-400 flex items-center gap-1 -mb-2"><Lock size={12} /> Obra concluída — reabra a obra para lançar novos gastos.</p>
            )}
            {!obraConcluida && (
              // A `key` troca quando muda a obra, a seção ou o lançamento
              // em edição: o formulário se remonta já com os valores
              // certos, sem precisar de efeito nenhum para sincronizar.
              <FormLancamento
                key={`${obraAtiva.id}-${categoriaAtiva}-${editandoId || 'novo'}`}
                categoria={categoriaAtiva}
                categoriaLabel={CATEGORIAS[categoriaAtiva].label}
                classeBotao={CLS[CATEGORIAS[categoriaAtiva].cls].solid}
                pagamentoMaoDeObra={pagamentoMaoDeObra}
                catalogo={catalogoAtivo}
                nomesQuemRecebe={nomesQuemRecebe}
                detalheDoNome={(nome) => {
                  const jaRecebeu = totalJaRecebido(lancamentos, obraAtiva.id, nome);
                  return jaRecebeu > 0 ? `já recebeu ${formatMoney(jaRecebeu)}` : null;
                }}
                fornecedores={fornecedores}
                etapas={etapasDaObra}
                fornecedorMadeiras={fornecedorDasMadeiras(configuracao)}
                emEdicao={lancamentoEmEdicao}
                onLancar={salvarLancamento}
                onCancelarEdicao={() => setEditandoId(null)}
                onErro={setErro}
                onColarLista={() => { setModoColar('lista'); setColarListaAberta(true); }}
                onLerNota={() => { setModoColar('nota'); setColarListaAberta(true); }}
                classificar={classificarItem}
                historicoDoProduto={historicoDoProduto}
                onCorrigirClassificacao={corrigirClassificacao}
              />
            )}

            {colarListaAberta && !obraConcluida && createPortal(
              <ColarListaModal
                modo={modoColar}
                lancamentos={lancamentos}
                secaoLabel={CATEGORIAS[categoriaAtiva].label}
                fornecedorSugerido={categoriaAtiva === CATEGORIA_MADEIRAS ? fornecedorDasMadeiras(configuracao) : ''}
                nomesFornecedores={nomesDistribuidoras}
                etapas={etapas.filter((et) => et.obraId === obraAtiva.id)}
                onCancelar={() => setColarListaAberta(false)}
                onLancar={lancarListaColada}
              />,
              document.body
            )}

            {!obraConcluida && categoriaAtiva === 'produto_loja' && produtos.length === 0 && (
              <p className="text-xs text-stone-400 -mt-3">Ainda não tem produto cadastrado — pode digitar o nome, a unidade e o preço aqui mesmo que ele já entra no catálogo sozinho.</p>
            )}

            {(() => {
              const alvo = { obraId: obraAtiva.id, categoria: categoriaAtiva, termo: buscaLancamento };
              const listaFiltrada = filtrarLancamentos(lancamentos, alvo);
              const conta = resumoLancamentos(listaFiltrada);
              const fora = lancamentosEmOutrasCategorias(lancamentos, alvo);
              const procurando = buscaLancamento.trim().length > 0;
              // 6 colunas na compra de material; em mão de obra saem
              // Qtd. e Valor unit., sobram 4.
              const colunasTabela = pagamentoMaoDeObra ? 4 : 6;
              return (
                <div className="eco-card overflow-hidden">
                  <div className="p-2 border-b border-stone-100">
                    <input
                      value={buscaLancamento}
                      onChange={(e) => setBuscaLancamento(e.target.value)}
                      placeholder="Buscar por descrição, fornecedor ou observação..."
                      className="eco-input"
                    />
                  </div>
                  <div className="overflow-x-auto">
                  {/* Em mão de obra a lista é um extrato de pagamentos:
                      data, quem recebeu e quanto. Quantidade e valor
                      unitário não existem aqui — e lançamento antigo, que
                      foi gravado como "5 diárias x R$ 150", continua certo
                      porque o que aparece é o total. */}
                  <table className={`w-full text-sm ${pagamentoMaoDeObra ? 'min-w-[420px]' : 'min-w-[600px]'}`}>
                    <thead className="bg-stone-50 text-stone-500 text-xs uppercase tracking-wide font-semibold">
                      <tr>
                        <th className="text-left px-3 py-2">Data</th>
                        <th className="text-left px-3 py-2">{pagamentoMaoDeObra ? 'Quem recebeu' : 'Descrição'}</th>
                        {!pagamentoMaoDeObra && <th className="text-right px-3 py-2">Qtd.</th>}
                        {!pagamentoMaoDeObra && <th className="text-right px-3 py-2">Valor unit.</th>}
                        <th className="text-right px-3 py-2">{pagamentoMaoDeObra ? 'Valor pago' : 'Total'}</th>
                        <th className="px-3 py-2"></th>
                      </tr>
                    </thead>
                    <tbody>
                      {listaFiltrada.length === 0 && (
                        <tr><td colSpan={colunasTabela} className="px-3 py-6 text-center text-stone-400">
                          {buscaLancamento
                            ? 'Nada encontrado para essa busca.'
                            : pagamentoMaoDeObra ? 'Nenhum pagamento registrado nesta obra ainda.' : 'Nenhum lançamento nesta categoria ainda.'}
                        </td></tr>
                      )}
                      {listaFiltrada.map((l) => (
                        <tr key={l.id} className="border-t border-stone-100 eco-table-row">
                          <td className="px-3 py-2 text-stone-500">{formatDateBR(l.data)}</td>
                          <td className="px-3 py-2">
                            {l.descricao}
                            {l.etapaId && (() => {
                              const et = etapas.find((x) => x.id === l.etapaId);
                              return et ? <div className="text-xs text-green-700">📍 {et.nome}</div> : null;
                            })()}
                            {l.fornecedorNome && <div className="text-xs text-stone-500">🏪 {l.fornecedorNome}</div>}
                            {l.observacao && <div className="text-xs text-stone-400 italic">{l.observacao}</div>}
                          </td>
                          {!pagamentoMaoDeObra && <td className="px-3 py-2 text-right">{l.quantidade} {l.unidade}</td>}
                          {!pagamentoMaoDeObra && <td className="px-3 py-2 text-right">{formatMoney(l.preco)}</td>}
                          <td className="px-3 py-2 text-right font-medium">{formatMoney(l.total)}</td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            {obraConcluida ? (
                              <Lock size={13} className="inline text-stone-300" />
                            ) : (
                              <>
                                <button onClick={() => editarLancamento(l)} className="eco-icon-btn mr-1" title="Editar">
                                  <Pencil size={15} />
                                </button>
                                <button onClick={() => removerLancamento(l.id)} className="eco-icon-btn-danger" title="Remover">
                                  <Trash2 size={15} />
                                </button>
                              </>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    {/* ---- a conta do que a busca achou ----
                        Procurar "prego" e ver quanto de dinheiro foi
                        embora em prego era coisa de somar no papel. */}
                    {conta.lancamentos > 0 && (
                      <tfoot>
                        <tr className="border-t-2 border-stone-200 bg-stone-50">
                          <td colSpan={2} className="px-3 py-2 text-stone-600">
                            <span className="font-medium">
                              {procurando ? `Total de "${buscaLancamento.trim()}"` : 'Total da categoria'}
                            </span>
                            <span className="text-stone-400">
                              {pagamentoMaoDeObra
                                ? ` · ${conta.lancamentos} pagamento${conta.lancamentos > 1 ? 's' : ''}`
                                : ` · ${conta.lancamentos} lançamento${conta.lancamentos > 1 ? 's' : ''}`}
                            </span>
                          </td>
                          {!pagamentoMaoDeObra && (
                            <td className="px-3 py-2 text-right font-medium text-stone-700 whitespace-nowrap">
                              {textoQuantidades(conta.quantidades)}
                            </td>
                          )}
                          {!pagamentoMaoDeObra && (
                            <td className="px-3 py-2 text-right text-stone-500 whitespace-nowrap">
                              {/* média ponderada: dinheiro dividido pela
                                  quantidade. Só aparece quando tudo o que a
                                  busca achou está na mesma unidade. */}
                              {conta.precoMedio != null ? `média ${formatMoney(conta.precoMedio)}` : ''}
                            </td>
                          )}
                          <td className="px-3 py-2 text-right font-semibold text-green-800 whitespace-nowrap">
                            {formatMoney(conta.total)}
                          </td>
                          <td className="px-3 py-2"></td>
                        </tr>
                        {/* o mesmo termo pode ter caído em outra categoria
                            da obra; sem este aviso o total acima seria
                            lido como "tudo o que gastei disso" */}
                        {fora.lancamentos > 0 && (
                          <tr className="bg-stone-50">
                            <td colSpan={colunasTabela} className="px-3 pb-2 text-xs text-amber-700">
                              Fora desta categoria há mais {fora.lancamentos} lançamento
                              {fora.lancamentos > 1 ? 's' : ''} de "{buscaLancamento.trim()}" nesta obra,
                              somando {formatMoney(fora.total)}. Este total é só de {CATEGORIAS[categoriaAtiva].label}.
                            </td>
                          </tr>
                        )}
                      </tfoot>
                    )}
                  </table>
                  </div>
                </div>
              );
            })()}
          </div>
        )}

        {/* ---------------- RESUMO FINAL DA OBRA ---------------- */}
        {view === 'resumo' && obraAtiva && (
          <ResumoFinalObra
            obra={obraAtiva}
            lancamentos={lancamentos}
            onVoltar={() => setView('obra')}
          />
        )}
        </main>
      </div>

      {modalIniciarId && obraDoModalIniciar && (
        <IniciarObraModal
          obra={obraDoModalIniciar}
          onCancelar={() => setModalIniciarId(null)}
          onConfirmar={(data, observacao) => iniciarObra(modalIniciarId, data, observacao)}
          onDesfazer={() => desfazerInicioObra(modalIniciarId)}
        />
      )}

      {modalFinalizarId && obraDoModalFinalizar && (
        <FinalizarObraModal
          obra={obraDoModalFinalizar}
          lancamentos={lancamentos}
          onCancelar={() => setModalFinalizarId(null)}
          onConfirmar={(observacoes) => finalizarObra(modalFinalizarId, observacoes)}
        />
      )}

      {sucessoFinalizacaoId && obraDoSucesso && (
        <SucessoFinalizacaoModal
          obra={obraDoSucesso}
          onFechar={() => setSucessoFinalizacaoId(null)}
          onVerResumo={() => { setSucessoFinalizacaoId(null); setView('resumo'); }}
        />
      )}

      {dialogo && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4 animate-fade-in">
          <div className="bg-white rounded-xl shadow-popover p-5 w-full max-w-sm animate-scale-in">
            <p className="text-sm text-stone-700 mb-4">{dialogo.mensagem}</p>
            {dialogo.tipo === 'prompt' && (
              <input
                autoFocus
                value={dialogo.valor}
                onChange={(e) => setDialogo({ ...dialogo, valor: e.target.value })}
                onKeyDown={(e) => { if (e.key === 'Enter') { dialogo.onConfirmar(dialogo.valor); setDialogo(null); } }}
                placeholder="0,00"
                inputMode="decimal"
                className="eco-input mb-4"
              />
            )}
            <div className="flex justify-end gap-2">
              <button onClick={() => setDialogo(null)} className="eco-btn-secondary eco-btn-sm">
                Cancelar
              </button>
              <button
                onClick={() => {
                  if (dialogo.tipo === 'prompt') dialogo.onConfirmar(dialogo.valor);
                  else dialogo.onConfirmar();
                  setDialogo(null);
                }}
                className="eco-btn-primary eco-btn-sm"
              >
                {dialogo.tipo === 'prompt' ? 'Salvar' : 'Confirmar'}
              </button>
            </div>
          </div>
        </div>
      )}

      <BuscaGlobal
        aberto={buscaAberta}
        onFechar={() => setBuscaAberta(false)}
        dados={{ obras, clientes, produtos, fornecedores, contratos, lancamentos, contas, montadores, crediario }}
        onIr={(destino) => {
          if (destino.view === 'obra' && destino.obraId) {
            setObraAtivaId(destino.obraId);
            if (destino.categoria) setCategoriaAtiva(destino.categoria);
            setView('obra');
          } else {
            if (destino.material) setMaterialFoco(destino.material);
            setView(destino.view);
          }
        }}
      />

      <ToastStack
        aviso={aviso}
        erro={erro}
        onFecharAviso={() => setAviso('')}
        onFecharErro={() => setErro('')}
      />
    </div>
  );
}
