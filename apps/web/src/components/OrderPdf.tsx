import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer';
import { formatPercent, paymentLabel, type ServiceOrder } from '@friocar/shared';
import { brl, dateBR } from '@/lib/format';

const BRAND = '#0865A0';
const ACCENT = '#0A4F7D';

const s = StyleSheet.create({
  page: { padding: 32, fontSize: 9.5, fontFamily: 'Helvetica', color: '#1f2937' },
  header: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: 2, borderBottomColor: BRAND, paddingBottom: 10, marginBottom: 12 },
  logo: { width: 54, height: 54, marginRight: 12 },
  companyBox: { flex: 1 },
  company: { fontSize: 14, fontFamily: 'Helvetica-Bold', color: BRAND, marginTop: 1 },
  companyLine: { fontSize: 8.5, color: '#4b5563', marginTop: 1 },
  osBox: { alignItems: 'flex-end' },
  osTitle: { fontSize: 8, color: '#6b7280', textTransform: 'uppercase' },
  osNumber: { fontSize: 20, fontFamily: 'Helvetica-Bold', color: BRAND },
  section: { marginBottom: 10 },
  sectionTitle: { backgroundColor: ACCENT, color: '#fff', fontFamily: 'Helvetica-Bold', fontSize: 9, paddingVertical: 3, paddingHorizontal: 6, textTransform: 'uppercase' },
  box: { borderWidth: 1, borderColor: '#d1d5db', borderTopWidth: 0, padding: 6 },
  row: { flexDirection: 'row', marginBottom: 3 },
  cell: { flexDirection: 'row', flex: 1, paddingRight: 6 },
  label: { fontFamily: 'Helvetica-Bold', color: '#374151', marginRight: 3 },
  value: { flex: 1 },
  th: { flexDirection: 'row', backgroundColor: ACCENT, color: '#fff', fontFamily: 'Helvetica-Bold', fontSize: 9, paddingVertical: 4, paddingHorizontal: 6 },
  tr: { flexDirection: 'row', paddingVertical: 4, paddingHorizontal: 6, borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  colQty: { width: 40 },
  colDesc: { flex: 1 },
  colUnit: { width: 70, textAlign: 'right' },
  colTotal: { width: 75, textAlign: 'right' },
  totalRow: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'center', marginTop: 8 },
  totalLabel: { fontFamily: 'Helvetica-Bold', fontSize: 10, marginRight: 10, color: '#374151' },
  totalValue: { fontFamily: 'Helvetica-Bold', fontSize: 16, color: BRAND },
  summaryRow: { flexDirection: 'row', justifyContent: 'flex-end', marginTop: 6 },
  summaryLabel: { fontSize: 10, color: '#374151', marginRight: 10 },
  summaryValue: { width: 90, textAlign: 'right', fontSize: 10 },
  signatures: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: 18 },
  sigBox: { width: '44%' },
  // Proporção do arquivo (563x283): não distorce a assinatura.
  signature: { width: 111.4, height: 56, alignSelf: 'center', marginBottom: 1 },
  sigLine: { borderTopWidth: 1, borderTopColor: '#6b7280', paddingTop: 3, textAlign: 'center', fontSize: 8.5, color: '#4b5563' },
  footer: { position: 'absolute', bottom: 18, left: 32, right: 32, textAlign: 'center', fontSize: 7.5, color: '#9ca3af' },
});

function Field({ label, value }: { label: string; value?: string | null }) {
  return (
    <View style={s.cell}>
      <Text style={s.label}>{label}</Text>
      <Text style={s.value}>{value || ''}</Text>
    </View>
  );
}

