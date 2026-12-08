import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Pencil, Trash2, FileText } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import PageHeader from '../../components/PageHeader/PageHeader';
import Button from '../../components/Button/Button';
import Card from '../../components/Card/Card';
import Table from '../../components/Table/Table';
import PagamentoFormModal from '../../components/PagamentoForm/PagamentoFormModal';
import ComprovativoPagamentoModal from '../../components/ComprovativoPagamento/ComprovativoPagamentoModal';
import ConfirmDialog from '../../components/ConfirmDialog/ConfirmDialog';
import confirmStyles from '../../components/ConfirmDialog/ConfirmDialog.module.css';
import { formToPagamentoPayload, buildPagamentoUpdate } from '../../utils/pagamentoForm';
import {
  getValorRecebidoPagamento,
  isPagamentoRecebidoVisivel,
  RECEBIMENTO_STATUS,
} from '../../utils/debtCalculations';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { HELP } from '../../utils/helpTexts';
import { buildOrcamentosPeriodoResumo } from '../../utils/orcamentosPeriodo';
import { buildResultadoInternoEmpresa } from '../../utils/resultadoInternoEmpresa';
import shared from '../shared.module.css';
import PeriodFilter from '../../components/PeriodFilter/PeriodFilter';
import { usePeriodFilter } from '../../hooks/usePeriodFilter';
import { filterByPeriod } from '../../utils/periodFilter';
import styles from './Pagamentos.module.css';
import HelpTip from '../../components/HelpTip/HelpTip';

function findFechamentoForPagamento(pagamento, fechamentosPagamento = []) {
  if (!pagamento || pagamento.tipo !== 'Pagamento a funcionário') return null;
  if (pagamento.fechamentoPagamentoId) {
    const byId = fechamentosPagamento.find((item) => item.id === pagamento.fechamentoPagamentoId);
    if (byId) return byId;
  }
  return fechamentosPagamento.find((item) => item.pagamentoId === pagamento.id) || null;
}

