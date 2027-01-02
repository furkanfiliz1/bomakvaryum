import { VisualTarget } from '../../../src/v2/mobile/VisualTarget';
import { stockTargetKey, stockTargetOptions } from '../../../src/v2/utils/targetGeometry';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useDataV2, operationId } from '../../../src/v2/mobile/data';
import { PaymentForm, SaleEdit } from '../../../src/v2/mobile/BusinessScreens';
import {
  PurchaseEdit,
  PurchaseForm,
  PurchasePayForm,
} from '../../../src/v2/mobile/FinanceForms';
import { parseNumber, errorMessage } from '../../../src/v2/mobile/model';
import { collectionService } from '../../../src/v2/services/collectionService';
import { purchaseService } from '../../../src/v2/services/purchaseService';
import { purchasePaymentService } from '../../../src/v2/services/purchasePaymentService';
import { RemoveAction, useRowRemoval } from '../components/RemoveAction';
import { salesService } from '../../../src/v2/services/salesService';
import type { Sale } from '../../../src/v2/types/sale';
import type { Purchase } from '../../../src/v2/types/purchase';
import {
  buildCartSale,
  cartTotals,
  cartReserved,
  cartStockAvailable,
  makeCartLine,
  lineProblem,
  emptyCart,
  restoreCart,
  saleRejected,
  type CartLine,
  type SaleCartDraft,
} from '../../../src/v2/utils/saleCart';
import {
  calendarDay,
  calendarMonth,
  displayDate,
  type CalendarValue,
} from '../../../src/v2/utils/reportPeriod';
import { gradeLabel, locationName, saleAmounts } from '../../../src/v2/utils/partitions';
import {
  amountTone,
  Button,
  Card,
  Notice,
  money,
  number,
  styles,
} from '../components/ui';
import { Choice, Dialog, Field } from '../components/BusinessFormUI';
import {
  RecordList,
  SummaryLine,
  type RecordRow,
} from '../components/RecordList';
import { periodOptions, personOptions } from './financeList';
import { usePilot } from './session';
import { purchasesWithBalance } from '../../../src/v2/utils/purchaseAmounts';
import { saleSuggestions, suggestedSalePrice } from '../../../src/v2/utils/saleSuggestions';

const recentFirst = <T extends { date: CalendarValue }>(rows: T[]) =>
  [...rows].sort((a, b) =>
    calendarDay(b.date).localeCompare(calendarDay(a.date)),
  );
function totalsBy<T>(
  rows: T[],
  key: (row: T) => string,
  amount: (row: T) => number,
) {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const id = key(row);
    if (id) totals.set(id, (totals.get(id) || 0) + Number(amount(row) || 0));
  }
  return totals;
}
const sum = (rows: RecordRow[]) =>
  rows.reduce((total, row) => total + (row.amount || 0), 0);
const balance = (total: number, paid: number) =>
  Math.max(0, Math.round((Number(total || 0) - paid) * 100) / 100);
const settlements = [
  { id: 'open', name: 'Ödeme bekliyor' },
  { id: 'paid', name: 'Tamamlandı' },
];

function SaleLines({ sale }: { sale: Sale }) {
  return (
    <>
      {(sale.items || []).map((item, index) => (
        <Card key={index}>
          <Text style={styles.label}>
            {item.fishName}
            {item.tankName ? ' · ' + item.tankName : ''}
          </Text>
          <Text style={styles.muted}>
            {number(item.quantity)} adet
            {item.gift ? ' + ' + number(item.gift) + ' hediye' : ''} ·{' '}
            {money(item.unitPrice)} / adet
          </Text>
          <Text style={styles.label}>{money(item.total)}</Text>
        </Card>
      ))}
      {!!sale.discount && (
        <Text style={styles.muted}>İndirim {money(sale.discount)}</Text>
      )}
      {!!sale.notes && <Text style={styles.muted}>{sale.notes}</Text>}
    </>
  );
}

