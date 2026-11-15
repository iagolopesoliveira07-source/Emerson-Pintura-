import { roundMoney } from './ivaCalculations';

export const DIARIA_FRACAO = {
  MEIO: 0.5,
  INTEIRO: 1,
};

export const DIARIA_FRACAO_OPTIONS = [
  { value: DIARIA_FRACAO.MEIO, label: 'Meio dia' },
  { value: DIARIA_FRACAO.INTEIRO, label: 'Dia inteiro' },
];

function toQuantidade(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n;
}

function shapeAlocacao(item) {
  if (!item || typeof item !== 'object') return null;
  const obraId = item.obraId || null;
  const quantidade = toQuantidade(item.quantidade);
  if (!obraId && quantidade <= 0) return null;
  const horas = toQuantidade(item.horas);
  return {
    obraId,
    quantidade,
    intervencaoId: item.intervencaoId || null,
    ...(horas > 0
      ? {
          horas,
          valorHora: toQuantidade(item.valorHora),
          ...(item.valorHoras != null ? { valorHoras: toQuantidade(item.valorHoras) } : {}),
        }
      : {}),
  };
}

/** Valor total das horas numa obra (só para dividir o custo da diária entre obras). */
export function getValorHorasAlocacao(alocacao) {
  const horas = toQuantidade(alocacao?.horas);
  if (horas <= 0) return 0;
  if (alocacao?.valorHoras != null) return roundMoney(toQuantidade(alocacao.valorHoras));
  return roundMoney(horas * toQuantidade(alocacao?.valorHora));
}

/**
 * Partes da diária numa obra. A mesma obra pode aparecer duas vezes no dia (serviços diferentes).
 * filtro.intervencaoId: só esse serviço; filtro.semServico: só as partes sem serviço.
 */
function alocacaoNoFiltro(item, obraId, filtro) {
  if (item.obraId !== obraId) return false;
  if (filtro?.intervencaoId) return item.intervencaoId === filtro.intervencaoId;
  if (filtro?.semServico) return !item.intervencaoId;
  return true;
}

export function getDiariaAlocacoesNaObra(diaria, obraId, filtro = null) {
  if (!obraId) return [];
  return getDiariaAlocacoes(diaria).filter((item) => alocacaoNoFiltro(item, obraId, filtro));
}

export function diariaTemParteNaObra(diaria, obraId, filtro = null) {
  return getDiariaAlocacoesNaObra(diaria, obraId, filtro).length > 0;
}

export function getDiariaHorasNaObra(diaria, obraId, filtro = null) {
  return getDiariaAlocacoesNaObra(diaria, obraId, filtro).reduce((sum, item) => sum + (item.horas || 0), 0);
}

/** Dia em que o funcionário não foi: fica registado, sem valor nem quantidade. */
export function isDiariaOff(diaria) {
  return diaria?.off === true;
}

export function isDiariaMultiObra(diaria) {
  if (!Array.isArray(diaria?.obrasDoDia)) return false;
  const obras = diaria.obrasDoDia.map(shapeAlocacao).filter((item) => item?.obraId);
  return obras.length >= 2;
}

export function getDiariaAlocacoes(diaria) {
  if (isDiariaMultiObra(diaria)) {
    return diaria.obrasDoDia.map(shapeAlocacao).filter((item) => item?.obraId);
  }
  return [
    {
      obraId: diaria?.obraId || null,
      quantidade: toQuantidade(diaria?.quantidade),
      intervencaoId: diaria?.intervencaoId || null,
    },
  ];
}

export function diariaPertenceAObra(diaria, obraId) {
  if (!diaria || !obraId) return false;
  return getDiariaAlocacoes(diaria).some((item) => item.obraId === obraId);
}

export function filterDiariasDaObra(diarias = [], obraId) {
  return (diarias || []).filter((diaria) => diaria && diariaPertenceAObra(diaria, obraId));
}

export function getDiariaQuantidadeNaObra(diaria, obraId, filtro = null) {
  return getDiariaAlocacoesNaObra(diaria, obraId, filtro).reduce((sum, item) => sum + item.quantidade, 0);
}

export function getDiariaIntervencaoNaObra(diaria, obraId) {
  if (!obraId) return null;
  const alocacao = getDiariaAlocacoes(diaria).find((item) => item.obraId === obraId);
  return alocacao?.intervencaoId || null;
}

export function diariaTemIntervencao(diaria, intervencaoId) {
  if (!intervencaoId) return false;
  return getDiariaAlocacoes(diaria).some((item) => item.intervencaoId === intervencaoId);
}

export function getDiariaQuantidadeNaIntervencao(diaria, intervencaoId) {
  if (!intervencaoId) return 0;
  return getDiariaAlocacoes(diaria)
    .filter((item) => item.intervencaoId === intervencaoId)
    .reduce((sum, item) => sum + item.quantidade, 0);
}

