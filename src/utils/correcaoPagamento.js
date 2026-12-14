import { isDiariaOff } from './diariaObraAlocacao';
import { isDiariaDeParceiro } from './funcionarioTipo';
import { getComprovativoPagamento, getComprovativoSecoes } from './comprovativoPagamento';
import {
  DIARIA_STATUS,
  buildFechamentoRecord,
  getAcertosPendentesPagamento,
  getDescontosDisponiveisFechamento,
  getDiariasPendentes,
  markDiariaComoPaga,
  sameFuncionarioId,
} from './fechamentoPagamentoCalculations';

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function sameMoney(a, b) {
  return Math.abs(roundMoney(a) - roundMoney(b)) < 0.02;
}

function includesId(list, id) {
  return (list || []).some((item) => String(item) === String(id));
}

function valorCampo(valor) {
  const numero = Number(valor);
  if (!Number.isFinite(numero) || numero <= 0) return '';
  return String(roundMoney(numero));
}

function linhaAtiva(item) {
  return roundMoney(item?.valor) > 0;
}

function consumir(linhas, predicate) {
  const index = linhas.findIndex(predicate);
  if (index < 0) return null;
  return linhas.splice(index, 1)[0];
}

function consumirDescricaoValor(linhas, descricao, valor) {
  const nome = String(descricao || '').trim().toLowerCase();
  if (!nome) return null;
  return consumir(
    linhas,
    (linha) =>
      sameMoney(linha.valor, valor) && String(linha.descricao || '').trim().toLowerCase() === nome
  );
}

function consumirValor(linhas, valor) {
  return consumir(linhas, (linha) => sameMoney(linha.valor, valor));
}

function extraDeLinha(linha, tipo, index) {
  return {
    id: `correcao-${index}`,
    tipo,
    descricao: linha.descricao || (tipo === 'desconto' ? 'Desconto' : 'Acréscimo'),
    valor: valorCampo(linha.valor),
    data: linha.data || '',
    ...(linha.categoria === 'adiantamento' || tipo === 'desconto' && /adiant/i.test(linha.descricao || '')
      ? { categoria: 'adiantamento' }
      : {}),
  };
}

export function getDiariasElegiveisCorrecao(
  funcionarioId,
  diarias = [],
  fechamentosPagamento = [],
  fechamento,
  funcionarios = []
) {
  if (!fechamento) return [];
  const pendentes = getDiariasPendentes(
    funcionarioId,
    diarias,
    fechamentosPagamento,
    funcionarios
  );
  const ids = new Set(pendentes.map((item) => String(item.id)));
  const destePagamento = (diarias || []).filter((diaria) => {
    if (!diaria || ids.has(String(diaria.id))) return false;
    if (!sameFuncionarioId(diaria.funcionarioId, funcionarioId)) return false;
    if (isDiariaOff(diaria) || isDiariaDeParceiro(diaria, funcionarios)) return false;
    if (
      diaria.fechamentoPagamentoId &&
      String(diaria.fechamentoPagamentoId) !== String(fechamento.id)
    ) {
      return false;
    }
    const ligada =
      String(diaria.fechamentoPagamentoId || '') === String(fechamento.id) ||
      (!diaria.fechamentoPagamentoId && includesId(fechamento.diariaIds, diaria.id));
    return ligada;
  });
  return [...pendentes, ...destePagamento];
}

export function diariaLigadaAoFechamento(diaria, fechamento) {
  if (!diaria || !fechamento) return false;
  if (String(diaria.fechamentoPagamentoId || '') === String(fechamento.id)) return true;
  return !diaria.fechamentoPagamentoId && includesId(fechamento.diariaIds, diaria.id);
}

export function desvincularDiariaDoFechamento(diaria) {
  return {
    ...diaria,
    fechamentoPagamentoId: null,
    statusPagamento: diaria.pagamentoManual ? diaria.statusPagamento : DIARIA_STATUS.PENDENTE,
    dataPagamento: diaria.pagamentoManual ? diaria.dataPagamento : null,
    updatedAt: new Date().toISOString(),
  };
}

