import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import Button from '../Button/Button';
import Table from '../Table/Table';
import ConfirmDialog from '../ConfirmDialog/ConfirmDialog';
import ObraExtraFormModal from './ObraExtraFormModal';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { posicaoFinanceiraObra } from '../../utils/relatorioExecutivo';
import {
  buildObraExtrasDisplay,
  getExtraDate,
  getObraExtras,
  removeObraExtra,
  upsertObraExtra,
} from '../../utils/obraExtras';
import { HELP } from '../../utils/helpTexts';
import { isPrepaidCreditObra } from '../../utils/obraSpecial';
import HelpTip, { HelpLabel } from '../HelpTip/HelpTip';
import shared from '../../pages/shared.module.css';
import styles from './ObraExtrasSection.module.css';

export default function ObraExtrasSection({ obra, onSuccess }) {
  const { pagamentos, gastos, gastosEmpresa = [], diarias, updateObra } = useApp();
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selected, setSelected] = useState(null);

  const posicao = useMemo(() => {
    try {
      return posicaoFinanceiraObra(obra, pagamentos, { gastos, diarias, gastosEmpresa });
    } catch (err) {
      console.error('[obra] Falha ao calcular a posição financeira', err);
      return null;
    }
  }, [obra, pagamentos, gastos, diarias, gastosEmpresa]);
  const display = useMemo(() => buildObraExtrasDisplay(obra, posicao), [obra, posicao]);
  const prepaid = isPrepaidCreditObra(obra);
  const extras = useMemo(
    () =>
      [...getObraExtras(obra)].sort((a, b) => {
        const da = getExtraDate(b).localeCompare(getExtraDate(a));
        if (da !== 0) return da;
        return String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      }),
    [obra]
  );

  const persist = (nextObra, message) => {
    updateObra(nextObra);
    onSuccess?.(message);
  };

  const handleCreate = (extra) => {
    persist(upsertObraExtra(obra, extra), 'Extra registado com sucesso.');
    setCreateOpen(false);
  };

  const handleEdit = (extra) => {
    persist(upsertObraExtra(obra, extra), 'Extra atualizado com sucesso.');
    setEditOpen(false);
    setSelected(null);
  };

  const handleDelete = () => {
    if (!selected) return;
    persist(removeObraExtra(obra, selected.id), 'Extra excluído com sucesso.');
    setDeleteOpen(false);
    setSelected(null);
  };

  const columns = [
    {
      key: 'descricao',
      label: 'O que foi adicionado',
      render: (row) => <strong>{row.descricao}</strong>,
    },
    {
      key: 'observacao',
      label: 'Motivo / detalhes',
      render: (row) =>
        row.observacao ? (
          <span className={styles.observacao}>{row.observacao}</span>
        ) : (
          <span className={styles.semMotivo}>—</span>
        ),
    },
    {
      key: 'data',
      label: 'Data',
      render: (row) => formatDate(getExtraDate(row)),
    },
    {
      key: 'valor',
      label: 'Valor',
      align: 'right',
      render: (row) => formatCurrency(row.valor),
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
            title="Editar extra"
            aria-label="Editar extra"
            onClick={() => {
              setSelected(row);
              setEditOpen(true);
            }}
          />
          <Button
            variant="danger"
            size="sm"
            icon={Trash2}
            title="Excluir extra"
            aria-label="Excluir extra"
            onClick={() => {
              setSelected(row);
              setDeleteOpen(true);
            }}
          />
        </div>
      ),
    },
  ];

  return (
    <div className={shared.detailCard} style={{ marginTop: '1rem' }}>
      <div className={shared.sectionHeader}>
        <h3 className={shared.sectionHeaderTitle}>
          Extras / serviços adicionais
          <HelpTip text={HELP.obra.extras} />
        </h3>
        <Button icon={Plus} size="sm" onClick={() => setCreateOpen(true)}>
          Adicionar Extra
        </Button>
      </div>

      <div className={styles.resumoBar}>
        <div className={styles.resumoItem}>
          <HelpLabel className={styles.resumoLabel} text={HELP.obra.valorOriginal}>
            Valor original
          </HelpLabel>
          <span className={styles.resumoValue}>{formatCurrency(display.valorOriginal)}</span>
        </div>
        <div className={styles.resumoItem}>
          <HelpLabel className={styles.resumoLabel} text={HELP.obra.extras}>
            Extras/serviços
          </HelpLabel>
          <span className={styles.resumoValue}>{formatCurrency(display.totalExtras)}</span>
        </div>
        <div className={styles.resumoItem}>
          <HelpLabel className={styles.resumoLabel} text={HELP.obra.valorAtualizado}>
            Valor total atualizado
          </HelpLabel>
          <span className={`${styles.resumoValue} ${styles.totalDestaque}`}>
            {formatCurrency(display.valorAtualizado)}
          </span>
        </div>
        <div className={styles.resumoItem}>
          <HelpLabel className={styles.resumoLabel} text={HELP.obra.recebido}>
            Recebido
          </HelpLabel>
          <span className={styles.resumoValue}>{formatCurrency(display.recebido)}</span>
        </div>
        {prepaid ? null : (
        <div className={styles.resumoItem}>
          <HelpLabel className={styles.resumoLabel} text={HELP.obra.aReceber}>
            Falta receber
          </HelpLabel>
          <span className={`${styles.resumoValue} ${styles.saldoDestaque}`}>
            {display.aReceber == null ? '—' : formatCurrency(display.aReceber)}
          </span>
        </div>
        )}
      </div>

      <p className={styles.hint}>
        Cada extra soma ao valor total da obra. Os pagamentos do cliente abatem esse total — não é preciso
        marcar cada extra como recebido.
      </p>

      <div className={styles.desktopTable}>
        <div className={shared.tableScroll}>
          <Table
            columns={columns}
            data={extras}
            emptyMessage="Nenhum extra registado. Clique em «Adicionar Extra» para um serviço adicional desta obra."
          />
        </div>
      </div>

      <div className={styles.mobileCards}>
        {extras.length === 0 ? (
          <p className={styles.hint}>Nenhum extra registado.</p>
        ) : (
          extras.map((row) => (
            <article key={row.id} className={styles.extraCard}>
              <div>
                <strong>{row.descricao}</strong>
                {row.observacao ? <div className={styles.observacao}>{row.observacao}</div> : null}
              </div>
              <div className={styles.extraCardGrid}>
                <div>
                  <span>Valor</span>
                  <strong>{formatCurrency(row.valor)}</strong>
                </div>
                <div>
                  <span>Data</span>
                  <strong>{formatDate(getExtraDate(row))}</strong>
                </div>
              </div>
              <div className={shared.tableActions}>
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Pencil}
                  onClick={() => {
                    setSelected(row);
                    setEditOpen(true);
                  }}
                >
                  Editar
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={Trash2}
                  onClick={() => {
                    setSelected(row);
                    setDeleteOpen(true);
                  }}
                >
                  Excluir
                </Button>
              </div>
            </article>
          ))
        )}
      </div>

      <ObraExtraFormModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        mode="create"
        onSubmit={handleCreate}
      />
      <ObraExtraFormModal
        isOpen={editOpen}
        onClose={() => {
          setEditOpen(false);
          setSelected(null);
        }}
        mode="edit"
        extra={selected}
        onSubmit={handleEdit}
      />
      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => {
          setDeleteOpen(false);
          setSelected(null);
        }}
        onConfirm={handleDelete}
        title="Excluir este extra?"
        message={
          selected
            ? `O extra «${selected.descricao}» (${formatCurrency(selected.valor)}) será removido da obra. O valor original não é alterado.`
            : 'Este extra será removido.'
        }
        cancelLabel="Cancelar"
        confirmLabel="Excluir extra"
      />
    </div>
  );
}