export function SalesList({ initialStock }: { initialStock?: string }) {
  const d = useDataV2();
  const [cartOpen, setCartOpen] = useState(!!initialStock);
  const [detail, setDetail] = useState<Sale>();
  const [edit, setEdit] = useState<Sale>();
  const removal = useRowRemoval();
  const paid = totalsBy(
    d.payments.rows,
    (r) => r.saleId,
    (r) => r.collectedAmount,
  );
  const lockReason = (sale: Sale) =>
    !d.payments.ready
      ? 'Tahsilat durumu yükleniyor.'
      : paid.has(sale.id || '')
        ? 'Tahsilat var'
        : !sale.inventoryVersion && sale.items?.some((item) => item.tankId)
          ? 'Mutabakat gerekli'
          : undefined;
  const fishById = new Map(d.fish.rows.map((fish) => [fish.id, fish]));
  const saleItems = d.sales.rows.flatMap((sale) => sale.items || []);
  const rows = recentFirst(d.sales.rows)
    .filter((sale) => sale.id)
    .map((sale): RecordRow => {
      const remaining = balance(sale.total, paid.get(sale.id!) || 0);
      return {
        id: sale.id!,
        title: sale.customerName,
        subtitle:
          displayDate(sale.date) + ' · ' + (sale.items?.length || 0) + ' kalem',
        value: money(sale.total),
        amount: sale.total,
        tone: amountTone(sale.total),
        detail: d.payments.ready
          ? remaining > 0
            ? money(remaining) + ' kalan'
            : 'Ödendi'
          : undefined,
        status: d.payments.ready
          ? remaining > 0
            ? 'open'
            : 'paid'
          : undefined,
        search: (sale.items || [])
          .map((i) => [i.fishName, i.tankName].filter(Boolean).join(' '))
          .join(' '),
        tags: {
          period: calendarMonth(sale.date),
          customer: sale.customerId,
          fish: (sale.items || []).map((item) => item.fishId),
          category: (sale.items || []).map((item) => fishById.get(item.fishId)?.categoryId || ''),
        },
      };
    });
  return (
    <>
      <RecordList
        title="Satışlar"
        searchLabel="Müşteri veya tür ara"
        rows={rows}
        loading={!d.sales.ready}
        error={d.sales.error || d.payments.error}
        primary={{ label: 'Ödeme durumu', options: settlements }}
        filters={[
          {
            key: 'period',
            label: 'Dönem',
            options: periodOptions(d.sales.rows.map((s) => s.date)),
          },
          {
            key: 'customer',
            label: 'Müşteri',
            options: personOptions(
              d.sales.rows.map((s) => ({
                id: s.customerId,
                name: s.customerName,
              })),
            ),
          },
          {
            key: 'fish',
            label: 'Tür',
            options: personOptions(
              saleItems.map((item) => ({ id: item.fishId, name: item.fishName })),
            ),
          },
          {
            key: 'category',
            label: 'Kategori',
            options: personOptions(
              d.fishCategories.rows.map((category) => ({ id: category.id, name: category.name })),
            ),
          },
        ]}
        onAdd={() => setCartOpen(true)}
        addLabel="Satış ekle"
        open={(id) => setDetail(d.sales.rows.find((sale) => sale.id === id))}
        rowActions={(id) => {
          const sale = d.sales.rows.find((row) => row.id === id);
          if (
            !sale || lockReason(sale)
          )
            return [];
          return [
            { label: 'Düzenle', icon: 'edit-2', onPress: () => setEdit(sale) },
            {
              label: 'İptal et',
              icon: 'trash-2',
              destructive: true,
              onPress: () =>
                removal.open({
                  title: 'Satışı iptal et',
                  message:
                    sale.customerName + ' · Satışın stok etkisi geri alınacak.',
                  remove: () => salesService.deleteSale(id),
                }),
            },
          ];
        }}
        summary={(items) => (
          <SummaryLine label="Satış tutarı" value={money(sum(items))} />
        )}
      />
      <SaleCart
        initialStock={initialStock}
        open={cartOpen}
        onClose={() => setCartOpen(false)}
      />
      {detail && (
        <Dialog
          title={detail.customerName}
          onClose={() => setDetail(undefined)}
        >
          <SummaryLine label="Satış toplamı" value={money(detail.total)} />
          <Text style={styles.muted}>{displayDate(detail.date)}</Text>
          <SaleLines sale={detail} />
          {lockReason(detail) ? (
            <Notice>{lockReason(detail)}</Notice>
          ) : (
              <>
                <Button
                  outline
                  onPress={() => {
                    setEdit(detail);
                    setDetail(undefined);
                  }}
                >
                  Düzenle
                </Button>
                <RemoveAction
                  label="Satışı iptal et"
                  message="Satış iptal edilecek ve stok etkisi geri alınacak."
                  remove={() => salesService.deleteSale(detail.id!)}
                  onRemoved={() => setDetail(undefined)}
                />
              </>
            )}
        </Dialog>
      )}
      {removal.dialog}
      {edit && <SaleEdit sale={edit} onClose={() => setEdit(undefined)} />}
    </>
  );
}

