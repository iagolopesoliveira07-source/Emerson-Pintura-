import { useMemo } from 'react';
import { buildOrcamentosPeriodoResumo } from '../utils/orcamentosPeriodo';
import { filterByPeriod } from '../utils/periodFilter';
import { buildResultadoInternoEmpresa } from '../utils/resultadoInternoEmpresa';

const EMPTY_RESUMO = {
  entradasReais: 0,
  entradasNormais: 0,
  parteEmerson: 0,
  custoFuncionarios: 0,
  gastosObras: 0,
  gastosEmpresaPeriodo: 0,
  despesasEmpresa: 0,
  gastosInternos: 0,
  resultadoInterno: 0,
  isLucro: true,
  parceriaPendente: 0,
};

const EMPTY_ORCAMENTOS = {
  quantidade: 0,
  valorOrcamentado: 0,
  valorAtualizado: 0,
  valorRecebido: 0,
  valorAReceber: 0,
  temExtras: false,
};

/**
 * Totais da empresa num período — usados no Dashboard (Contas do período).
 * Só lê dados; não grava nem altera storage.
 */
export function useResumoFinanceiroPeriodo({
  obras = [],
  gastos = [],
  gastosEmpresa = [],
  diarias = [],
  pagamentos = [],
  funcionarios = [],
  range = null,
} = {}) {
  const resumoEmpresa = useMemo(() => {
    try {
      return buildResultadoInternoEmpresa({
        obras,
        gastos,
        gastosEmpresa,
        diarias,
        pagamentos,
        funcionarios,
        range,
      });
    } catch (err) {
      console.error('[resumo-periodo] Falha ao calcular o resumo da empresa', err);
      return EMPTY_RESUMO;
    }
  }, [obras, gastos, gastosEmpresa, diarias, pagamentos, funcionarios, range]);

  const pagoFuncionariosRegistado = useMemo(() => {
    return filterByPeriod(
      (pagamentos || []).filter((p) => p && p.tipo === 'Pagamento a funcionário'),
      range
    ).reduce((sum, p) => sum + (Number(p.valor) || 0), 0);
  }, [pagamentos, range]);

  const orcamentosPeriodo = useMemo(() => {
    try {
      return buildOrcamentosPeriodoResumo({
        obras,
        pagamentos,
        range,
      });
    } catch (err) {
      console.error('[resumo-periodo] Falha ao calcular orçamentos do período', err);
      return EMPTY_ORCAMENTOS;
    }
  }, [obras, pagamentos, range]);

  return {
    resumoEmpresa,
    pagoFuncionariosRegistado,
    orcamentosPeriodo,
  };
}
