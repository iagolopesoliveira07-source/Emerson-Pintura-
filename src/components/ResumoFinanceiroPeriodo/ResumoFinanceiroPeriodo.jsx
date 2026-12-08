import HelpTip from '../HelpTip/HelpTip';
import { formatCurrency } from '../../utils/formatters';
import { HELP } from '../../utils/helpTexts';
import { roundMoney } from '../../utils/ivaCalculations';
import styles from './ResumoFinanceiroPeriodo.module.css';

/**
 * Visão única das contas da empresa num período.
 * Só no Dashboard — não altera dados.
 */
export default function ResumoFinanceiroPeriodo({
  resumoEmpresa,
  orcamentosPeriodo,
  pagoFuncionariosRegistado = 0,
  periodLabel = '',
  idPrefix = 'resumo-periodo',
  lead,
}) {
  const resultadoRecebido = roundMoney(Number(resumoEmpresa?.resultadoInterno) || 0);
  const valorAReceber = roundMoney(Number(orcamentosPeriodo?.valorAReceber) || 0);
  const resultadoComAReceber = roundMoney(resultadoRecebido + valorAReceber);
  const isLucroRecebido = resultadoRecebido >= 0;
  const isLucroComAReceber = resultadoComAReceber >= 0;
  const orcamentosQtd = orcamentosPeriodo?.quantidade || 0;

  return (
    <section className={styles.section} aria-labelledby={`${idPrefix}-title`}>
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <h2 id={`${idPrefix}-title`} className={styles.title}>
            Contas do período
          </h2>
          {periodLabel ? (
            <p className={styles.periodLabel} aria-live="polite">
              {periodLabel}
            </p>
          ) : null}
        </div>
        <p className={styles.lead}>
          {lead ||
            'Resumo da empresa neste período: o que já entrou, o que ainda falta, o resultado em caixa e o cenário com o a receber.'}
        </p>
      </div>

      <div className={styles.bloco} role="group" aria-label="Entradas do período">
        <h3 className={styles.blocoTitle}>Entradas do período</h3>
        <div className={styles.entradasGrid}>
          <div className={`${styles.destaque} ${styles.destaqueRecebido}`}>
            <span className={styles.destaqueLabel}>
              Já recebido (caixa)
              <HelpTip text={HELP.recebimento.recebido} />
            </span>
            <span className={styles.destaqueValue}>
              {formatCurrency(resumoEmpresa?.entradasReais || 0)}
            </span>
            <span className={styles.destaqueHint}>Dinheiro que já entrou de clientes</span>
          </div>

          <div className={`${styles.destaque} ${styles.destaqueReceber}`}>
            <span className={styles.destaqueLabel}>
              Ainda a receber
              <HelpTip text={HELP.recebimento.aReceber} />
            </span>
            <span className={styles.destaqueValue}>{formatCurrency(valorAReceber)}</span>
            <span className={styles.destaqueHint}>Saldo das obras orçamentadas neste período</span>
          </div>
        </div>
      </div>

      <div className={styles.blocoResultado} role="group" aria-label="Resultado da empresa">
        <h3 className={styles.blocoTitle}>Resultado da empresa</h3>
        <div className={styles.resultadosGrid}>
          <div
            className={`${styles.resultadoCard} ${styles.resultadoPrincipal} ${
              isLucroRecebido ? styles.destaqueLucro : styles.destaquePrejuizo
            }`}
          >
            <span className={styles.resultadoBadge}>Só caixa</span>
            <span className={styles.destaqueLabel}>
              Resultado só com recebido
              <HelpTip text={HELP.relatorio.resultadoSoRecebido} />
            </span>
            <span className={styles.resultadoValue}>{formatCurrency(resultadoRecebido)}</span>
            <span className={styles.destaqueHint}>
              {isLucroRecebido ? 'Lucro' : 'Prejuízo'} com o dinheiro que já entrou
            </span>
          </div>

          <div
            className={`${styles.resultadoCard} ${
              isLucroComAReceber ? styles.destaqueLucro : styles.destaquePrejuizo
            }`}
          >
            <span className={styles.resultadoBadgeMuted}>Com a receber</span>
            <span className={styles.destaqueLabel}>
              Resultado incluindo ainda a receber
              <HelpTip text={HELP.relatorio.resultadoComAReceber} />
            </span>
            <span className={styles.resultadoValue}>{formatCurrency(resultadoComAReceber)}</span>
            <span className={styles.destaqueHint}>
              {isLucroComAReceber ? 'Lucro' : 'Prejuízo'} se o saldo orçamentado também entrar
            </span>
          </div>
        </div>
      </div>

      <div className={styles.bloco}>
        <h3 className={styles.blocoTitle}>Saídas e custos</h3>
        <dl className={styles.contasGrid}>
          <div className={styles.conta}>
            <dt>
              Pago a funcionários
              <HelpTip text={HELP.relatorio.pagoFuncionarios} />
            </dt>
            <dd>{formatCurrency(pagoFuncionariosRegistado)}</dd>
            <span className={styles.contaHint}>Dinheiro efetivamente pago neste período</span>
          </div>
          <div className={styles.conta}>
            <dt>Custos de materiais</dt>
            <dd>{formatCurrency(resumoEmpresa?.gastosObras || 0)}</dd>
            <span className={styles.contaHint}>Gastos das obras no período</span>
          </div>
          <div className={styles.conta}>
            <dt>
              Diárias dos funcionários
              <HelpTip text={HELP.relatorio.custoDiarias} />
            </dt>
            <dd>{formatCurrency(resumoEmpresa?.custoFuncionarios || 0)}</dd>
            <span className={styles.contaHint}>Custo do trabalho feito — entra no resultado</span>
          </div>
          <div className={styles.conta}>
            <dt>Gastos da empresa</dt>
            <dd>{formatCurrency(resumoEmpresa?.gastosEmpresaPeriodo || 0)}</dd>
            <span className={styles.contaHint}>Despesas gerais pagas</span>
          </div>
          <div className={styles.conta}>
            <dt>Despesas no total</dt>
            <dd>{formatCurrency(resumoEmpresa?.despesasEmpresa || 0)}</dd>
            <span className={styles.contaHint}>Materiais + gastos da empresa</span>
          </div>
          {Math.abs(resumoEmpresa?.parteEmerson || 0) > 0.004 ? (
            <div className={styles.conta}>
              <dt>
                Parte Emerson (parcerias)
                <HelpTip text={HELP.relatorio.resultadoPeriodo} />
              </dt>
              <dd>{formatCurrency(resumoEmpresa.parteEmerson)}</dd>
              <span className={styles.contaHint}>Só Acertos concluídos</span>
            </div>
          ) : null}
        </dl>
      </div>

      <div className={styles.bloco}>
        <h3 className={styles.blocoTitle}>
          <span>Orçamentos e obras</span>
          <HelpTip text={HELP.orcamentosPeriodo.caixa} />
        </h3>
        <dl className={styles.contasGrid}>
          <div className={styles.conta}>
            <dt>Orçamentos feitos</dt>
            <dd>
              {orcamentosQtd} {orcamentosQtd === 1 ? 'obra' : 'obras'}
            </dd>
            <span className={styles.contaHint}>Registados neste período</span>
          </div>
          <div className={styles.conta}>
            <dt>Valor orçamentado</dt>
            <dd>{formatCurrency(orcamentosPeriodo?.valorOrcamentado || 0)}</dd>
          </div>
          {orcamentosPeriodo?.temExtras ? (
            <div className={styles.conta}>
              <dt>Valor atualizado (com extras)</dt>
              <dd>{formatCurrency(orcamentosPeriodo.valorAtualizado)}</dd>
            </div>
          ) : null}
          <div className={styles.conta}>
            <dt>Já recebido destas obras</dt>
            <dd>{formatCurrency(orcamentosPeriodo?.valorRecebido || 0)}</dd>
            <span className={styles.contaHint}>Pode incluir pagamentos de outros meses</span>
          </div>
        </dl>
      </div>

      {resumoEmpresa?.parceriaPendente > 0.004 ? (
        <p className={styles.nota} role="note">
          Há {formatCurrency(resumoEmpresa.parceriaPendente)} em recebimentos de parceria ainda
          sem Acerto — entram na movimentação, não no lucro.
        </p>
      ) : null}
    </section>
  );
}
