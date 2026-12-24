import Button from '../Button/Button';
import Table from '../Table/Table';
import Badge from '../Badge/Badge';
import {
  getGastoEmpresaDisplayEstado,
  getGastoEmpresaEstadoLabel,
  getGastoEmpresaValor,
} from '../../utils/gastoEmpresaCalculations';
import {
  isCategoriaCarregamento,
  isCategoriaCombustivel,
  isCombustivelGeral,
} from '../../utils/empresaFinanceiroCalculations';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { Pencil, Trash2 } from 'lucide-react';
import shared from '../../pages/shared.module.css';
import styles from '../../pages/GastosEmpresa/GastosEmpresa.module.css';

export function isGastoCombustivel(gasto) {
  return isCategoriaCombustivel(gasto?.categoria) || isCategoriaCarregamento(gasto?.categoria);
}

export default function CombustivelSecao({
  gastos = [],
  onNovo,
  onEditar,
  onApagar,
}) {
  const lista = [...(gastos || [])]
    .filter(isGastoCombustivel)
    .sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));

  const total = lista
    .filter((item) => item.estado !== 'previsto')
    .reduce((sum, item) => sum + getGastoEmpresaValor(item), 0);

  return (
    <section className={styles.configBlock} aria-labelledby="combustivel-title">
      <div className={shared.sectionHeader}>
        <h2 id="combustivel-title" className={styles.sectionTitle} style={{ margin: 0 }}>
          Combustível
        </h2>
        <Button size="sm" onClick={onNovo}>
          Novo abastecimento
        </Button>
      </div>
      <p className={styles.nota}>
        Escolha a carrinha, ou deixe Geral se o abastecimento não for de uma.
        O valor aparece na aba Veículos. Geral reparte-se como a Via Verde.
      </p>
      <p className={styles.nota}>Total de combustível: {formatCurrency(total)}</p>
      <div className={shared.tableScroll}>
        <Table
          columns={[
            { key: 'data', label: 'Data', nowrap: true, render: (row) => (row.data ? formatDate(row.data) : '—') },
            {
              key: 'descricao',
              label: 'Descrição',
              render: (row) => row.descricao || row.categoria || 'Combustível',
            },
            {
              key: 'veiculo',
              label: 'Carrinha',
              render: (row) =>
                isCombustivelGeral(row) ? <Badge variant="info">Geral</Badge> : row.veiculo || '—',
            },
            {
              key: 'valor',
              label: 'Valor',
              align: 'right',
              nowrap: true,
              render: (row) => formatCurrency(getGastoEmpresaValor(row)),
            },
            {
              key: 'estado',
              label: 'Estado',
              render: (row) => getGastoEmpresaEstadoLabel(getGastoEmpresaDisplayEstado(row)),
            },
            {
              key: 'acoes',
              label: 'Ações',
              align: 'right',
              render: (row) => (
                <div className={shared.tableActions}>
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={Pencil}
                    aria-label="Editar abastecimento"
                    onClick={() => onEditar(row)}
                  />
                  <Button
                    variant="danger"
                    size="sm"
                    icon={Trash2}
                    aria-label="Apagar abastecimento"
                    onClick={() => onApagar(row)}
                  />
                </div>
              ),
            },
          ]}
          data={lista}
          emptyMessage="Ainda não há abastecimentos. Os lançamentos antigos continuam visíveis aqui."
        />
      </div>
    </section>
  );
}
