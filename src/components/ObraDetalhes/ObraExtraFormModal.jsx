import { useEffect, useState } from 'react';
import Modal from '../Modal/Modal';
import Button from '../Button/Button';
import { FormGroup, Input, Textarea, FormActions } from '../Form/Form';
import { createObraExtra, getExtraDate, validateObraExtraForm } from '../../utils/obraExtras';
import { getTodayISO } from '../../utils/formatters';

const EMPTY_FORM = {
  descricao: '',
  valor: '',
  data: '',
  observacao: '',
};

export default function ObraExtraFormModal({
  isOpen,
  onClose,
  mode = 'create',
  extra = null,
  onSubmit,
}) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});

  const isEdit = mode === 'edit';
  const title = isEdit ? 'Editar extra / serviço adicional' : 'Adicionar extra / serviço adicional';

  useEffect(() => {
    if (!isOpen) return;
    setForm(
      isEdit && extra
        ? {
            descricao: extra.descricao || '',
            valor: extra.valor != null ? String(extra.valor) : '',
            data: getExtraDate(extra) || getTodayISO(),
            observacao: extra.observacao || '',
          }
        : { ...EMPTY_FORM, data: getTodayISO() }
    );
    setErrors({});
  }, [isOpen, isEdit, extra]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: null }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validation = validateObraExtraForm(form);
    if (!validation.isValid) {
      setErrors(validation.errors);
      return;
    }
    onSubmit(
      createObraExtra(
        {
          id: isEdit ? extra.id : undefined,
          descricao: form.descricao,
          valor: form.valor,
          data: form.data,
          observacao: form.observacao,
          createdAt: isEdit ? extra.createdAt : undefined,
        },
        isEdit ? extra : null
      )
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      footer={
        <FormActions>
          <Button variant="secondary" type="button" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" form="obra-extra-form">
            {isEdit ? 'Salvar alterações' : 'Guardar extra'}
          </Button>
        </FormActions>
      }
    >
      <form id="obra-extra-form" onSubmit={handleSubmit}>
        <p style={{ margin: '0 0 1rem', color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
          O valor do extra soma ao total da obra. Os pagamentos do cliente abatem esse total.
        </p>
        <FormGroup label="O que foi adicionado" required error={errors.descricao}>
          <Input
            name="descricao"
            value={form.descricao}
            onChange={handleChange}
            error={errors.descricao}
            placeholder="Ex.: Pintura do teto da cozinha"
          />
        </FormGroup>
        <FormGroup label="Motivo / detalhes" hint="Porque foi adicionado, onde, o que inclui">
          <Textarea
            name="observacao"
            value={form.observacao}
            onChange={handleChange}
            placeholder="Ex.: Cliente pediu depois do orçamento; 2 demãos, inclui reparação de fissuras"
          />
        </FormGroup>
        <FormGroup label="Valor (€)" required error={errors.valor}>
          <Input
            name="valor"
            type="number"
            step="0.01"
            min="0.01"
            value={form.valor}
            onChange={handleChange}
            error={errors.valor}
            placeholder="0,00"
          />
        </FormGroup>
        <FormGroup label="Data" required error={errors.data}>
          <Input
            name="data"
            type="date"
            value={form.data}
            onChange={handleChange}
            error={errors.data}
          />
        </FormGroup>
      </form>
    </Modal>
  );
}
