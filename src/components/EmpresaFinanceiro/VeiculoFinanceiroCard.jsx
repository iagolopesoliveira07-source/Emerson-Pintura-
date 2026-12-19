import { Trash2 } from 'lucide-react';
import Badge from '../Badge/Badge';
import Button from '../Button/Button';
import {
  DESPESA_NATUREZA,
  getCoberturaMeses,
  getEquivalenteMensal,
  getNaturezaGasto,
  getSeguroFim,
  getTotalRestanteParcelas,
  isCategoriaCombustivel,
  isCategoriaManutencao,
  isCategoriaViaVerde,
  isViaVerdeGeralSemLinhas,
  valorContadoNoVeiculo,
} from '../../utils/empresaFinanceiroCalculations';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { getVeiculoCombustivelLabel } from '../../utils/empresaIvaRules';
import styles from '../../pages/GastosEmpresa/GastosEmpresa.module.css';

function tipoGasto(gasto) {
  if (isCategoriaViaVerde(gasto?.categoria)) return 'Via Verde';
  if (isCategoriaCombustivel(gasto?.categoria)) return 'Abastecimento';
  if (isCategoriaManutencao(gasto?.categoria)) return 'Manutenção';
  const natureza = getNaturezaGasto(gasto);
  if (natureza === DESPESA_NATUREZA.SEGURO) return 'Seguro';
  if (natureza === DESPESA_NATUREZA.PRESTACAO) return 'Prestação';
  return gasto?.categoria || 'Outro';
}

function periodoSeguro(seguro) {
  if (!seguro) return '';
  const inicio = seguro.dataInicio ? formatDate(seguro.dataInicio) : '';
  const fim = getSeguroFim(seguro) ? formatDate(getSeguroFim(seguro)) : '';
  if (inicio && fim) return `${inicio} — ${fim}`;
  if (fim) return `Até ${fim}`;
  if (inicio) return `Desde ${inicio}`;
  return 'Validade não informada';
}

function mesesEntreDatas(inicio, fim) {
  if (!inicio || !fim) return null;
  const [anoInicio, mesInicio, diaInicio] = String(inicio).slice(0, 10).split('-').map(Number);
  const [anoFim, mesFim, diaFim] = String(fim).slice(0, 10).split('-').map(Number);
  if (![anoInicio, mesInicio, diaInicio, anoFim, mesFim, diaFim].every(Number.isFinite)) return null;

  const diaSeguinte = new Date(anoFim, mesFim - 1, diaFim + 1);
  const fimExclusivo = diaSeguinte.getDate() === diaInicio;
  const anoAlvo = fimExclusivo ? diaSeguinte.getFullYear() : anoFim;
  const mesAlvo = fimExclusivo ? diaSeguinte.getMonth() + 1 : mesFim;
  const diaAlvo = fimExclusivo ? diaSeguinte.getDate() : diaFim;
  let meses = (anoAlvo - anoInicio) * 12 + (mesAlvo - mesInicio);
  if (diaAlvo < diaInicio) meses -= 1;
  return meses >= 1 ? meses : null;
}

function mesesSeguro(seguro) {
  const cobertura = getCoberturaMeses(seguro);
  if (cobertura) return cobertura;
  return mesesEntreDatas(seguro?.dataInicio, getSeguroFim(seguro));
}