export function planearDiariasDaCorrecao({
  diarias = [],
  fechamentosPagamento = [],
  fechamento,
  diariasSelecionadas = [],
  data,
}) {
  const selectedIds = new Set((diariasSelecionadas || []).map((item) => String(item.id)));
  const updates = [];

  (diarias || []).forEach((diaria) => {
    if (!diariaLigadaAoFechamento(diaria, fechamento)) return;
    if (selectedIds.has(String(diaria.id))) return;
    const outro = (fechamentosPagamento || []).find(
      (item) => item.id !== fechamento.id && includesId(item.diariaIds, diaria.id)
    );
    if (outro) {
      updates.push(markDiariaComoPaga(diaria, outro.id, outro.data || diaria.dataPagamento));
      return;
    }
    updates.push(desvincularDiariaDoFechamento(diaria));
  });

  (diariasSelecionadas || []).forEach((diaria) => {
    if (!diaria) return;
    if (
      diaria.fechamentoPagamentoId &&
      String(diaria.fechamentoPagamentoId) !== String(fechamento.id)
    ) {
      return;
    }
    if (String(diaria.fechamentoPagamentoId || '') === String(fechamento.id)) return;
    updates.push(markDiariaComoPaga(diaria, fechamento.id, data));
  });

  return updates;
}

function campoAjuste(linha) {
  if (!linha || !linhaAtiva(linha)) return { ativa: false, valor: '', observacao: '' };
  return {
    ativa: true,
    valor: valorCampo(linha.valor),
    observacao: linha.descricao || '',
  };
}

export function buildPresetCorrecaoPagamento({
  fechamento,
  funcionario,
  diarias = [],
  fechamentosPagamento = [],
  valoresAcerto = [],
}) {
  const funcionarios = funcionario ? [funcionario] : [];
  const diariasElegiveis = getDiariasElegiveisCorrecao(
    funcionario?.id,
    diarias,
    fechamentosPagamento,
    fechamento,
    funcionarios
  );
  const comprovativo = getComprovativoPagamento(fechamento, {
    diarias,
    funcionarioValorDiaria: funcionario?.valorDiaria ?? null,
  });
  const secoes = getComprovativoSecoes(comprovativo);
  const acrescimos = (secoes.acrescimos || []).filter(linhaAtiva).map((linha) => ({ ...linha }));
  const descontos = (secoes.descontos || []).filter(linhaAtiva).map((linha) => ({ ...linha }));
  const adiantamentos = (secoes.adiantamentos || []).filter(linhaAtiva).map((linha) => ({ ...linha }));

  const elegivelPorId = new Map(diariasElegiveis.map((item) => [String(item.id), item.id]));
  const idsRecibo = (comprovativo?.diarias || [])
    .filter((linha) => linha?.diariaId && !linha.off)
    .map((linha) => String(linha.diariaId));
  let diariaIds = idsRecibo
    .map((id) => elegivelPorId.get(id))
    .filter(Boolean);
  if (diariaIds.length === 0 && !fechamento?.comprovativoSnapshot) {
    diariaIds = (fechamento?.diariaIds || [])
      .map((id) => elegivelPorId.get(String(id)))
      .filter(Boolean);
  }

  const descontosDisponiveis = getDescontosDisponiveisFechamento(funcionario);
  const acertosPendentes = getAcertosPendentesPagamento(
    funcionario?.id,
    valoresAcerto,
    funcionario
  );
  const recorrenteCommitmentIds = [];
  const parcelaCommitmentIds = [];
  const descontoValores = {};
  const acertoIds = [];

  const marcarDesconto = (linha, modalidade) => {
    if (!linha?.commitmentId) return false;
    const disponivel = descontosDisponiveis.find(
      (item) =>
        String(item.commitmentId) === String(linha.commitmentId) &&
        (modalidade === 'parcelado'
          ? item.modalidade === 'parcelado'
          : item.modalidade !== 'parcelado')
    );
    if (!disponivel) return false;
    const pool = /adiant/i.test(linha.descricao || '') ? [adiantamentos, descontos] : [descontos, adiantamentos];
    let consumida = null;
    for (const linhas of pool) {
      consumida = consumirDescricaoValor(linhas, linha.descricao || disponivel.descricao, linha.valor);
      if (consumida) break;
    }
    if (!consumida) {
      const primeiro = pool[0];
      consumida = consumirValor(primeiro, linha.valor);
    }
    if (!consumida) return false;
    if (disponivel.modalidade === 'parcelado') parcelaCommitmentIds.push(disponivel.commitmentId);
    else recorrenteCommitmentIds.push(disponivel.commitmentId);
    descontoValores[disponivel.commitmentId] = valorCampo(linha.valor || disponivel.sugerido);
    return true;
  };

  (fechamento?.recorrentesAplicados || []).forEach((linha) => {
    marcarDesconto(linha, linha.modalidade === 'parcelado' ? 'parcelado' : 'recorrente');
  });
  (fechamento?.parcelasRegistradas || []).forEach((linha) => {
    if (includesId(parcelaCommitmentIds, linha.commitmentId)) return;
    marcarDesconto(linha, 'parcelado');
  });

  (fechamento?.acertosAcertados || []).forEach((acerto) => {
    const utilizado = Number(acerto.valorUtilizado || acerto.utilizado) || 0;
    if (!(utilizado > 0)) return;
    const pendente = acertosPendentes.find(
      (item) => String(item.id) === String(acerto.valorAcertoId)
    );
    if (!pendente) return;
    const consumida =
      consumirDescricaoValor(adiantamentos, acerto.motivo, utilizado) ||
      consumirValor(adiantamentos, utilizado);
    if (!consumida) return;
    acertoIds.push(pendente.id);
    const adicional = Number(acerto.valorAdicional || acerto.adicional) || 0;
    if (adicional > 0) {
      consumirDescricaoValor(acrescimos, 'Valor adicional', adicional) ||
        consumirValor(acrescimos, adicional);
    }
  });

  const gratificacaoLinha = consumir(
    acrescimos,
    (linha) =>
      linha.categoria === 'gratificacao' ||
      /gratific|b[oó]nus|bonus/i.test(linha.descricao || '')
  );
  const acrescimoLinha = acrescimos.shift() || null;
  const descontoLinha =
    consumir(
      descontos,
      (linha) => linha.categoria === 'horas_menos' || /a menos|faltou/i.test(linha.descricao || '')
    ) || descontos.shift() || null;

  const extras = [];
  acrescimos.forEach((linha) => extras.push(extraDeLinha(linha, 'acrescimo', extras.length)));
  descontos.forEach((linha) => extras.push(extraDeLinha(linha, 'desconto', extras.length)));
  adiantamentos.forEach((linha) =>
    extras.push(extraDeLinha({ ...linha, categoria: 'adiantamento' }, 'desconto', extras.length))
  );

  return {
    diariaIds,
    diariasElegiveis,
    tipoPagamento: fechamento?.tipoPagamento || '',
    semanaMes: fechamento?.semanaMes ?? null,
    dataPagamento: fechamento?.data || '',
    referencia: fechamento?.referencia || '',
    observacao: fechamento?.observacao || '',
    acertoIds,
    recorrenteCommitmentIds,
    parcelaCommitmentIds,
    descontoValores,
    acrescimo: campoAjuste(acrescimoLinha),
    gratificacao: campoAjuste(gratificacaoLinha),
    desconto: campoAjuste(descontoLinha),
    extras,
  };
}

