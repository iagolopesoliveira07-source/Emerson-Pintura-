import { DESPESA_NATUREZA, DESPESA_PERIODICIDADE } from '../constants/empresaFinanceiro';
import {
  createDespesaProgramada,
  getYearMonth,
  isSalarioPagoPorDiaria,
  temPagamentoRegistadoNoPeriodo,
} from './empresaFinanceiroCalculations';

function texto(valor) {
  return String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export function isContaSalario(programada) {
  if (!programada) return false;
  if (programada.natureza === DESPESA_NATUREZA.SALARIO) return true;
  return isSalarioPagoPorDiaria(programada);
}

export function isImpostoIrregular(programada) {
  if (!programada || programada.natureza !== DESPESA_NATUREZA.IMPOSTO) return false;
  if (programada.periodicidade === DESPESA_PERIODICIDADE.MENSAL) return false;
  if (programada.periodicidade === DESPESA_PERIODICIDADE.PARCELAS) return false;
  return true;
}

export function isContaAgua(programada) {
  const nome = texto(`${programada?.titulo || ''} ${programada?.categoria || ''}`);
  return nome.includes('agua') || nome.includes('saneamento');
}

export function isContaVodafone(programada) {
  const nome = texto(`${programada?.titulo || ''} ${programada?.categoria || ''} ${programada?.observacao || ''}`);
  return nome.includes('vodafone') || nome.includes('internet') || nome.includes('telefone');
}

export function isFavoritoContaMes(programada) {
  if (!programada || programada.ativo === false) return false;
  if (isContaSalario(programada)) return false;
  if (isImpostoIrregular(programada)) return false;
  if (programada.favoritoMes === true) return true;
  if (programada.natureza === DESPESA_NATUREZA.PRESTACAO) return true;
  if (programada.periodicidade === DESPESA_PERIODICIDADE.PARCELAS) return true;
  if (programada.natureza === DESPESA_NATUREZA.ALUGUER) return true;
  if (isContaAgua(programada) || isContaVodafone(programada)) return programada.favoritoMes !== false;
  return false;
}

export function precisaValorAoPagar(programada) {
  if (!programada) return false;
  if (programada.valorVariavel === true) return true;
  if (isContaAgua(programada) || isContaVodafone(programada)) return true;
  return programada.valor == null || programada.valor === '' || Number(programada.valor) <= 0;
}

export function listFavoritosContasMes(programadas = []) {
  return (programadas || [])
    .filter(isFavoritoContaMes)
    .sort((a, b) => String(a.titulo || '').localeCompare(String(b.titulo || ''), 'pt'));
}

export function listCandidatosFavorito(programadas = []) {
  return (programadas || [])
    .filter((item) => item && item.ativo !== false)
    .filter((item) => !isContaSalario(item))
    .filter((item) => !isImpostoIrregular(item))
    .filter((item) => !isFavoritoContaMes(item))
    .sort((a, b) => String(a.titulo || '').localeCompare(String(b.titulo || ''), 'pt'));
}

export function estadoFavoritoNoMes(programada, { gastos = [], yearMonth = getYearMonth() } = {}) {
  const pago = temPagamentoRegistadoNoPeriodo(programada, { gastos, yearMonth });
  return pago ? 'pago' : 'pendente';
}

export function encontrarContaPorNome(programadas = [], predicado) {
  return (programadas || []).find((item) => item && item.ativo !== false && predicado(item)) || null;
}

export function criarFavoritoAgua() {
  return createDespesaProgramada({
    seedKey: 'conta-agua',
    titulo: 'Água',
    natureza: DESPESA_NATUREZA.OUTRO,
    categoria: 'Água',
    valor: 0,
    periodicidade: DESPESA_PERIODICIDADE.MENSAL,
    favoritoMes: true,
    valorVariavel: true,
    observacao: 'Valor da fatura a escrever em cada mês.',
  });
}

export function criarFavoritoVodafone() {
  return createDespesaProgramada({
    seedKey: 'conta-vodafone',
    titulo: 'Vodafone',
    natureza: DESPESA_NATUREZA.OUTRO,
    categoria: 'Internet / telefone',
    valor: 0,
    periodicidade: DESPESA_PERIODICIDADE.MENSAL,
    favoritoMes: true,
    valorVariavel: true,
    observacao: 'Valor da fatura a escrever em cada mês.',
  });
}