export default function VeiculoFinanceiroCard({
  veiculo,
  custos,
  veiculos = [],
  onCombustivel,
  onManutencao,
  onSeguro,
  onFinanciamento,
  onOutro,
  onHistorico,
  onEditar,
  onApagar,
}) {
  const prestacao = custos.prestacaoProgramada;
  const seguro = custos.seguroProgramado;
  const mesesCoberturaSeguro = seguro ? mesesSeguro(seguro) : null;
  const seguroMensal = seguro ? getEquivalenteMensal(seguro.valor, mesesCoberturaSeguro) : null;
  const compraAPronto = /pronto/i.test(veiculo.notas || '');
  const identidade = [
    veiculo.matricula,
    getVeiculoCombustivelLabel(veiculo.combustivel),
    veiculo.modelo,
  ].filter(Boolean);
  const lancamentos = [...(custos.historico || [])]
    .filter((item) => item && item.estado !== 'previsto')
    .sort((a, b) =>
      String(b.data || b.dataPagamento || '').localeCompare(String(a.data || a.dataPagamento || ''))
    );

  return (
    <article className={styles.veiculoPainel}>
      <header className={styles.veiculoIdentidade}>
        <div>
          <h3>{veiculo.nome}</h3>
          {identidade.length > 0 ? <p className={styles.veiculoMeta}>{identidade.join(' · ')}</p> : null}
          {veiculo.propriedadeEmpresa === false ? (
            <p className={styles.cardNota}>
              Uso da empresa. Não está em nome da empresa; a empresa paga combustível, manutenção e Via Verde.
            </p>
          ) : null}
        </div>
        {veiculo.propriedadeEmpresa === false ? (
          <Badge variant="warning">Uso da empresa</Badge>
        ) : (
          <Badge variant="default">Da empresa</Badge>
        )}
      </header>

      <div className={styles.veiculoBlocos}>
        <section className={styles.veiculoBloco}>
          <h4>Seguro</h4>
          {seguro ? (
            <>
              {seguroMensal != null ? (
                <p className={styles.veiculoValor}>
                  {formatCurrency(seguroMensal)} <span>/ mês</span>
                </p>
              ) : (
                <p className={styles.veiculoValor}>{formatCurrency(seguro.valor)}</p>
              )}
              <p className={styles.veiculoMeta}>Total pago {formatCurrency(seguro.valor)}</p>
              <p className={styles.veiculoMeta}>{periodoSeguro(seguro)}</p>
              {seguro.observacao ? <p className={styles.cardNota}>{seguro.observacao}</p> : null}
            </>
          ) : (
            <p className={styles.veiculoMeta}>Não registado</p>
          )}
        </section>

        <section className={styles.veiculoBloco}>
          <h4>Financiamento</h4>
          {prestacao ? (
            <>
              <p className={styles.veiculoValor}>{formatCurrency(prestacao.valor)} <span>/ mês</span></p>
              <p className={styles.veiculoMeta}>
                {prestacao.parcelasRestantes == null || prestacao.parcelasRestantes === ''
                  ? 'Parcelas não informadas'
                  : `${prestacao.parcelasRestantes} parcelas restantes`}
              </p>
              <p className={styles.veiculoMeta}>
                Falta {formatCurrency(getTotalRestanteParcelas(prestacao))}
                {prestacao.ivaDeduzido === false ? ' · IVA não deduzido' : ''}
              </p>
            </>
          ) : compraAPronto ? (
            <p className={styles.veiculoMeta}>Paga a pronto</p>
          ) : (
            <p className={styles.veiculoMeta}>Sem financiamento</p>
          )}
        </section>

        <section className={`${styles.veiculoBloco} ${styles.veiculoBlocoGastos}`}>
          <h4>Gastos deste mês</h4>
          {lancamentos.length === 0 ? (
            <p className={styles.veiculoMeta}>Sem lançamentos neste mês.</p>
          ) : (
            <ul className={styles.veiculoLancamentos}>
              {lancamentos.map((gasto) => {
                const tipo = tipoGasto(gasto);
                const descricao = String(gasto.descricao || '').trim();
                const parteGeral = isViaVerdeGeralSemLinhas(gasto);
                const detalhe = parteGeral
                  ? 'Parte da Via Verde'
                  : descricao && descricao !== tipo
                    ? descricao
                    : '';
                return (
                  <li key={gasto.id} className={styles.veiculoLancamento}>
                    <span>{formatDate(gasto.data || gasto.dataPagamento)}</span>
                    <span>
                      <strong>{tipo}</strong>
                      {detalhe ? <small> · {detalhe}</small> : null}
                    </span>
                    <strong>{formatCurrency(valorContadoNoVeiculo(gasto, veiculo, veiculos))}</strong>
                  </li>
                );
              })}
            </ul>
          )}
          <ul className={styles.veiculoResumo}>
            <li><span>Abastecimento</span><strong>{formatCurrency(custos.combustivel || 0)}</strong></li>
            <li><span>Manutenção</span><strong>{formatCurrency(custos.manutencao || 0)}</strong></li>
            <li><span>Via Verde</span><strong>{formatCurrency(custos.viaVerde || 0)}</strong></li>
            <li><span>Seguro</span><strong>{formatCurrency(custos.seguros || 0)}</strong></li>
            <li><span>Prestação</span><strong>{formatCurrency(custos.prestacoes || 0)}</strong></li>
            <li><span>Outros</span><strong>{formatCurrency(custos.outros || 0)}</strong></li>
            <li className={styles.veiculoTotal}>
              <span>Total no período</span>
              <strong>{formatCurrency(custos.total || 0)}</strong>
            </li>
            <li className={styles.fixoPago}>
              <span>Fixo já pago</span>
              <strong>{formatCurrency(custos.fixoPago || 0)}</strong>
            </li>
            {custos.fixoPrevisto ? (
              <li className={styles.fixoPrevisto}>
                <span>Fixo só previsto</span>
                <strong>{formatCurrency(custos.fixoPrevisto)}</strong>
              </li>
            ) : null}
          </ul>
        </section>
      </div>

      {veiculo.regraFiscal === 'nao_recuperavel' ? (
        <p className={styles.cardNota}>IVA não recuperado pela empresa.</p>
      ) : null}
      {veiculo.observacaoFiscal ? <p className={styles.cardNota}>{veiculo.observacaoFiscal}</p> : null}
      {veiculo.notas && !compraAPronto ? <p className={styles.cardNota}>{veiculo.notas}</p> : null}

      <div className={styles.veiculoActions}>
        <Button size="sm" onClick={onCombustivel}>Abastecimento</Button>
        <Button variant="secondary" size="sm" onClick={onManutencao}>Manutenção</Button>
        {onSeguro ? (
          <Button variant="secondary" size="sm" onClick={onSeguro}>
            {seguro ? 'Seguro' : 'Registar seguro'}
          </Button>
        ) : null}
        {onFinanciamento ? (
          <Button variant="secondary" size="sm" onClick={onFinanciamento}>
            {prestacao ? 'Financiamento' : 'Registar financiamento'}
          </Button>
        ) : null}
        <Button variant="secondary" size="sm" onClick={onOutro}>Outro gasto</Button>
        <Button variant="secondary" size="sm" onClick={onHistorico}>Histórico</Button>
        <Button variant="secondary" size="sm" onClick={onEditar}>Editar</Button>
        {onApagar ? (
          <Button
            variant="danger"
            size="sm"
            icon={Trash2}
            onClick={onApagar}
            aria-label={`Apagar veículo ${veiculo.nome}`}
            title="Apagar veículo"
          >
            Apagar
          </Button>
        ) : null}
      </div>
    </article>
  );
}
