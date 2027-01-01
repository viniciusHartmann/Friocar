/** Regra (sem banco) do que acontece com o cadastro de clientes quando uma OS é salva. */
import { Client, ClientChange, ClientData, ClientField, hasClientData, serviceKey } from '@friocar/shared';

const CONTACT = ['phone', 'email', 'cpf', 'cnpj'] as const;
/** O endereço é um bloco: só estes campos indicam que há endereço (cidade/UF vêm por padrão). */
const STREET = ['zipCode', 'address', 'addressNumber', 'neighborhood'] as const;
const ADDRESS = [...STREET, 'city', 'state'] as const;
const DIGITS_ONLY = new Set<string>(['phone', 'cpf', 'cnpj', 'zipCode']);

export type ClientPatch = { [F in 'name' | ClientField]?: string | null };

export type ClientPlan =
  | { action: 'none' }
  | { action: 'create' }
  | { action: 'complete'; client: Client; fills: ClientPatch }
  | {
      action: 'conflict';
      client: Client;
      fills: ClientPatch;
      /** Aplicado sobre `fills` quando o usuário manda atualizar. */
      updates: ClientPatch;
      changes: ClientChange[];
      canBeNew: boolean;
    };

const text = (v?: string | null) => (v ?? '').trim();
const compare = (field: string, v?: string | null) =>
  DIGITS_ONLY.has(field) ? text(v).replace(/\D/g, '') : serviceKey(text(v));
const differs = (field: string, a?: string | null, b?: string | null) =>
  !!text(a) && !!text(b) && compare(field, a) !== compare(field, b);

function diff(data: ClientData, client: Client) {
  const fills: ClientPatch = {};
  const updates: ClientPatch = {};
  const changes: ClientChange[] = [];
  const change = (field: 'name' | ClientField, to: string) => {
    updates[field] = to || null;
    changes.push({ field, from: text(client[field]), to });
  };

  if (differs('name', client.name, data.name)) change('name', text(data.name));
  for (const f of CONTACT) {
    if (differs(f, client[f], data[f])) change(f, text(data[f]));
    else if (!text(client[f]) && text(data[f])) fills[f] = text(data[f]);
  }

  if (STREET.some((f) => text(data[f]))) {
    if (!STREET.some((f) => text(client[f]))) {
      for (const f of ADDRESS) if (text(data[f])) fills[f] = text(data[f]);
    } else if (ADDRESS.some((f) => differs(f, client[f], data[f]))) {
      // Rua ou CEP novos: substitui o endereço inteiro, para não herdar número/bairro antigos.
      const moved = differs('address', client.address, data.address) || differs('zipCode', client.zipCode, data.zipCode);
      for (const f of ADDRESS) {
        const to = text(data[f]);
        // Mesmo endereço: campo vazio só é completado. Endereço novo: muda em bloco, só se o usuário mandar.
        if (!moved && !text(client[f])) {
          if (to) fills[f] = to;
        } else if ((moved || to) && compare(f, client[f]) !== compare(f, to)) change(f, to);
      }
    } else {
      for (const f of ADDRESS) if (!text(client[f]) && text(data[f])) fills[f] = text(data[f]);
    }
  }
  return { fills, updates, changes };
}

/** Cadastro que corresponde à OS: o escolhido na lista, o de mesmo CPF/CNPJ ou o de mesmo nome. */
function findTarget(data: ClientData, candidates: Client[], clientId?: string | null): Client | undefined {
  const chosen = clientId ? candidates.find((c) => c.id === clientId) : undefined;
  if (chosen) return chosen;

  const sameDocument = candidates.find((c) =>
    (['cpf', 'cnpj'] as const).some((f) => compare(f, data[f]) && compare(f, data[f]) === compare(f, c[f])),
  );
  if (sameDocument) return sameDocument;

  // Homônimos: o que menos diverge; empate, o mais recente.
  return candidates
    .filter((c) => serviceKey(c.name) === serviceKey(data.name))
    .map((client) => ({ client, conflicts: diff(data, client).changes.length }))
    .sort((a, b) => a.conflicts - b.conflicts || b.client.updatedAt.localeCompare(a.client.updatedAt))[0]?.client;
}

export function planClientSync(data: ClientData, candidates: Client[], clientId?: string | null): ClientPlan {
  if (!hasClientData(data)) return { action: 'none' };
  const client = findTarget(data, candidates, clientId);
  if (!client) return { action: 'create' };

  const { fills, updates, changes } = diff(data, client);
  if (changes.length) {
    return { action: 'conflict', client, fills, updates, changes, canBeNew: client.id !== clientId };
  }
  return Object.keys(fills).length ? { action: 'complete', client, fills } : { action: 'none' };
}
