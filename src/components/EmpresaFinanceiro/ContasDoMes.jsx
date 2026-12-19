import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Badge from '../Badge/Badge';
import Button from '../Button/Button';
import { FormGroup, Input } from '../Form/Form';
import {
  addMonthsToYearMonth,
  formatYearMonth,
  getGastosDaProgramada,
  getYearMonth,
} from '../../utils/empresaFinanceiroCalculations';
import { getGastoEmpresaValor } from '../../utils/gastoEmpresaCalculations';
import {
  criarFavoritoAgua,
  criarFavoritoVodafone,
  encontrarContaPorNome,
  estadoFavoritoNoMes,
  isContaAgua,
  isContaVodafone,
  listCandidatosFavorito,
  listFavoritosContasMes,
  precisaValorAoPagar,
} from '../../utils/contasDoMes';
import { formatCurrency, getTodayISO } from '../../utils/formatters';
import styles from '../../pages/GastosEmpresa/GastosEmpresa.module.css';

export default function ContasDoMes({
  programadas = [],
  gastos = [],
  yearMonth,
  onYearMonthChange,
  onMarcarPago,
  onToggleFavorito,
  onCriarFavorito,
}) {
  const mes = yearMonth || getYearMonth();
  const [valores, setValores] = useState({});
  const favoritos = useMemo(() => listFavoritosContasMes(programadas), [programadas]);
  const candidatos = useMemo(() => listCandidatosFavorito(programadas), [programadas]);
  const temAgua = Boolean(encontrarContaPorNome(programadas, isContaAgua));
  const temVodafone = Boolean(encontrarContaPorNome(programadas, isContaVodafone));

  const anterior = addMonthsToYearMonth(mes, -1);
  const seguinte = addMonthsToYearMonth(mes, 1);

  const pagar = (programada) => {
    const variavel = precisaValorAoPagar(programada);
    const bruto = variavel ? valores[programada.id] : programada.valor;
    const parsed = Number(String(bruto ?? '').replace(',', '.'));
    if (variavel && (!Number.isFinite(parsed) || parsed <= 0)) {
      window.alert('Escreva o valor desta conta antes de marcar como pago.');
      return;
    }
    onMarcarPago(programada, {
      valor: Number.isFinite(parsed) ? parsed : programada.valor,
      mesReferencia: mes,
      data: getTodayISO(),
    });
    if (variavel) {
      setValores((atual) => ({ ...atual, [programada.id]: '' }));
    }
  };

  return (
    <section className={styles.configBlock} aria-labelledby="contas-mes-title">
      <div className={styles.agendaHeader}>
        <h2 id="contas-mes-title" className={styles.sectionTitle} style={{ margin: 0 }}>
          Contas do mês
        </h2>
        <nav className={styles.agendaNav} aria-label="Mês das contas">
          <button
            type="button"
            className={styles.agendaNavBtn}
            onClick={() => onYearMonthChange(anterior)}
            aria-label={`Ver ${formatYearMonth(anterior)}`}
          >
            <ChevronLeft size={18} />
          </button>
          <p className={styles.agendaNavAtual}>{formatYearMonth(mes)}</p>
          <button
            type="button"
            className={styles.agendaNavBtn}
            onClick={() => onYearMonthChange(seguinte)}
            aria-label={`Ver ${formatYearMonth(seguinte)}`}
          >
            <ChevronRight size={18} />
          </button>
        </nav>
      </div>

      <p className={styles.nota}>
        Favoritos guardados: parcelas das carrinhas, garagem e outras contas que marcar.
        Um clique marca como pago, como nas parcelas. Água e Vodafone pedem o valor da fatura.
        Impostos irregulares continuam manuais. Salários e recibos verdes ficam de fora.
      </p>

      <div className={styles.atalhos}>
        {!temAgua ? (
          <Button type="button" variant="secondary" size="sm" onClick={() => onCriarFavorito(criarFavoritoAgua())}>
            Guardar Água como favorita
          </Button>
        ) : null}
        {!temVodafone ? (
          <Button type="button" variant="secondary" size="sm" onClick={() => onCriarFavorito(criarFavoritoVodafone())}>
            Guardar Vodafone como favorita
          </Button>
        ) : null}
      </div>

      {favoritos.length === 0 ? (
        <p className={styles.meta}>Ainda não há contas favoritas neste mês.</p>
      ) : (
        <ul className={styles.compromissoList}>
          {favoritos.map((item) => {
            const pago = estadoFavoritoNoMes(item, { gastos, yearMonth: mes }) === 'pago';
            const variavel = precisaValorAoPagar(item);
            const pagamentoMes = getGastosDaProgramada(gastos, item.id).find((gasto) => {
              if (gasto.estado !== 'pago') return false;
              const ref = gasto.mesReferencia || String(gasto.dataPagamento || gasto.data || '').slice(0, 7);
              return ref === mes;
            });
            const valorMostrado = pago
              ? formatCurrency(pagamentoMes ? getGastoEmpresaValor(pagamentoMes) : item.valor)
              : variavel
                ? 'Valor a escrever'
                : formatCurrency(item.valor);
            return (
              <li key={item.id} className={styles.compromissoItem}>
                <div>
                  <strong>{item.titulo}</strong>
                  <span>
                    {valorMostrado}
                    {item.categoria ? ` · ${item.categoria}` : ''}
                  </span>
                  {variavel && !pago ? (
                    <FormGroup label="Valor da fatura">
                      <Input
                        inputMode="decimal"
                        value={valores[item.id] || ''}
                        onChange={(event) =>
                          setValores((atual) => ({ ...atual, [item.id]: event.target.value }))
                        }
                        placeholder="Escrever valor"
                        aria-label={`Valor de ${item.titulo}`}
                      />
                    </FormGroup>
                  ) : null}
                </div>
                <div className={styles.compromissoValor}>
                  <Badge variant={pago ? 'success' : 'warning'}>{pago ? 'Pago' : 'Por pagar'}</Badge>
                  {!pago ? (
                    <Button size="sm" onClick={() => pagar(item)}>
                      Marcar pago
                    </Button>
                  ) : null}
                  {item.natureza !== 'prestacao' && item.natureza !== 'aluguer' ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onToggleFavorito(item, false)}
                    >
                      Tirar dos favoritos
                    </Button>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {candidatos.length > 0 ? (
        <details className={styles.maisConsultas}>
          <summary>Marcar outras contas como favoritas</summary>
          <ul className={styles.linhas}>
            {candidatos.map((item) => (
              <li key={item.id} className={styles.linhaEstatica}>
                <span>
                  {item.titulo}
                  {item.valor ? ` · ${formatCurrency(item.valor)}` : ''}
                </span>
                <Button size="sm" variant="secondary" onClick={() => onToggleFavorito(item, true)}>
                  Guardar favorito
                </Button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