export function OrderPdf({ order, logoUrl, signatureUrl }: { order: ServiceOrder; logoUrl: string; signatureUrl?: string | null }) {
  const address = [order.address, order.addressNumber && `nº ${order.addressNumber}`].filter(Boolean).join(', ');
  return (
    <Document title={`OS ${order.number} - ${order.clientName}`} author="FRIOCAR AR CONDICIONADO AUTOMOTIVO">
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <Image src={logoUrl} style={s.logo} />
          <View style={s.companyBox}>
            <Text style={s.company}>FRIOCAR AR CONDICIONADO AUTOMOTIVO</Text>
            <Text style={s.companyLine}>CNPJ: 67.633.751/0001-16 · Telefone: (47) 99281-1957</Text>
            <Text style={s.companyLine}>R. México, 852 - Floresta, Joinville - SC, 89211-370</Text>
          </View>
          <View style={s.osBox}>
            <Text style={s.osTitle}>Ordem de serviço</Text>
            <Text style={s.osNumber}>Nº {order.number}</Text>
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>Cliente</Text>
          <View style={s.box}>
            <View style={s.row}><Field label="Nome:" value={order.clientName} /><Field label="Telefone:" value={order.phone} /></View>
            <View style={s.row}><Field label="CPF:" value={order.cpf} /><Field label="CNPJ:" value={order.cnpj} /></View>
            <View style={s.row}><Field label="E-mail:" value={order.email} /></View>
            <View style={s.row}><Field label="End.:" value={address} /></View>
            <View style={s.row}><Field label="Bairro:" value={order.neighborhood} /><Field label="CEP:" value={order.zipCode} /></View>
            <View style={s.row}><Field label="Cidade/UF:" value={[order.city, order.state].filter(Boolean).join(' - ')} /></View>
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>Veículo</Text>
          <View style={s.box}>
            <View style={s.row}><Field label="Veículo:" value={order.vehicle} /><Field label="Placa:" value={order.plate} /></View>
            <View style={s.row}><Field label="Cor:" value={order.color} /><Field label="Ano:" value={order.year} /></View>
            <View style={s.row}>
              <Field label="Data de entrada:" value={dateBR(order.entryDate)} />
              <Field label="Data de saída:" value={dateBR(order.exitDate)} />
            </View>
            <View style={s.row}><Field label="Funcionário:" value={order.employee} /><Field label="Hs:" value={order.hours} /></View>
          </View>
        </View>

        {order.diagnosis ? (
          <View style={s.section} wrap={false}>
            <Text style={s.sectionTitle}>Diagnóstico/Observação do veículo</Text>
            <View style={s.box}><Text>{order.diagnosis}</Text></View>
          </View>
        ) : null}

        <View style={s.section}>
          <View style={s.th}>
            <Text style={s.colQty}>Quant.</Text>
            <Text style={s.colDesc}>Serviço executado</Text>
            <Text style={s.colUnit}>Valor un.</Text>
            <Text style={s.colTotal}>Valor</Text>
          </View>
          {order.items.map((i) => (
            <View key={i.id} style={s.tr} wrap={false}>
              <Text style={s.colQty}>{i.quantity}</Text>
              <Text style={s.colDesc}>{i.description}</Text>
              <Text style={s.colUnit}>{brl(i.unitPrice)}</Text>
              <Text style={s.colTotal}>{brl(i.quantity * i.unitPrice)}</Text>
            </View>
          ))}
          {order.discountAmount > 0 ? (
            <View wrap={false}>
              <View style={s.summaryRow}>
                <Text style={s.summaryLabel}>Total</Text>
                <Text style={s.summaryValue}>{brl(order.total + order.discountAmount)}</Text>
              </View>
              {/* Em %, o cliente vê o percentual; em R$, o valor do desconto. */}
              <View style={s.summaryRow}>
                <Text style={s.summaryLabel}>Desconto</Text>
                <Text style={s.summaryValue}>
                  {order.discountType === 'percentual'
                    ? formatPercent(order.discountValue ?? 0)
                    : brl(order.discountAmount)}
                </Text>
              </View>
              <View style={s.totalRow}>
                <Text style={s.totalLabel}>VALOR A PAGAR</Text>
                <Text style={s.totalValue}>{brl(order.total)}</Text>
              </View>
            </View>
          ) : (
            <View style={s.totalRow}>
              <Text style={s.totalLabel}>TOTAL</Text>
              <Text style={s.totalValue}>{brl(order.total)}</Text>
            </View>
          )}
        </View>

        <View style={s.row}>
          <Field label="Garantia:" value={order.warranty} />
          <Field label="Forma de pagamento:" value={paymentLabel(order)} />
        </View>

        <View style={s.signatures} wrap={false}>
          <View style={s.sigBox}>
            <Text style={s.sigLine}>Assinatura do cliente</Text>
          </View>
          <View style={s.sigBox}>
            {signatureUrl ? <Image src={signatureUrl} style={s.signature} /> : null}
            <Text style={s.sigLine}>Friocar / Responsável</Text>
          </View>
        </View>

        <Text style={s.footer} fixed>FRIOCAR AR CONDICIONADO AUTOMOTIVO · Obrigado pela preferência!</Text>
      </Page>
    </Document>
  );
}