function SaleCart({
  open,
  onClose,
  initialStock,
}: {
  open: boolean;
  onClose: () => void;
  initialStock?: string;
}) {
  const d = useDataV2();
  const { session } = usePilot();
  const key = 'bom-expo-cart:' + (session?.user.uid || '');
  const [cart, setCart] = useState(emptyCart);
  const [restored, setRestored] = useState(false);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [adding, setAdding] = useState(!!initialStock);
  const [stockId, setStockId] = useState(initialStock || '');
  const [targetKey, setTargetKey] = useState('');
  const [qty, setQty] = useState('1');
  const [editing, setEditing] = useState<CartLine>();
  const [gift, setGift] = useState('');
  const [price, setPrice] = useState<string>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(key).then(
      (saved) => {
        if (!mounted) return;
        const draft = restoreCart(saved);
        setCart(draft);
        if (draft.pending) setAdding(false);
        setRestored(true);
      },
      () => {
        if (mounted) setError('Sepet bu cihazdan okunamadı.');
      },
    );
    return () => {
      mounted = false;
    };
  }, [key]);
  const storeDraft = (value: SaleCartDraft) => {
    const saved = queue.current
      .catch(() => {})
      .then(() => AsyncStorage.setItem(key, JSON.stringify(value)));
    queue.current = saved;
    return saved;
  };
  const update = (value: SaleCartDraft) => {
    setError('');
    setCart(value);
    storeDraft(value).catch(() => setError('Sepet bu cihazda saklanamadı.'));
  };
  const stocks = d.current.stocks.filter((row) =>
    cartStockAvailable(row, d.current.tanks),
  );
  const stock = stocks.find((row) => row.id === stockId);
  const targetOptions = stockTargetOptions(stocks, d.current.tanks);
  const activeTarget = targetOptions.some((o) => o.id === targetKey) ? targetKey : '';
  const visibleStocks = activeTarget ? stocks.filter((row) => stockTargetKey(row, d.current.tanks) === activeTarget) : stocks;
  const fish = d.fish.rows.find((row) => row.id === stock?.fishTypeId);
  const suggested = stock ? String(suggestedSalePrice(stock, fish)) : '';
  const available = stock ? stock.quantity - cartReserved(cart.lines, stock.id!, editing?.id) : 0;
  const remaining = (row: (typeof stocks)[number]) => row.quantity - cartReserved(cart.lines, row.id!);
  const selectStock = (id: string) => {
    setStockId(id);
    setPrice(undefined);
    setError('');
  };
  const startLine = (stockId = '', line?: CartLine) => {
    setEditing(line);
    setStockId(stockId);
    setTargetKey('');
    setQty(String(line?.quantity ?? 1));
    setGift(line?.gift ? String(line.gift) : '');
    setPrice(line ? String(line.unitPrice) : undefined);
    setError('');
    setAdding(true);
  };
  const lineInput = () => ({
    quantity: parseNumber(qty, true),
    gift: parseNumber(gift || '0', true),
    unitPrice: parseNumber(price ?? suggested),
  });
  let lineTotal: number | undefined;
  try {
    const inputs = lineInput();
    const total = saleAmounts(inputs.quantity, inputs.gift, inputs.unitPrice, 0).total;
    if (Number.isFinite(total)) lineTotal = total;
  } catch {
    // Display the total only once the line contains valid amounts.
  }
  const change = (
    field: 'customerId' | 'date' | 'discount' | 'notes',
    value: string,
  ) => update({ ...cart, [field]: value });
  const append = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const tank = d.current.tanks.find((item) => item.id === stock?.tankId);
      if (!stock || !tank) throw Error('Tank ve stok grubu seçin.');
      if (editing) {
        const issue = lineProblem(editing, [], stocks, d.current.tanks);
        if (issue) throw Error(issue);
      }
      const line = makeCartLine(stock, tank, lineInput(), editing?.id ?? operationId());
      const lines = editing
        ? cart.lines.map((entry) => entry.id === editing.id ? line : entry)
        : [...cart.lines, line];
      const issue = lineProblem(line, lines, stocks, d.current.tanks);
      if (issue) throw Error(issue);
      const next = { ...cart, lines };
      await storeDraft(next);
      setCart(next);
      setAdding(false);
      setError('');
    } catch (issue) {
      setError(errorMessage(issue));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  async function submit() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    const retrying = !!cart.pending;
    let submitted = false;
    try {
      let pending = cart.pending;
      if (!pending) {
        if (!d.ready || !d.customers.ready)
          throw Error('Stok ve müşteri kayıtlarının yüklenmesini bekleyin.');
        const data = buildCartSale(
          { ...cart, discount: cart.discount.trim().replace(',', '.') },
          d.current.stocks,
          d.current.tanks,
          d.customers.rows,
        );
        pending = { id: operationId(), data: { ...data, date: data.date.toISOString() } };
      }
      const next = { ...cart, pending };
      await storeDraft(next);
      setCart(next);
      submitted = true;
      await salesService.addSale(
        { ...pending.data, date: new Date(pending.data.date) },
        pending.id,
      );
      const cleared = emptyCart();
      await storeDraft(cleared);
      setCart(cleared);
      onClose();
    } catch (issue) {
      if (submitted && saleRejected(issue, retrying)) {
        const editable = { ...cart, pending: undefined };
        try {
          await storeDraft(editable);
          setCart(editable);
        } catch {
          setError('Sepet bu cihazda saklanamadı. ' + errorMessage(issue));
          return;
        }
      }
      setError(errorMessage(issue));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!open) return null;
  if (!restored)
    return (
      <Dialog title="Satış sepeti" onClose={onClose}>
        <Notice warning={!!error}>{error || 'Sepet yükleniyor…'}</Notice>
      </Dialog>
    );
  const frozen = busy || !!cart.pending;
  const totals = cartTotals(
    cart.lines,
    Number(cart.discount.trim().replace(',', '.')) || 0,
  );
  return (
    <Dialog
      title={adding ? (editing ? 'Satış kalemini düzenle' : 'Satış kalemi ekle') : 'Satış sepeti'}
      onClose={adding ? () => setAdding(false) : onClose}
      busy={busy}
    >
      {!!error && <Notice warning>{error}</Notice>}
      {(d.error || d.fish.error || d.customers.error) && (
        <Notice warning>{d.error || d.fish.error || d.customers.error}</Notice>
      )}
      {adding ? (
        <>
          {!editing && !busy && (
            <VisualTarget
              options={targetOptions}
              value={activeTarget}
              selectionLabel="2D plandan stok seç"
              initiallyOpen={!activeTarget}
              stepByStep
              onChange={(id) => {
                setTargetKey(id);
                if (stock && stockTargetKey(stock, d.current.tanks) !== id) selectStock('');
              }}
            />
          )}
          {!editing && !!activeTarget && (
            <Button outline disabled={busy} onPress={() => setTargetKey('')}>Tüm tankları göster</Button>
          )}
          {!editing && (
            <Choice
              label="Tank ve stok"
              value={stockId}
              options={visibleStocks.map((row) => ({
                id: row.id!,
                name: [
                  locationName(d.current.tanks.find((item) => item.id === row.tankId), row.sectionId),
                  row.fishTypeName || 'Balık',
                  gradeLabel(row.grade),
                  (row.estimated ? '≈ ' : '') + number(Math.max(0, remaining(row))) + ' adet',
                ].filter(Boolean).join(' · '),
              }))}
              onChange={selectStock}
            />
          )}
          {editing && <Text style={styles.label}>{editing.tankName} · {editing.fishName}</Text>}
          {stock && (
            <SummaryLine label="Eklenebilir" value={(stock.estimated ? '≈ ' : '') + number(Math.max(0, available)) + ' adet'} />
          )}
          {stock?.estimated && (
            <Notice warning>Tahmini stoktan satış yapılıyor.</Notice>
          )}
          {stock?.purpose === 'breeding' && (
            <Notice warning>Bu stok damızlık olarak işaretlenmiş.</Notice>
          )}
          <Field
            label="Ücretli adet"
            value={qty}
            onChangeText={setQty}
            keyboardType="number-pad"
          />
          <Field
            label="Hediye adet"
            value={gift}
            onChangeText={setGift}
            keyboardType="number-pad"
          />
          <Field
            label="Birim fiyat"
            value={price ?? suggested}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
          />
          {lineTotal !== undefined && <SummaryLine label="Kalem toplamı" value={money(lineTotal)} />}
          <Button disabled={busy || !stock || !d.fish.ready || lineTotal === undefined} onPress={append}>
            {editing ? 'Güncelle' : 'Sepete ekle'}
          </Button>
        </>
      ) : (
        <>
          {!cart.lines.length && <Notice>Sepet boş.</Notice>}
          {cart.lines.map((line) => {
            const problem = !frozen && d.ready ? lineProblem(line, cart.lines, stocks, d.current.tanks) : '';
            return (
              <Card key={line.id}>
                <Text style={styles.label}>
                  {line.tankName} · {line.fishName}
                </Text>
                <Text style={styles.muted}>
                  {line.quantity} adet + {line.gift} hediye ·{' '}
                  {money(line.unitPrice)} / adet
                </Text>
                <SummaryLine label="Kalem toplamı" value={money(cartTotals([line]).subtotal)} />
                {!!problem && <Notice warning>{problem}</Notice>}
                {!frozen && (
                  <>
                    <Button outline onPress={() => startLine(line.stockId, line)}>
                      Düzenle
                    </Button>
                    <Button
                      outline
                      onPress={() =>
                        update({
                          ...cart,
                          lines: cart.lines.filter((entry) => entry.id !== line.id),
                        })
                      }
                    >
                      Kaldır
                    </Button>
                  </>
                )}
              </Card>
            );
          })}
          {!frozen && (
            <>
              <Button outline onPress={() => startLine()}>Satış kalemi ekle</Button>
              {saleSuggestions(stocks, d.current.tanks, cart.lines).slice(0, 5).map((row) => (
                <Button key={row.id} outline onPress={() => startLine(row.id!)}>
                  {locationName(d.current.tanks.find((tank) => tank.id === row.tankId), row.sectionId)}
                  {' · '}{row.fishTypeName || 'Balık'}{' · '}{row.estimated ? '≈ ' : ''}{number(row.available)} adet
                </Button>
              ))}
            </>
          )}
          {!!cart.lines.length && (
            <>
              {cart.pending && (
                <Notice>
                  Bekleyen satış aynı işlem kimliğiyle yeniden denenir.
                </Notice>
              )}
              {!frozen && (
                <>
                  <Choice
                    label="Müşteri"
                    value={cart.customerId}
                    options={d.customers.rows
                      .filter((row) => row.id)
                      .map((row) => ({ id: row.id!, name: row.name }))}
                    onChange={(id) => change('customerId', id)}
                  />
                  <Field
                    label="Satış tarihi (YYYY-AA-GG)"
                    value={cart.date}
                    onChangeText={(value) => change('date', value)}
                  />
                  <Field
                    label="İndirim"
                    value={cart.discount}
                    onChangeText={(value) => change('discount', value)}
                    keyboardType="decimal-pad"
                  />
                  <Field
                    label="Not"
                    value={cart.notes}
                    onChangeText={(value) => change('notes', value)}
                  />
                </>
              )}
              <SummaryLine label="Ücretli adet" value={number(totals.quantity)} />
              <SummaryLine label="Stoktan çıkacak" value={number(totals.quantity + totals.gift)} />
              <SummaryLine label="Ara toplam" value={money(totals.subtotal)} />
              <SummaryLine label="Toplam" value={money(totals.total)} />
              <Button disabled={busy || (!cart.pending && (!d.ready || !d.customers.ready))} onPress={submit}>
                {busy
                  ? 'Kaydediliyor…'
                  : cart.pending
                    ? 'Tekrar dene'
                    : 'Satışı tamamla'}
              </Button>
            </>
          )}
        </>
      )}
    </Dialog>
  );
}

