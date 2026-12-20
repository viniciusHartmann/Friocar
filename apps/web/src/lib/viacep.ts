/** Consulta ao ViaCEP (https://viacep.com.br) — gratuito, chamado direto do navegador. */
export interface Address {
  zipCode: string; // 00000-000
  address: string; // logradouro
  neighborhood: string;
  city: string;
  state: string;
}

interface ViaCepItem {
  cep?: string;
  logradouro?: string;
  bairro?: string;
  localidade?: string;
  uf?: string;
  erro?: boolean | string;
}

const toAddress = (i: ViaCepItem): Address => ({
  zipCode: i.cep ?? '',
  address: i.logradouro ?? '',
  neighborhood: i.bairro ?? '',
  city: i.localidade ?? '',
  state: i.uf ?? '',
});

export const onlyDigits = (s: string) => s.replace(/\D/g, '');

export function formatCep(s: string): string {
  const d = onlyDigits(s).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

async function get(url: string): Promise<unknown> {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Serviço de CEP indisponível. Tente novamente.');
  return res.json();
}

/** Busca por CEP (8 dígitos). Retorna null se não existir. */
export async function lookupCep(cep: string): Promise<Address | null> {
  const d = onlyDigits(cep);
  if (d.length !== 8) return null;
  const data = (await get(`https://viacep.com.br/ws/${d}/json/`)) as ViaCepItem;
  return data.erro ? null : toAddress(data);
}

/** Busca por nome da rua (precisa de UF e cidade). */
export async function searchStreet(state: string, city: string, street: string): Promise<Address[]> {
  const uf = state.trim().toUpperCase();
  if (uf.length !== 2) throw new Error('Informe a UF (2 letras) para buscar pela rua.');
  if (city.trim().length < 3) throw new Error('Informe a cidade para buscar pela rua.');
  if (street.trim().length < 3) throw new Error('Digite ao menos 3 letras do nome da rua.');
  const url = `https://viacep.com.br/ws/${uf}/${encodeURIComponent(city.trim())}/${encodeURIComponent(street.trim())}/json/`;
  const data = (await get(url)) as ViaCepItem[] | ViaCepItem;
  return Array.isArray(data) ? data.map(toAddress) : [];
}
