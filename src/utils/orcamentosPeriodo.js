import { calcObraRecebimentoResumo } from './debtCalculations';
import { roundMoney } from './ivaCalculations';
import { applyObraExtrasToResumo } from './obraExtras';
import { normalizeObraStatus } from './obraStatus';
import { isDateInPeriod } from './periodFilter';
import { asRecordList } from './safeCollections';

/**
 * Data em que o orçamento/obra foi feito (registo), não a data de pagamento.
 */
export function getObraOrcamentoDate(obra) {
  const created = String(obra?.createdAt || '').slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(created)) return created;
  const inicio = String(obra?.dataInicio || '').slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(inicio)) return inicio;
  return null;
}

function isObraCancelada(obra) {
  return normalizeObraStatus(obra?.estado) === 'Cancelada';
}

/**
 * Totais de orçamentos/obras criados no período.
 * Independente de quando o dinheiro entra — preserva a visão do trabalho contratado.
 */
export function buildOrcamentosPeriodoResumo({ obras = [], pagamentos = [], range = null } = {}) {
  const linhas = [];

  asRecordList(obras).forEach((obra) => {
    if (!obra || isObraCancelada(obra)) return;
    const data = getObraOrcamentoDate(obra);
    if (!isDateInPeriod(data, range)) return;

    const base = calcObraRecebimentoResumo(obra, pagamentos);
    const resumo = applyObraExtrasToResumo(obra, base);
    const valorOrcamentado = roundMoney(Number(resumo.valorOriginal ?? resumo.valorContratado) || 0);
    const valorAtualizado = roundMoney(Number(resumo.valorAtualizado) || valorOrcamentado);
    const valorRecebido = roundMoney(Number(resumo.valorRecebido) || 0);
    const valorAReceber = roundMoney(Number(resumo.valorRestante) || 0);

    linhas.push({
      id: obra.id,
      nome: obra.nome || 'Obra',
      cliente: obra.cliente || '',
      data,
      valorOrcamentado,
      valorAtualizado,
      valorRecebido,
      valorAReceber,
    });
  });

  linhas.sort((a, b) => String(b.data).localeCompare(String(a.data)) || String(a.nome).localeCompare(String(b.nome)));

  const quantidade = linhas.length;
  const valorOrcamentado = roundMoney(linhas.reduce((sum, row) => sum + row.valorOrcamentado, 0));
  const valorAtualizado = roundMoney(linhas.reduce((sum, row) => sum + row.valorAtualizado, 0));
  const valorRecebido = roundMoney(linhas.reduce((sum, row) => sum + row.valorRecebido, 0));
  const valorAReceber = roundMoney(linhas.reduce((sum, row) => sum + row.valorAReceber, 0));

  return {
    quantidade,
    valorOrcamentado,
    valorAtualizado,
    valorRecebido,
    valorAReceber,
    temExtras: Math.abs(valorAtualizado - valorOrcamentado) > 0.004,
    linhas,
  };
}