export function CollectionsList() {
  const d = useDataV2();
  const [selected, setSelected] = useState<RecordRow>();
  const [newPayment, setNewPayment] = useState<Sale>();
  const removal = useRowRemoval();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const paid = totalsBy(
    d.payments.rows,
    (r) => r.saleId,
    (r) => r.collectedAmount,
  );
  const rows = [
    ...(d.payments.ready ? recentFirst(d.sales.rows) : []).flatMap(
      (sale): RecordRow[] => {
        const remaining =
          sale.id && balance(sale.total, paid.get(sale.id) || 0);
        if (!remaining) return [];
        return [
          {
            id: 'sale:' + sale.id,
            title: sale.customerName,
            subtitle: displayDate(sale.date),
            amount: remaining,
            value: money(remaining),
            detail: 'Kalan alacak',
            tone: 'warning',
            status: 'pending',
            tags: {
              period: calendarMonth(sale.date),
              customer: sale.customerId,
            },
          },
        ];
      },
    ),
    ...recentFirst(d.payments.rows)
      .filter((r) => r.id)
      .map(
        (r): RecordRow => ({
          id: 'payment:' + r.id,
          title: r.customerName,
          subtitle: displayDate(r.date),
          value: money(r.collectedAmount),
          detail: 'Tahsil edildi',
          amount: r.collectedAmount,
          tone: amountTone(r.collectedAmount),
          status: 'history',
          search: r.notes,
          tags: { period: calendarMonth(r.date), customer: r.customerId },
        }),
      ),
  ];
  const sale =
    selected?.status === 'pending'
      ? d.sales.rows.find((item) => 'sale:' + item.id === selected.id)
      : undefined;
  const payment =
    selected?.status === 'history'
      ? d.payments.rows.find((item) => 'payment:' + item.id === selected.id)
      : undefined;
  return (
    <>
      <RecordList
        title="Tahsilatlar"
        searchLabel="Müşteri ara"
        rows={rows}
        primary={{
          label: 'Tahsilat durumu',
          initial: 'pending',
          options: [
            { id: 'pending', name: 'Bekleyenler' },
            { id: 'history', name: 'Geçmiş' },
          ],
        }}
        filters={[
          {
            key: 'period',
            label: 'Dönem',
            options: periodOptions(
              [...d.sales.rows, ...d.payments.rows].map((row) => row.date),
            ),
          },
          {
            key: 'customer',
            label: 'Müşteri',
            options: personOptions(
              [...d.sales.rows, ...d.payments.rows].map((s) => ({
                id: s.customerId,
                name: s.customerName,
              })),
            ),
          },
        ]}
        loading={!d.sales.ready || !d.payments.ready}
        error={d.sales.error || d.payments.error}
        rowActions={(id) => {
          const sale = d.sales.rows.find((row) => 'sale:' + row.id === id);
          if (sale)
            return [
              {
                label: 'Tahsil et',
                icon: 'plus-circle',
                onPress: () => setNewPayment(sale),
              },
            ];
          const payment = d.payments.rows.find(
            (row) => 'payment:' + row.id === id,
          );
          return payment?.id
            ? [
                {
                  label: 'İptal et',
                  icon: 'trash-2',
                  destructive: true,
                  onPress: () =>
                    removal.open({
                      title: 'Tahsilatı iptal et',
                      message:
                        payment.customerName + ' · Bağlı ödeme geri alınacak.',
                      remove: () =>
                        collectionService.deleteCollection(payment.id!),
                    }),
                },
              ]
            : [];
        }}
        open={(id) => {
          setSelected(rows.find((row) => row.id === id));
          setConfirm(false);
          setError('');
        }}
        summary={(items) => (
          <>
            <SummaryLine
              label="Kalan alacak"
              value={money(sum(items.filter((i) => i.status === 'pending')))}
            />
            <SummaryLine
              label="Tahsil edildi"
              value={money(sum(items.filter((i) => i.status === 'history')))}
            />
          </>
        )}
      />
      {selected && (
        <Dialog
          title={selected.title}
          onClose={() => setSelected(undefined)}
          busy={busy}
        >
          <SummaryLine
            label={selected.detail || 'Tutar'}
            value={selected.value || ''}
          />
          <Text style={styles.muted}>{selected.subtitle}</Text>
          {sale && (
            <>
              <SaleLines sale={sale} />
              <Button
                onPress={() => {
                  setNewPayment(sale);
                  setSelected(undefined);
                }}
              >
                Tahsilat gir
              </Button>
            </>
          )}
          {payment && (
            <>
              {!!payment.notes && (
                <Text style={styles.muted}>{payment.notes}</Text>
              )}
              {!!error && <Notice warning>{error}</Notice>}
              {confirm && <Notice warning>Bağlı ödeme geri alınacak.</Notice>}
              <Button
                outline
                disabled={busy}
                onPress={async () => {
                  if (!confirm) {
                    setConfirm(true);
                    return;
                  }
                  if (lock.current) return;
                  lock.current = true;
                  setBusy(true);
                  try {
                    await collectionService.deleteCollection(payment.id!);
                    setSelected(undefined);
                  } catch (issue) {
                    setError(errorMessage(issue));
                  } finally {
                    setBusy(false);
                    lock.current = false;
                  }
                }}
              >
                {confirm ? 'İptali onayla' : 'Tahsilatı iptal et'}
              </Button>
            </>
          )}
        </Dialog>
      )}
      {removal.dialog}
      {newPayment && (
        <PaymentForm
          sale={newPayment}
          remaining={balance(newPayment.total, paid.get(newPayment.id!) || 0)}
          onClose={() => setNewPayment(undefined)}
        />
      )}
    </>
  );
}

