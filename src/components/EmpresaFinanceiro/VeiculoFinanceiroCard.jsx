import { Trash2 } from 'lucide-react';
import Badge from '../Badge/Badge';
import Button from '../Button/Button';
import {
  formatPeriodicidadeVisivel,
  getSeguroFim,
  getTotalRestanteParcelas,
  VALOR_RECUPERAR_STATUS,
  formatYearMonth,
} from '../../utils/empresaFinanceiroCalculations';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { HELP } from '../../utils/helpTexts';
import { HelpLabel } from '../HelpTip/HelpTip';
import { getVeiculoCombustivelLabel } from '../../utils/empresaIvaRules';
import styles from '../../pages/GastosEmpresa/GastosEmpresa.module.css';

function Field({ label, value, emphasize = false }) {
  if (value == null || value === '') return null;
  return (
    <div className={`${styles.fieldRow} ${emphasize ? styles.fieldEmphasize : ''}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default function VeiculoFinanceiroCard({
  veiculo,
  custos,
  valoresRecuperar = [],
  onCombustivel,
  onManutencao,
  onSeguro,
  onFinanciamento,
  onOutro,
  onHistorico,
  onEditar,
  onApagar,
  onMarcarRecuperado,
}) {
  const prestacao = custos.prestacaoProgramada;
  const seguro = custos.seguroProgramado;
  const compraAPronto = /pronto/i.test(veiculo.notas || '');
  const pendentes = valoresRecuperar.filter((item) => item.status !== VALOR_RECUPERAR_STATUS.RECEBIDO);

  return (
    <article className={styles.infoCard}>
      <div className={styles.infoCardHeader}>
        <h3>{veiculo.nome}</h3>
        <div className={styles.infoCardHeaderMeta}>
          {veiculo.propriedadeEmpresa === false ? (
            <Badge variant="warning">Uso da empresa</Badge>
          ) : (
            <Badge variant="default">Da empresa</Badge>
          )}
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
      </div>
      {veiculo.modelo ? <Field label="Modelo" value={veiculo.modelo} /> : null}
      {getVeiculoCombustivelLabel(veiculo.combustivel) ? (
        <Field label="Combustível" value={getVeiculoCombustivelLabel(veiculo.combustivel)} />
      ) : null}
      {veiculo.regraFiscal === 'nao_recuperavel' ? (
        <Field label="IVA" value="Não recuperado pela empresa" />
      ) : null}
      {veiculo.observacaoFiscal ? <p className={styles.cardNota}>{veiculo.observacaoFiscal}</p> : null}
      {veiculo.propriedadeEmpresa === false ? (
        <p className={styles.cardNota}>
          Veículo não está em nome da empresa. É utilizado pela empresa, que paga combustível, manutenção e Via Verde.
        </p>
      ) : null}
      {compraAPronto ? <Field label="Compra" value="Paga a pronto" /> : null}
      {!prestacao && veiculo.propriedadeEmpresa !== false && !compraAPronto ? (
        <Field label="Prestação" value="Não tem" />
      ) : null}

      {prestacao ? (
        <>
          <Field label="Prestação mensal" value={formatCurrency(prestacao.valor)} emphasize />
          <Field
            label="Parcelas restantes"
            value={
              prestacao.parcelasRestantes == null || prestacao.parcelasRestantes === ''
                ? 'Não informado'
                : String(prestacao.parcelasRestantes)
            }
            emphasize
          />
          {prestacao.ivaDeduzido === false ? <Field label="IVA" value="Não deduzido" /> : null}
          <Field label="Valor restante das parcelas" value={formatCurrency(getTotalRestanteParcelas(prestacao))} />
        </>
      ) : null}

      {seguro ? (
        <>
          <Field label="Seguro" value={formatCurrency(seguro.valor)} emphasize />
          <Field label="Tipo" value={formatPeriodicidadeVisivel(seguro)} />
          {seguro.dataInicio ? <Field label="Pagamento" value={formatDate(seguro.dataInicio)} /> : null}
          {seguro.duracaoMeses ? (
            <Field
              label="Cobertura informada"
              value={`${seguro.duracaoMeses} ${seguro.duracaoMeses === 1 ? 'mês' : 'meses'}`}
            />
          ) : null}
          <Field
            label="Validade do seguro"
            value={getSeguroFim(seguro) ? formatDate(getSeguroFim(seguro)) : 'Não informada'}
          />
          {seguro.observacao ? <p className={styles.cardNota}>{seguro.observacao}</p> : null}
        </>
      ) : (
        <Field label="Validade do seguro" value="Não registada" />
      )}

      {pendentes.map((item) => (
        <div key={item.id} className={styles.recuperarBox}>
          <Field label="IVA a recuperar" value={formatCurrency(item.valor)} emphasize />
          <Field label="Previsão" value={formatYearMonth(item.previsaoMes)} />
          <Field label="Estado" value="Pendente — ainda não foi recebido" />
          {item.observacao ? <p className={styles.cardNota}>{item.observacao}</p> : null}
          {onMarcarRecuperado ? (
            <Button size="sm" onClick={() => onMarcarRecuperado(item)}>
              Marcar recebido
            </Button>
          ) : null}
        </div>
      ))}

      {veiculo.notas && !compraAPronto ? <p className={styles.cardNota}>{veiculo.notas}</p> : null}

      <ul className={styles.veiculoCustos}>
        <li>
          <HelpLabel text={HELP.gasto.combustivel}>Abastecimento</HelpLabel>
          <strong>{formatCurrency(custos.combustivel || 0)}</strong>
        </li>
        <li><span>Manutenção</span><strong>{formatCurrency(custos.manutencao || 0)}</strong></li>
        <li>
          <HelpLabel text={HELP.viatura.viaVerde}>Via Verde</HelpLabel>
          <strong>{formatCurrency(custos.viaVerde || 0)}</strong>
        </li>
        {custos.seguros > 0 ? (
          <li><span>Seguro</span><strong>{formatCurrency(custos.seguros)}</strong></li>
        ) : null}
        {custos.prestacoes > 0 ? (
          <li><span>Prestação</span><strong>{formatCurrency(custos.prestacoes)}</strong></li>
        ) : null}
        {custos.outros > 0 ? (
          <li><span>Outros</span><strong>{formatCurrency(custos.outros)}</strong></li>
        ) : null}
        <li className={styles.veiculoTotal}>
          <span>Total no período</span>
          <strong>{formatCurrency(custos.total || 0)}</strong>
        </li>
      </ul>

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
      </div>
    </article>
  );
}
