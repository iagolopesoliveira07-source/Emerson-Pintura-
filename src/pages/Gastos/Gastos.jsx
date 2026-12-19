import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import PageHeader from '../../components/PageHeader/PageHeader';
import GastosObra from './GastosObra';
import GastosEmpresa from '../GastosEmpresa/GastosEmpresa';
import { HELP } from '../../utils/helpTexts';
import empresaStyles from '../GastosEmpresa/GastosEmpresa.module.css';

const AREAS = [
  ['obra', 'Gastos de obra'],
  ['combustivel', 'Combustível'],
  ['impostos', 'Impostos'],
  ['contas', 'Contas do mês'],
  ['veiculos', 'Veículos'],
  ['mais', 'Mais'],
];

const AREA_PARA_ABA = {
  combustivel: 'combustivel',
  impostos: 'impostos',
  contas: 'contas',
  veiculos: 'veiculos',
  mais: 'visao',
};

export default function Gastos() {
  const [searchParams, setSearchParams] = useSearchParams();
  const areaPedida = searchParams.get('area') || (searchParams.get('nova') === 'true' ? 'obra' : 'obra');
  const area = AREAS.some(([id]) => id === areaPedida) ? areaPedida : 'obra';

  useEffect(() => {
    if (searchParams.get('nova') === 'true' && area !== 'obra') {
      const next = new URLSearchParams(searchParams);
      next.set('area', 'obra');
      setSearchParams(next, { replace: true });
    }
  }, [area, searchParams, setSearchParams]);

  const escolherArea = (id) => {
    const next = new URLSearchParams(searchParams);
    if (id === 'obra') next.delete('area');
    else next.set('area', id);
    setSearchParams(next, { replace: true });
  };

  const subtitulo = useMemo(() => {
    if (area === 'obra') return 'Gastos das obras, separados dos restantes.';
    if (area === 'combustivel') return 'Abastecimentos por carrinha, ou gerais.';
    if (area === 'impostos') return 'Impostos e IVA. Os irregulares lançam-se à mão.';
    if (area === 'contas') return 'Favoritos do mês. Um clique marca como pago.';
    if (area === 'veiculos') return 'Custos de cada carrinha, incluindo combustível geral repartido.';
    return 'Lançamentos, gastos fixos e o restante controlo da empresa.';
  }, [area]);

  return (
    <div>
      <PageHeader
        title="Gastos"
        subtitle={subtitulo}
        help={HELP.gasto.obra}
      />

      <div className={empresaStyles.tabs} role="tablist" aria-label="Separação dos gastos" style={{ marginBottom: '1rem' }}>
        {AREAS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`${empresaStyles.tab} ${area === id ? empresaStyles.tabActive : ''}`}
            onClick={() => escolherArea(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {area === 'obra' ? <GastosObra embedded /> : null}
      {area !== 'obra' ? (
        <GastosEmpresa
          embedded
          abaInicial={AREA_PARA_ABA[area] || 'visao'}
          esconderTabs={area !== 'mais'}
          areasMais={area === 'mais'}
        />
      ) : null}
    </div>
  );
}