export default function Pagamentos() {
  const [searchParams] = useSearchParams();
  const {
    pagamentos,
    obras,
    gastos = [],
    gastosEmpresa = [],
    diarias = [],
    funcionarios = [],
    fechamentosPagamento = [],
    configuracoes,
    addPagamento,
    updatePagamento,
    deletePagamento,
    corrigirComprovativoPagamento,
  } = useApp();
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selected, setSelected] = useState(null);
  const [comprovativoFechamento, setComprovativoFechamento] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [pesquisa, setPesquisa] = useState('');
  const period = usePeriodFilter();

  useEffect(() => {
    if (searchParams.get('nova') === 'true') setCreateOpen(true);
  }, [searchParams]);

  const visiblePagamentos = useMemo(() => {
    const byPeriod = filterByPeriod(
      pagamentos.filter(isPagamentoRecebidoVisivel),
      period.range
    );

    const termo = pesquisa.trim().toLowerCase();
    const searched = termo
      ? byPeriod.filter((p) => {
          const pessoa = (p.pessoaRelacionada || '').toLowerCase();
          const descricao = (p.descricao || '').toLowerCase();
          const tipo = (p.tipo || '').toLowerCase();
          const valor = String(p.valor ?? '');
          return (
            pessoa.includes(termo) ||
            descricao.includes(termo) ||
            tipo.includes(termo) ||
            valor.includes(termo)
          );
        })
      : byPeriod;

    return [...searched].sort(
      (a, b) => new Date(b.data || b.dataVencimento || b.createdAt) - new Date(a.data || a.dataVencimento || a.createdAt)
    );
  }, [pagamentos, period.range, pesquisa]);

  const comprovativoLive = useMemo(() => {
    if (!comprovativoFechamento?.id) return comprovativoFechamento;
    return (
      fechamentosPagamento.find((item) => item.id === comprovativoFechamento.id) ||
      comprovativoFechamento
    );
  }, [comprovativoFechamento, fechamentosPagamento]);

  const comprovativoValorDiaria = useMemo(() => {
    if (!comprovativoLive) return null;
    const funcionario = funcionarios.find(
      (item) =>
        item.id === comprovativoLive.funcionarioId ||
        item.nome === comprovativoLive.funcionarioNome
    );
    return funcionario?.valorDiaria ?? null;
  }, [comprovativoLive, funcionarios]);

  const recebimentos = visiblePagamentos.filter((p) => p.tipo === 'Recebimento de cliente');
  const pagamentosSaida = visiblePagamentos.filter((p) => p.tipo !== 'Recebimento de cliente');
  const totalRecebido = recebimentos.reduce((sum, p) => sum + getValorRecebidoPagamento(p), 0);
  const totalPago = pagamentosSaida.reduce((sum, p) => sum + (p.valor || 0), 0);

  const resumoEmpresa = useMemo(() => {
    try {
      return buildResultadoInternoEmpresa({
        obras,
        gastos,
        gastosEmpresa,
        diarias,
        pagamentos,
        funcionarios,
        range: period.range,
      });
    } catch (err) {
      console.error('[pagamentos] Falha ao calcular o resumo da empresa', err);
      return {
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
    }
  }, [obras, gastos, gastosEmpresa, diarias, pagamentos, funcionarios, period.range]);

  const pagoFuncionariosRegistado = useMemo(() => {
    return filterByPeriod(
      (pagamentos || []).filter((p) => p && p.tipo === 'Pagamento a funcionário'),
      period.range
    ).reduce((sum, p) => sum + (Number(p.valor) || 0), 0);
  }, [pagamentos, period.range]);

  const orcamentosPeriodo = useMemo(() => {
    try {
      return buildOrcamentosPeriodoResumo({
        obras,
        pagamentos,
        range: period.range,
      });
    } catch (err) {
      console.error('[pagamentos] Falha ao calcular orçamentos do período', err);
      return {
        quantidade: 0,
        valorOrcamentado: 0,
        valorAtualizado: 0,
        valorRecebido: 0,
        valorAReceber: 0,
        temExtras: false,
      };
    }
  }, [obras, pagamentos, period.range]);

  const showSuccess = (message) => {
    setSuccessMessage(message);
    setTimeout(() => setSuccessMessage(''), 4000);
  };

  const handleCreate = (form) => {
    const payload = formToPagamentoPayload(form);
    addPagamento({
      ...payload,
      status:
        payload.tipo === 'Recebimento de cliente' ? RECEBIMENTO_STATUS.PAGO : undefined,
      valorRecebido:
        payload.tipo === 'Recebimento de cliente' ? payload.valor : undefined,
      historicoPagamentos: [],
    });
    setCreateOpen(false);
    showSuccess('Pagamento registado com sucesso.');
  };

  const handleEdit = (form) => {
    const payload = formToPagamentoPayload(form);
    updatePagamento(
      buildPagamentoUpdate(selected, {
        ...form,
        valor: payload.valor,
      })
    );
    setEditOpen(false);
    setSelected(null);
    showSuccess('Pagamento atualizado com sucesso.');
  };

  const handleDelete = () => {
    deletePagamento(selected.id);
    setDeleteOpen(false);
    setSelected(null);
    showSuccess('Pagamento excluído com sucesso.');
  };

  const columns = [
    {
      key: 'data',
      label: 'Data',
      render: (r) => (r.data ? formatDate(r.data) : '—'),
    },
    { key: 'tipo', label: 'Tipo' },
    { key: 'descricao', label: 'Descrição' },
    { key: 'pessoa', label: 'Pessoa/Empresa', render: (r) => r.pessoaRelacionada || '—' },
    { key: 'metodo', label: 'Método', render: (r) => r.metodoPagamento || '—' },
    {
      key: 'valor',
      label: 'Valor',
      align: 'right',
      render: (r) =>
        formatCurrency(
          r.tipo === 'Recebimento de cliente' ? getValorRecebidoPagamento(r) : r.valor
        ),
    },
    {
      key: 'acoes',
      label: 'Ações',
      align: 'right',
      render: (r) => {
        const fechamento = findFechamentoForPagamento(r, fechamentosPagamento);
        return (
          <div className={shared.tableActions}>
            {fechamento ? (
              <Button
                variant="secondary"
                size="sm"
                icon={FileText}
                onClick={() => setComprovativoFechamento(fechamento)}
              >
                Reabrir comprovativo
              </Button>
            ) : null}
            <Button
              variant="secondary"
              size="sm"
              icon={Pencil}
              onClick={() => {
                setSelected(r);
                setEditOpen(true);
              }}
            />
            <Button
              variant="danger"
              size="sm"
              icon={Trash2}
              onClick={() => {
                setSelected(r);
                setDeleteOpen(true);
              }}
            />
          </div>
        );
      },
    },
  ];

  return (
    <div className={shared.page}>
      <PageHeader
        title="Pagamentos"
        subtitle="Registar recebimentos e pagamentos"
        actions={<Button icon={Plus} onClick={() => setCreateOpen(true)}>Novo registo</Button>}
      />

      {successMessage && (
        <div className={shared.successBanner} role="status">
          {successMessage}
        </div>
      )}

      <div className={shared.statsRow}>
        <Card title="Total recebido" value={formatCurrency(totalRecebido)} iconColor="green" help={HELP.recebimento.recebido} />
        <Card title="Total pago" value={formatCurrency(totalPago)} iconColor="red" />
        <Card title="Saldo" value={formatCurrency(totalRecebido - totalPago)} iconColor="blue" />
      </div>

      <div className={shared.filters}>
        <input
          className={shared.filterInput}
          placeholder="Pesquisar funcionário, descrição ou valor..."
          value={pesquisa}
          onChange={(e) => setPesquisa(e.target.value)}
        />
      </div>

      <PeriodFilter
        preset={period.preset}
        onPresetChange={period.setPreset}
        customInicio={period.customInicio}
        customFim={period.customFim}
        onCustomInicioChange={period.setCustomInicio}
        onCustomFimChange={period.setCustomFim}
        label={period.label}
      />

      <section className={styles.resumoEmpresa} aria-labelledby="resumo-empresa-title">
        <div className={styles.resumoHeader}>
          <h2 id="resumo-empresa-title" className={styles.resumoTitle}>
            Resumo financeiro da empresa
          </h2>
          <p className={styles.resumoLead}>
            Visão de toda a empresa no período: dinheiro recebido, pago a funcionários e despesas.
            O resultado usa a mesma lógica dos resumos por obra e dos Relatórios.
          </p>
        </div>
        <div className={shared.statsRow}>
          <Card
            title="Dinheiro recebido"
            value={formatCurrency(resumoEmpresa.entradasReais)}
            subtitle="Entradas reais de clientes no período"
            iconColor="green"
            help={HELP.recebimento.recebido}
          />
          <Card
            title="Pago a funcionários"
            value={formatCurrency(pagoFuncionariosRegistado)}
            subtitle={`Custo em diárias (lucro): ${formatCurrency(resumoEmpresa.custoFuncionarios)}`}
            iconColor="purple"
            help={HELP.relatorio.totalDiarias}
          />
          <Card
            title="Despesas da empresa"
            value={formatCurrency(resumoEmpresa.despesasEmpresa)}
            subtitle="Gastos de obras e da empresa"
            iconColor="orange"
          />
          {Math.abs(resumoEmpresa.parteEmerson) > 0.004 ? (
            <Card
              title="Parte Emerson (parcerias)"
              value={formatCurrency(resumoEmpresa.parteEmerson)}
              subtitle="Só Acertos concluídos"
              iconColor="cyan"
              help={HELP.relatorio.resultadoPeriodo}
            />
          ) : null}
          <Card
            title={resumoEmpresa.isLucro ? 'Lucro' : 'Prejuízo'}
            value={formatCurrency(resumoEmpresa.resultadoInterno)}
            subtitle={
              resumoEmpresa.isLucro
                ? 'Resultado interno da empresa'
                : 'Resultado interno negativo'
            }
            iconColor={resumoEmpresa.isLucro ? 'green' : 'red'}
            help={HELP.relatorio.resultadoPeriodo}
            className={resumoEmpresa.isLucro ? styles.lucroCard : styles.prejuizoCard}
          />
        </div>
        {resumoEmpresa.parceriaPendente > 0.004 ? (
          <p className={styles.resumoNota} role="note">
            Há {formatCurrency(resumoEmpresa.parceriaPendente)} em recebimentos de parceria ainda
            sem Acerto — entram na movimentação, não no lucro.
          </p>
        ) : null}

        <aside className={styles.orcamentosBox} aria-labelledby="orcamentos-periodo-title">
          <div className={styles.orcamentosHeader}>
            <h3 id="orcamentos-periodo-title" className={styles.orcamentosTitle}>
              <span>Orçamentos e obras do período</span>
              <HelpTip text={HELP.orcamentosPeriodo.caixa} />
            </h3>
            <p className={styles.orcamentosLead}>
              Trabalho contratado neste período — independente de quando o pagamento entra.
            </p>
          </div>
          <dl className={styles.orcamentosGrid}>
            <div className={styles.orcamentosItem}>
              <dt>Orçamentos feitos</dt>
              <dd>
                {orcamentosPeriodo.quantidade}{' '}
                {orcamentosPeriodo.quantidade === 1 ? 'obra' : 'obras'}
              </dd>
            </div>
            <div className={styles.orcamentosItem}>
              <dt>Valor orçamentado</dt>
              <dd>{formatCurrency(orcamentosPeriodo.valorOrcamentado)}</dd>
            </div>
            {orcamentosPeriodo.temExtras ? (
              <div className={styles.orcamentosItem}>
                <dt>Valor atualizado (com extras)</dt>
                <dd>{formatCurrency(orcamentosPeriodo.valorAtualizado)}</dd>
              </div>
            ) : null}
            <div className={styles.orcamentosItem}>
              <dt>Já recebido destas obras</dt>
              <dd>{formatCurrency(orcamentosPeriodo.valorRecebido)}</dd>
            </div>
            <div className={`${styles.orcamentosItem} ${styles.orcamentosHighlight}`}>
              <dt>Ainda a receber</dt>
              <dd>{formatCurrency(orcamentosPeriodo.valorAReceber)}</dd>
            </div>
          </dl>
        </aside>

        <aside className={styles.todasContasBox} aria-labelledby="todas-contas-title">
          <div className={styles.orcamentosHeader}>
            <h3 id="todas-contas-title" className={styles.orcamentosTitle}>
              <span>Todas as contas do período</span>
              <HelpTip text={HELP.todasContasPeriodo.caixa} />
            </h3>
            <p className={styles.orcamentosLead}>
              Totais juntos no período selecionado — custos, orçamentos, recebido e a receber.
            </p>
          </div>
          <dl className={styles.orcamentosGrid}>
            <div className={styles.orcamentosItem}>
              <dt>Custos de materiais</dt>
              <dd>{formatCurrency(resumoEmpresa.gastosObras)}</dd>
            </div>
            <div className={styles.orcamentosItem}>
              <dt>Diárias dos funcionários</dt>
              <dd>{formatCurrency(resumoEmpresa.custoFuncionarios)}</dd>
            </div>
            <div className={styles.orcamentosItem}>
              <dt>Gastos da empresa</dt>
              <dd>{formatCurrency(resumoEmpresa.gastosEmpresaPeriodo)}</dd>
            </div>
            <div className={styles.orcamentosItem}>
              <dt>Orçamentos feitos</dt>
              <dd>{formatCurrency(orcamentosPeriodo.valorOrcamentado)}</dd>
            </div>
            <div className={styles.orcamentosItem}>
              <dt>Dinheiro recebido</dt>
              <dd>{formatCurrency(resumoEmpresa.entradasReais)}</dd>
            </div>
            <div className={`${styles.orcamentosItem} ${styles.orcamentosHighlight}`}>
              <dt>Ainda a receber</dt>
              <dd>{formatCurrency(orcamentosPeriodo.valorAReceber)}</dd>
            </div>
          </dl>
        </aside>
      </section>

      <div className={shared.tableScroll}>
        <Table
          columns={columns}
          data={visiblePagamentos}
          emptyMessage={
            period.preset === 'todos' && !pesquisa
              ? 'Nenhum pagamento registado.'
              : 'Nenhum pagamento neste período.'
          }
        />
      </div>

      <PagamentoFormModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        obras={obras}
        onSubmit={handleCreate}
      />

      <PagamentoFormModal
        isOpen={editOpen}
        onClose={() => {
          setEditOpen(false);
          setSelected(null);
        }}
        mode="edit"
        pagamento={selected}
        obras={obras}
        onSubmit={handleEdit}
      />

      <ComprovativoPagamentoModal
        isOpen={Boolean(comprovativoLive)}
        onClose={() => setComprovativoFechamento(null)}
        fechamento={comprovativoLive}
        diarias={diarias}
        empresaNome={configuracoes?.nomeEmpresa || 'Emerson Pinturas'}
        funcionarioValorDiaria={comprovativoValorDiaria}
        onCorrigir={(snapshot, observacao) => {
          if (!comprovativoLive?.id) return;
          const result = corrigirComprovativoPagamento(comprovativoLive.id, { snapshot, observacao });
          if (result?.error) return;
          if (result?.fechamento) setComprovativoFechamento(result.fechamento);
          showSuccess('Pagamento corrigido. O comprovativo original foi preservado.');
        }}
      />

      {selected && (
        <ConfirmDialog
          isOpen={deleteOpen}
          onClose={() => {
            setDeleteOpen(false);
            setSelected(null);
          }}
          onConfirm={handleDelete}
          title="Excluir pagamento?"
          cancelLabel="Cancelar"
          confirmLabel="Excluir pagamento"
        >
          <p className={confirmStyles.message}>
            Tem certeza que deseja excluir este pagamento? Os valores da obra e de Devedores serão recalculados.
          </p>
          <div className={confirmStyles.details}>
            {[
              ['Tipo', selected.tipo],
              ['Descrição', selected.descricao],
              [
                'Valor',
                formatCurrency(
                  selected.tipo === 'Recebimento de cliente'
                    ? getValorRecebidoPagamento(selected)
                    : selected.valor
                ),
              ],
            ].map(([label, value]) => (
              <div key={label} className={confirmStyles.detailRow}>
                <span className={confirmStyles.detailLabel}>{label}:</span>
                <span className={confirmStyles.detailValue}>{value}</span>
              </div>
            ))}
          </div>
        </ConfirmDialog>
      )}
    </div>
  );
}
