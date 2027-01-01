import type { ClientField } from '@friocar/shared';
import { onlyDigits } from './viacep';

export const brl = (n: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n);

/** "2026-12-19" -> "19/12/2026" (sem passar por Date, evita deslocamento de fuso). */
export function dateBR(iso?: string | null): string {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : '';
}

export const todayISO = () => {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export function maskCpf(raw: string) {
  const d = onlyDigits(raw).slice(0, 11);
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4');
}

export function maskCnpj(raw: string) {
  const d = onlyDigits(raw).slice(0, 14);
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3/$4')
    .replace(/^(\d{2})\.(\d{3})\.(\d{3})\/(\d{4})(\d)/, '$1.$2.$3/$4-$5');
}

export const CLIENT_FIELD_LABELS: Record<'name' | ClientField, string> = {
  name: 'Nome',
  phone: 'Telefone / WhatsApp',
  email: 'E-mail',
  cpf: 'CPF',
  cnpj: 'CNPJ',
  zipCode: 'CEP',
  address: 'Endereço (rua)',
  addressNumber: 'Nº',
  neighborhood: 'Bairro',
  city: 'Cidade',
  state: 'UF',
};

/** Telefone para o wa.me: só dígitos, com DDI 55 quando faltar. */
export function whatsappNumber(phone?: string | null): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length <= 11 ? `55${digits}` : digits;
}