function diariaPagavel(diaria, funcionarios = []) {
  if (!diaria) return 0;
  const func = (funcionarios || []).find((item) => item && item.id === diaria.funcionarioId);
  if (func?.tipo === 'parceiro') return 0;
  return (Number(diaria.quantidade) || 0) * (Number(diaria.valorDiaria) || 0);
}

export function getDiariaCustoAlocado(diaria, quantidadeAlocada, funcionarios = []) {
  const pagavel = diariaPagavel(diaria, funcionarios);
  const totalFracao = getDiariaAlocacoes(diaria).reduce((sum, item) => sum + item.quantidade, 0);
  if (pagavel <= 0 || totalFracao <= 0 || quantidadeAlocada <= 0) return 0;
  return roundMoney(pagavel * (quantidadeAlocada / totalFracao));
}

/**
 * Custo de cada obra do dia. Uma parte em horas fica com o valor dessas horas;
 * o resto da diária divide-se pelas outras obras. A soma nunca passa do valor da diária.
 */
export function getDiariaCustosPorAlocacao(diaria, funcionarios = []) {
  const alocacoes = getDiariaAlocacoes(diaria);
  const pagavel = diariaPagavel(diaria, funcionarios);
  let restante = pagavel;
  const fixos = alocacoes.map((item) => {
    if (!(item.horas > 0)) return null;
    const valor = roundMoney(Math.min(getValorHorasAlocacao(item), Math.max(0, restante)));
    restante = roundMoney(restante - valor);
    return valor;
  });
  const totalFracao = alocacoes.reduce((sum, item, index) => (fixos[index] == null ? sum + item.quantidade : sum), 0);
  return alocacoes.map((item, index) => {
    if (fixos[index] != null) return { ...item, custo: fixos[index] };
    if (restante <= 0 || totalFracao <= 0 || item.quantidade <= 0) return { ...item, custo: 0 };
    return { ...item, custo: roundMoney(restante * (item.quantidade / totalFracao)) };
  });
}

export function getDiariaCustoNaObra(diaria, obraId, funcionarios = [], filtro = null) {
  if (!obraId) return 0;
  return roundMoney(
    getDiariaCustosPorAlocacao(diaria, funcionarios)
      .filter((item) => alocacaoNoFiltro(item, obraId, filtro))
      .reduce((sum, item) => sum + item.custo, 0)
  );
}

export function getDiariaCustoNaIntervencao(diaria, intervencaoId, funcionarios = []) {
  if (!intervencaoId) return 0;
  return roundMoney(
    getDiariaCustosPorAlocacao(diaria, funcionarios)
      .filter((item) => item.intervencaoId === intervencaoId)
      .reduce((sum, item) => sum + item.custo, 0)
  );
}

export function formatDiariaQuantidade(quantidade) {
  const n = Number(quantidade) || 0;
  if (Math.abs(n - 0.5) < 0.001) return '½';
  if (Number.isInteger(n)) return String(n);
  return String(n).replace('.', ',');
}

export function formatDiariaQuantidadeLabel(quantidade) {
  const n = Number(quantidade) || 0;
  if (Math.abs(n - 0.5) < 0.001) return '½ diária';
  if (Math.abs(n - 1) < 0.001) return '1 diária';
  return `${formatDiariaQuantidade(n)} diárias`;
}

export function formatDiariaObrasLabel(diaria, resolveObraNome) {
  const alocacoes = getDiariaAlocacoes(diaria).filter((item) => item.obraId);
  if (!alocacoes.length) {
    return typeof resolveObraNome === 'function' ? resolveObraNome(null) || 'Serviço geral' : 'Serviço geral';
  }
  const nome = (obraId) => {
    const resolved = typeof resolveObraNome === 'function' ? resolveObraNome(obraId) : null;
    return resolved && resolved !== '—' ? resolved : 'Obra';
  };
  if (!isDiariaMultiObra(diaria) && alocacoes.length === 1) {
    return nome(alocacoes[0].obraId);
  }
  return alocacoes
    .map((item) =>
      `${nome(item.obraId)} — ${item.horas > 0 ? `${formatDiariaQuantidade(item.horas)} h` : formatDiariaQuantidadeLabel(item.quantidade)}`
    )
    .join('; ');
}

export function pruneDiariaObraDeleted(diaria, obraId) {
  if (!diaria || !diariaPertenceAObra(diaria, obraId)) return diaria;
  if (!isDiariaMultiObra(diaria)) return null;

  const rest = getDiariaAlocacoes(diaria).filter((item) => item.obraId !== obraId);
  if (!rest.length) return null;

  const principal = rest[0];
  return {
    ...diaria,
    obraId: principal.obraId,
    intervencaoId: principal.intervencaoId,
    obrasDoDia: rest.length >= 2 ? rest : [],
    updatedAt: new Date().toISOString(),
  };
}