function copiarLancamentos(linhasNovas, linhasAntigas) {
  return (linhasNovas || []).map((linha) => {
    const antiga = (linhasAntigas || []).find(
      (item) => String(item.commitmentId) === String(linha.commitmentId)
    );
    if (!antiga?.lancamentoId) return linha;
    return { ...linha, lancamentoId: antiga.lancamentoId };
  });
}

export function montarFechamentoCorrigido({
  fechamento,
  funcionarioNome,
  preview,
  tipoPagamento,
  referencia,
  referenciaMes,
  semanaMes,
  observacao,
  pagamentoId,
  data,
  periodoInicio = null,
  periodoFim = null,
  snapshot,
  correcaoObservacao = '',
}) {
  const rebuilt = buildFechamentoRecord({
    funcionarioId: fechamento.funcionarioId,
    funcionarioNome: funcionarioNome || fechamento.funcionarioNome,
    preview,
    tipoPagamento,
    referencia,
    referenciaMes,
    semanaMes,
    observacao,
    pagamentoId,
    data,
    periodoInicio,
    periodoFim,
  });
  const original =
    fechamento.comprovativoSnapshotOriginal || fechamento.comprovativoSnapshot || null;

  return {
    ...fechamento,
    ...rebuilt,
    id: fechamento.id,
    createdAt: fechamento.createdAt,
    pagamentoId: pagamentoId || fechamento.pagamentoId || null,
    recorrentesAplicados: copiarLancamentos(
      rebuilt.recorrentesAplicados,
      fechamento.recorrentesAplicados
    ),
    parcelasRegistradas: copiarLancamentos(
      rebuilt.parcelasRegistradas,
      fechamento.parcelasRegistradas
    ),
    comprovativoSnapshotOriginal: original,
    comprovativoSnapshot: snapshot,
    corrigidoEm: new Date().toISOString().slice(0, 10),
    correcaoObservacao: String(correcaoObservacao || '').trim() || fechamento.correcaoObservacao || '',
    updatedAt: new Date().toISOString(),
  };
}

export function idsJaAplicadosNoFechamento(fechamento) {
  return {
    recorrenteIds: (fechamento?.recorrentesAplicados || []).map((item) => item.commitmentId),
    parcelaIds: (fechamento?.parcelasRegistradas || []).map((item) => item.commitmentId),
    acertoIds: (fechamento?.acertosAcertados || []).map((item) => item.valorAcertoId),
  };
}

export function aindaNaoAplicado(ids, id) {
  return !includesId(ids, id);
}
