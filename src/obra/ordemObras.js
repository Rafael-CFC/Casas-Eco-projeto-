// A ordem em que as obras aparecem na tela de Início.
//
// Até aqui elas saíam na ordem em que foram cadastradas, e a obra do dia
// a dia ia afundando na lista conforme obras novas entravam. Quem usa
// quer as mais ativas em cima — e quem decide o que é "mais ativa" é a
// pessoa, não o sistema: a ordem é arrastada à mão e fica salva.
//
// O que fica guardado é só uma lista de ids (ver `ordemObras` em
// src/config/configStore.js). Obra nenhuma é alterada por isto: mudar a
// ordem não toca em valor, data, orçamento nem em lançamento.
//
// Funções puras — não mexem em React nem em rede.

// As obras na ordem escolhida. Id que não existe mais é ignorado, e obra
// que ainda não foi posicionada (recém-criada, ou de antes desta tela
// existir) entra no fim, na ordem de cadastro — que é exatamente como a
// lista aparecia antes.
export function obrasNaOrdem(obras, ordemSalva) {
  const lista = Array.isArray(obras) ? obras : [];
  const ids = Array.isArray(ordemSalva) ? ordemSalva : [];
  const pendentes = new Map(lista.map((o) => [o.id, o]));
  const ordenadas = [];
  ids.forEach((id) => {
    if (pendentes.has(id)) {
      ordenadas.push(pendentes.get(id));
      pendentes.delete(id);
    }
  });
  lista.forEach((o) => { if (pendentes.has(o.id)) ordenadas.push(o); });
  return ordenadas;
}

// Sobe (direcao -1) ou desce (1) uma obra uma casa, e devolve a lista de
// ids para salvar.
//
// A troca é com a vizinha VISÍVEL, não com a vizinha da lista inteira:
// com o filtro em "Em andamento", subir uma obra tem que colocá-la na
// frente da que está logo acima na tela, e não de uma obra concluída que
// nem está aparecendo. As obras escondidas ficam exatamente onde estavam.
export function moverObra(obras, ordemSalva, id, direcao, idsVisiveis) {
  const ordem = obrasNaOrdem(obras, ordemSalva).map((o) => o.id);
  const visiveis = Array.isArray(idsVisiveis) && idsVisiveis.length > 0
    ? ordem.filter((x) => idsVisiveis.includes(x))
    : ordem;
  const naTela = visiveis.indexOf(id);
  const vizinha = visiveis[naTela + direcao];
  if (naTela < 0 || vizinha === undefined) return ordem;

  const de = ordem.indexOf(id);
  const para = ordem.indexOf(vizinha);
  const nova = ordem.slice();
  nova[de] = vizinha;
  nova[para] = id;
  return nova;
}

// Onde a obra está na lista inteira (1, 2, 3…), para a tela mostrar o
// número enquanto se reordena.
export function posicaoDaObra(obras, ordemSalva, id) {
  return obrasNaOrdem(obras, ordemSalva).findIndex((o) => o.id === id) + 1;
}