export function PurchasesList({
  supplier,
  initialHistory = false,
}: {
  supplier?: string;
  initialHistory?: boolean;
}) {
  const d = useDataV2();
  const [showHistory, setShowHistory] = useState(initialHistory);
  const [add, setAdd] = useState(false);
  const [selectedId, setSelectedId] = useState<string>();
  const [edit, setEdit] = useState<Purchase>();
  const [payment, setPayment] = useState<Purchase>();
  const removal = useRowRemoval();
  const supplierById = new Map(d.suppliers.rows.map((row) => [row.id, row.name]));
  const fishById = new Map(d.fish.rows.map((row) => [row.id, row]));
  const name = (purchase: Purchase) => supplierById.get(purchase.supplierId || '') || 'Tedarikçi belirtilmemiş';
  const purchases = recentFirst(purchasesWithBalance(d.purchases.rows, d.purchasePayments.rows)).filter((row) => row.id);
  const history = recentFirst(d.purchasePayments.rows).filter((row) => row.id);
  const paid = new Set(history.map((row) => row.purchaseId));
  const selected = purchases.find((row) => row.id === selectedId);
  const lockReason = (purchase: Purchase) =>
    !d.purchasePayments.ready ? 'Ödeme durumu yükleniyor.'
      : paid.has(purchase.id || '') ? 'Ödeme var'
      : !purchase.inventoryVersion && purchase.items?.some((item) => item.tankId) ? 'Mutabakat gerekli'
      : undefined;
  const reverse = (row: (typeof history)[number]) =>
    removal.open({
      title: 'Ödemeyi geri al',
      message: 'Tedarikçi borcu yeniden açılacak ve kasaya aynı tutarda düzeltme girişi yazılacak.',
      remove: () => purchasePaymentService.reversePayment(row.id!),
    });
  const cancel = (id: string) => removal.open({
    title: 'Alışı iptal et',
    message: 'Alışın stok etkisi geri alınacak.',
    remove: () => purchaseService.deletePurchase(id),
  });
  const supplierFilter = { key: 'supplier', label: 'Tedarikçi', options: personOptions(d.suppliers.rows) };

  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, padding: 8 }}>
        <Button outline={showHistory} onPress={() => setShowHistory(false)}>Alışlar</Button>
        <Button outline={!showHistory} onPress={() => setShowHistory(true)}>Ödeme geçmişi</Button>
      </View>
      {showHistory ? (
        <RecordList
          key="history"
          title="Alış ödeme geçmişi"
          searchLabel="Tedarikçi veya not ara"
          rows={history.map((row) => ({
            id: row.id!,
            title: row.supplierName || supplierById.get(row.supplierId || '') || 'Tedarikçi',
            subtitle: displayDate(row.date),
            search: row.notes,
            detail: row.linkedCash ? row.notes : 'Mutabakat gerekli',
            value: money(row.paidAmount),
            amount: row.paidAmount,
            tags: { period: calendarMonth(row.date), supplier: row.supplierId || '' },
          }))}
          initialFilters={supplier ? { supplier } : undefined}
          filters={[
            { key: 'period', label: 'Dönem', options: periodOptions(history.map((row) => row.date)) },
            supplierFilter,
          ]}
          loading={!d.purchasePayments.ready}
          error={d.purchasePayments.error}
          summary={(rows) => <SummaryLine label="Toplam ödeme" value={money(sum(rows))} />}
          rowActions={(id) => {
            const row = history.find((item) => item.id === id);
            return row?.linkedCash ? [{
              label: 'Ödemeyi geri al',
              icon: 'rotate-ccw',
              destructive: true,
              onPress: () => reverse(row),
            }] : [];
          }}
        />
      ) : (
        <RecordList
          key="purchases"
          title="Alışlar"
          searchLabel="Tedarikçi veya tür ara"
          rows={purchases.map((row) => ({
            id: row.id!,
            title: name(row),
            subtitle: displayDate(row.date) + ' · ' + (row.items?.length || 0) + ' kalem',
            value: money(row.totalCostWithShipping),
            amount: row.totalCostWithShipping,
            tone: amountTone(-row.totalCostWithShipping),
            detail: d.purchasePayments.ready
              ? row.remainingAmount > 0 ? money(row.remainingAmount) + ' kalan' : 'Ödendi'
              : undefined,
            status: d.purchasePayments.ready ? (row.remainingAmount > 0 ? 'open' : 'paid') : undefined,
            search: (row.items || []).map((item) => [item.fishName, item.note, item.tankName].filter(Boolean).join(' ')).join(' '),
            tags: {
              period: calendarMonth(row.date),
              supplier: row.supplierId || '',
              fish: (row.items || []).map((item) => item.fishTypeId),
              category: (row.items || []).map((item) => fishById.get(item.fishTypeId)?.categoryId || ''),
            },
          }))}
          primary={{ label: 'Ödeme durumu', options: settlements }}
          initialFilters={supplier ? { supplier } : undefined}
          filters={[
            { key: 'period', label: 'Dönem', options: periodOptions(purchases.map((row) => row.date)) },
            supplierFilter,
            { key: 'fish', label: 'Tür', options: personOptions(d.fish.rows) },
            { key: 'category', label: 'Kategori', options: personOptions(d.fishCategories.rows) },
          ]}
          loading={!d.purchases.ready}
          error={d.purchases.error || d.suppliers.error || d.purchasePayments.error}
          onAdd={d.ready && d.suppliers.ready && d.fish.ready ? () => setAdd(true) : undefined}
          addLabel="Alış ekle"
          rowActions={(id) => {
            const purchase = purchases.find((row) => row.id === id);
            if (!purchase || !d.purchasePayments.ready) return [];
            return [
              ...(purchase.remainingAmount > 0 ? [{ label: 'Öde', icon: 'credit-card' as const, onPress: () => setPayment(purchase) }] : []),
              ...(lockReason(purchase) ? [] : [
                { label: 'Düzenle', icon: 'edit-2' as const, onPress: () => setEdit(purchase) },
                { label: 'Alışı iptal et', icon: 'trash-2' as const, destructive: true, onPress: () => cancel(id) },
              ]),
            ];
          }}
          open={setSelectedId}
          summary={(items) => {
            const visible = new Set(items.map((row) => row.id));
            const current = purchases.filter((row) => visible.has(row.id!));
            return (
              <>
                <SummaryLine label="Alış toplamı" value={money(sum(items))} />
                <SummaryLine label="Ödenen" value={money(current.reduce((amount, row) => amount + row.totalPaid, 0))} />
                <SummaryLine label="Kalan" value={money(current.reduce((amount, row) => amount + row.remainingAmount, 0))} />
              </>
            );
          }}
        />
      )}
      {removal.dialog}
      {add && <PurchaseForm onClose={() => setAdd(false)} />}
      {selected && (
        <Dialog title={name(selected)} onClose={() => setSelectedId(undefined)}>
          <SummaryLine label="Alış toplamı" value={money(selected.totalCostWithShipping)} />
          <Text style={styles.muted}>{displayDate(selected.date)}</Text>
          {(selected.items || []).map((item, index) => (
            <Card key={index}>
              <Text style={styles.label}>{item.fishName || fishById.get(item.fishTypeId)?.name || 'Balık'}{item.tankName ? ' · ' + item.tankName : ''}</Text>
              <Text style={styles.muted}>{item.qty} adet · {money(item.unitPrice)} / adet{item.grade ? ' · ' + gradeLabel(item.grade) : ''}</Text>
              <SummaryLine label="Kalem toplamı" value={money(item.lineTotal)} />
              {!!item.note && <Text style={styles.muted}>{item.note}</Text>}
            </Card>
          ))}
          {!!selected.travelCost && <SummaryLine label="Yol gideri" value={money(selected.travelCost)} />}
          {!!selected.notes && <Text style={styles.muted}>{selected.notes}</Text>}
          {d.purchasePayments.ready && (
            <>
              <SummaryLine label="Ödenen" value={money(selected.totalPaid)} />
              <SummaryLine label="Kalan" value={money(selected.remainingAmount)} />
              {history.filter((row) => row.purchaseId === selected.id).map((row) => (
                <Card key={row.id}>
                  <SummaryLine label={displayDate(row.date)} value={money(row.paidAmount)} />
                  {!!row.notes && <Text style={styles.muted}>{row.notes}</Text>}
                  {row.linkedCash && <Button outline onPress={() => { setSelectedId(undefined); reverse(row); }}>Ödemeyi geri al</Button>}
                </Card>
              ))}
              {selected.remainingAmount > 0 && (
                <Button onPress={() => { setPayment(selected); setSelectedId(undefined); }}>Ödeme gir</Button>
              )}
            </>
          )}
          {lockReason(selected) ? <Notice>{lockReason(selected)}</Notice> : (
            <>
              <Button outline onPress={() => { setEdit(selected); setSelectedId(undefined); }}>Düzenle</Button>
              <RemoveAction
                label="Alışı iptal et"
                message="Alış iptal edilecek. Stok etkisi geri alınamazsa işlem durur."
                remove={() => purchaseService.deletePurchase(selected.id!)}
                onRemoved={() => setSelectedId(undefined)}
              />
            </>
          )}
        </Dialog>
      )}
      {edit && <PurchaseEdit purchase={edit} onClose={() => setEdit(undefined)} />}
      {payment && (
        <PurchasePayForm
          purchase={payment}
          remaining={purchases.find((row) => row.id === payment.id)?.remainingAmount || 0}
          supplierName={name(payment)}
          onClose={() => setPayment(undefined)}
        />
      )}
    </>
  );
}
