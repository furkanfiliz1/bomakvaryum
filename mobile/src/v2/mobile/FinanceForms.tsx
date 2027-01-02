import { VisualTarget } from './VisualTarget';
import { confirmAction } from './confirm';
import React, { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Timestamp } from 'firebase/firestore';
import { useDataV2, operationId } from './data';
import { Btn, Card, Choice, Dialog, Field, ui, money, Page } from './ui';
import { calendarDay, calendarMonth, displayDate } from '../utils/reportPeriod';
import { validDay } from '../utils/breeding';
import { categoryKey } from '../utils/expenseCategories';
import { destination, grades, gradeLabel, locationName } from '../utils/partitions';
import { errorMessage, parseNumber } from './model';
import { expenseService } from '../services/expenseService';
import { purchaseService } from '../services/purchaseService';
import { purchasePaymentService } from '../services/purchasePaymentService';
import type { Expense } from '../types/expense';
import { cashService } from '../services/cashService';
import type { Purchase, PurchaseItem } from '../types/purchase';
import { purchaseLineTotal, purchaseTotals } from '../utils/purchaseAmounts';

function useSubmit(onClose: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const op = useRef(operationId());
  const submit = async (fn: (id: string) => Promise<unknown>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await fn(op.current);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return { busy, error, submit };
}
const dateToday = () => calendarDay(new Date());
export function ExpenseForm({
  onClose,
  expense,
}: {
  onClose: () => void;
  expense?: Expense;
}) {
  const d = useDataV2();
  const [date, setDate] = useState(
    expense ? calendarDay(expense.date) : dateToday(),
  );
  const [amount, setAmount] = useState(expense ? String(expense.amount) : '');
  const [category, setCategory] = useState(
    categoryKey(expense?.category || ''),
  );
  const [operator, setOperator] = useState(expense?.userId || '');
  const [payment, setPayment] = useState<string>(
    expense?.paymentType || 'nakit',
  );
  const [note, setNote] = useState(expense?.description || '');
  const [related, setRelated] = useState(expense?.relatedPartyId || '');
  const { busy, error, submit } = useSubmit(onClose);
  const categories = d.categories.rows
    .filter((c) => c.isActive !== false && c.name)
    .map((c) => ({ id: categoryKey(c.name), name: c.name }));
  return (
    <Dialog
      title={expense ? 'Gider düzenle' : 'Gider ekle'}
      onClose={onClose}
      busy={busy}
    >
      <Choice
        label="Kategori"
        value={category}
        options={categories}
        onChange={setCategory}
      />
      <Choice
        label="İşlem kullanıcısı"
        value={operator}
        options={d.operators.rows
          .filter((o) => o.username)
          .map((o) => ({ id: o.id, name: o.username }))}
        onChange={setOperator}
      />
      <Field label="Tarih (YYYY-AA-GG)" value={date} onChangeText={setDate} />
      <Field
        label="Tutar"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />
      <Choice
        label="Ödeme"
        value={payment}
        options={[
          { id: 'nakit', name: 'Nakit' },
          { id: 'kart', name: 'Kart' },
          { id: 'havale', name: 'Havale' },
        ]}
        onChange={setPayment}
      />
      <Choice
        label="İlgili müşteri / tedarikçi"
        value={related}
        options={[
          { id: '', name: 'Yok' },
          ...d.customers.rows
            .filter((c) => c.id)
            .map((c) => ({ id: c.id!, name: c.name + ' · Müşteri' })),
          ...d.suppliers.rows.map((s) => ({
            id: s.id,
            name: s.name + ' · Tedarikçi',
          })),
        ]}
        onChange={setRelated}
      />
      <Field label="Açıklama" value={note} onChangeText={setNote} />
      {error !== '' && <Text style={ui.error}>{error}</Text>}
      <Btn
        label="Kaydet"
        disabled={busy || !d.categories.ready || !d.operators.ready}
        onPress={() =>
          submit(async (id) => {
            const user = d.operators.rows.find((o) => o.id === operator);
            if (
              !validDay(date) ||
              !user ||
              !categories.some((c) => c.id === category)
            )
              throw Error('Tarih, kategori ve kullanıcı seçin.');
            const input = {
              date: new Date(date),
              amount: parseNumber(amount),
              category,
              userId: user.id,
              userName: user.username,
              paymentType: payment,
              description: note,
              relatedPartyId: related,
            };
            if (expense?.id)
              await expenseService.updateExpense(expense.id, input);
            else await expenseService.addExpense(input, undefined, id);
          })
        }
      />
    </Dialog>
  );
}
export function PurchasesScreen() {
  const d = useDataV2();
  const [add, setAdd] = useState(false);
  const [editing, setEditing] = useState<Purchase>();
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState('');
  const [payment, setPayment] = useState<Purchase>();
  const [limit, setLimit] = useState(30);
  const paid = (id?: string) =>
    d.purchasePayments.rows
      .filter((p) => p.purchaseId === id)
      .reduce((n, p) => n + Number(p.paidAmount || 0), 0);
  const name = (p: Purchase) =>
    d.suppliers.rows.find((s) => s.id === p.supplierId)?.name ||
    'Tedarikçi belirtilmemiş';
  return (
    <Page>
      <Btn
        label="+ Balık alış"
        onPress={() => setAdd(true)}
        disabled={!d.ready || !d.suppliers.ready || !d.fish.ready}
      />
      <Field
        label="Tedarikçi / tür ara"
        value={query}
        onChangeText={setQuery}
      />
      <Field
        label="Dönem (YYYY veya YYYY-AA)"
        value={period}
        onChangeText={setPeriod}
      />
      {!d.purchases.ready && (
        <Text style={ui.muted}>
          {d.purchases.error || 'Alışlar yükleniyor…'}
        </Text>
      )}
      {[...d.purchases.rows]
        .filter(
          (p) =>
            (!period || calendarMonth(p.date).startsWith(period)) &&
            (name(p) + ' ' + (p.items || []).map((i) => i.fishName).join(' '))
              .toLocaleLowerCase('tr')
              .includes(query.toLocaleLowerCase('tr')),
        )
        .sort((a, b) => calendarDay(b.date).localeCompare(calendarDay(a.date)))
        .slice(0, limit)
        .map((p) => (
          <Card key={p.id}>
            <View style={ui.between}>
              <Text style={ui.label}>{name(p)}</Text>
              <Text style={ui.label}>{money(p.totalCostWithShipping)}</Text>
            </View>
            <Text style={ui.muted}>
              {displayDate(p.date)} · {p.items?.length || 0} grup
            </Text>
            {p.items?.map((i, index) => (
              <Text key={index} style={ui.text}>
                {i.fishName} · {i.qty} adet · {money(i.unitPrice)}
              </Text>
            ))}
            {d.purchasePayments.ready && paid(p.id) <= 0.005 && p.id && (
              <Btn label="Düzenle / iptal" alt onPress={() => setEditing(p)} />
            )}
            {d.purchasePayments.ready &&
              p.totalCostWithShipping - paid(p.id) > 0.005 && (
                <Btn
                  label={'Öde · ' + money(p.totalCostWithShipping - paid(p.id))}
                  alt
                  onPress={() => setPayment(p)}
                />
              )}
          </Card>
        ))}
      {d.purchases.rows.length > limit && (
        <Btn label="Daha fazla" alt onPress={() => setLimit((x) => x + 30)} />
      )}
      {add && <PurchaseForm onClose={() => setAdd(false)} />}
      {editing && (
        <PurchaseEdit
          purchase={editing}
          allowCancel
          onClose={() => setEditing(undefined)}
        />
      )}
      {payment && (
        <PurchasePayForm
          purchase={payment}
          supplierName={name(payment)}
          remaining={payment.totalCostWithShipping - paid(payment.id)}
          onClose={() => setPayment(undefined)}
        />
      )}
    </Page>
  );
}
type PurchaseLineDraft = PurchaseItem & { qtyText: string; priceText: string };

const purchaseSizes = [
  { id: 'small', name: 'Küçük' },
  { id: 'medium', name: 'Orta' },
  { id: 'large', name: 'Büyük' },
] as const;

export function PurchaseForm({
  purchase,
  onClose,
  allowCancel = false,
}: {
  purchase?: Purchase;
  onClose: () => void;
  allowCancel?: boolean;
}) {
  const d = useDataV2();
  const [supplier, setSupplier] = useState(purchase?.supplierId || '');
  const [date, setDate] = useState(() => purchase ? calendarDay(purchase.date) : dateToday());
  const [fish, setFish] = useState('');
  const [target, setTarget] = useState('');
  const [grade, setGrade] = useState('Satış');
  const [size, setSize] = useState<NonNullable<PurchaseItem['size']>>('medium');
  const [quantity, setQuantity] = useState('1');
  const [price, setPrice] = useState('');
  const [note, setNote] = useState('');
  const [notes, setNotes] = useState(purchase?.notes || '');
  const [travel, setTravel] = useState(String(purchase?.travelCost || 0));
  const [items, setItems] = useState<PurchaseLineDraft[]>(
    () => (purchase?.items || []).map((item) => ({
      ...item, qtyText: String(item.qty), priceText: String(item.unitPrice),
    })),
  );
  const [localError, setLocalError] = useState('');
  const { busy, error, submit } = useSubmit(onClose);
  const eligibleFish = d.suppliers.rows.find((item) => item.id === supplier)?.fishIds || [];
  const fishes = d.fish.rows.filter((row) => row.id && eligibleFish.includes(row.id));
  const targets = d.current.rows
    .filter((row) => row.isActive && row.slot)
    .map((row) => ({
      id: row.tankId + '|' + row.slot,
      name: locationName(d.current.tanks.find((tank) => tank.id === row.tankId), row.slot),
    }));
  const append = () => {
    try {
      const f = fishes.find((row) => row.id === fish);
      const chosen = targets.find((row) => row.id === target);
      if (!f?.id || !chosen) throw Error('Tedarikçinin balık türünü ve hedef tankı seçin.');
      const qty = parseNumber(quantity, true);
      const unitPrice = parseNumber(price);
      if (!qty) throw Error('Pozitif adet girin.');
      if (items.length >= 20) throw Error('En fazla 20 kalem.');
      setItems((old) => [
        ...old,
        {
          ...destination(target),
          tankName: chosen.name,
          fishTypeId: f.id!,
          fishName: f.name,
          categoryName: f.categoryName || d.fishCategories.rows.find((category) => category.id === f.categoryId)?.name || '',
          grade,
          size,
          qty,
          unitPrice,
          unitCost: unitPrice,
          lineTotal: purchaseLineTotal(qty, unitPrice),
          qtyText: quantity,
          priceText: price,
          note,
        },
      ]);
      setQuantity('1');
      setNote('');
      setLocalError('');
    } catch (e) {
      setLocalError(errorMessage(e));
    }
  };
  const updateItem = (index: number, key: 'qtyText' | 'priceText', value: string) =>
    setItems((previous) => previous.map((item, position) => position === index ? { ...item, [key]: value } : item));

  const totals = purchaseTotals(items.map((item) => ({
    lineTotal: purchaseLineTotal(Number(item.qtyText.replace(',', '.')), Number(item.priceText.replace(',', '.'))),
  })), Number(travel.replace(',', '.')));
  return (
    <Dialog title={purchase ? 'Alışı düzenle' : 'Yeni alış'} onClose={onClose} busy={busy}>
      <Choice
        label="Tedarikçi"
        value={supplier}
        options={d.suppliers.rows.map((row) => ({ id: row.id, name: row.name }))}
        onChange={(id) => {
          setSupplier(id);
          setFish('');
          setPrice('');
        }}
      />
      <Field label="Alış tarihi" value={date} onChangeText={setDate} />
      {items.map((item, index) => (
        <Card key={index}>
          <Text style={ui.label}>
            {item.fishName} · {item.tankName || ''}
          </Text>
          <Text style={ui.muted}>
            {gradeLabel(item.grade) || purchaseSizes.find((option) => option.id === item.size)?.name}
          </Text>
          <Field label="Adet" value={item.qtyText} keyboardType="number-pad" onChangeText={(value) => updateItem(index, 'qtyText', value)} />
          <Field label="Birim alış fiyatı" value={item.priceText} keyboardType="decimal-pad" onChangeText={(value) => updateItem(index, 'priceText', value)} />
          {!!item.note && <Text style={ui.muted}>{item.note}</Text>}
          <Btn
            label="Kalemi kaldır"
            alt
            disabled={busy}
            onPress={() => setItems((previous) => previous.filter((_, position) => position !== index))}
          />
        </Card>
      ))}
      <Choice
        label="Balık türü"
        value={fish}
        options={fishes.map((row) => ({ id: row.id!, name: row.name }))}
        onChange={(id) => {
          setFish(id);
          setPrice(String(fishes.find((row) => row.id === id)?.unitPrice ?? 0));
        }}
      />
      {!busy && <VisualTarget options={targets} value={target} onChange={setTarget} initiallyOpen={!target} stepByStep />}
      <Choice label="Hedef tank / bölüm" value={target} options={targets} onChange={setTarget} />
      <Choice label="Balık boyu" value={size} options={[...purchaseSizes]} onChange={(value) => setSize(value as typeof size)} />
      <Choice
        label="Boy grubu"
        value={grade}
        options={[{ id: '', name: 'Belirtilmemiş' }, ...grades.map((value) => ({ id: value, name: gradeLabel(value) }))]}
        onChange={setGrade}
      />
      <Field label="Adet" value={quantity} onChangeText={setQuantity} keyboardType="number-pad" />
      <Field label="Birim alış fiyatı" value={price} onChangeText={setPrice} keyboardType="decimal-pad" />
      <Field label="Kalem notu" value={note} onChangeText={setNote} />
      <Btn label="Kalem ekle" alt disabled={busy || !d.ready} onPress={append} />
      <Field label="Yol gideri" value={travel} onChangeText={setTravel} keyboardType="decimal-pad" />
      <Field label="Alış notu" value={notes} onChangeText={setNotes} />
      <Text style={ui.muted}>Ara toplam {money(totals.grossTotal)}</Text>
      <Text style={ui.label}>Toplam maliyet {money(totals.totalCostWithShipping)}</Text>
      {!!(localError || error) && <Text style={ui.error}>{error || localError}</Text>}
      <Btn
        label={purchase ? 'Alışı güncelle' : 'Alışı kaydet'}
        disabled={busy || !d.ready || !d.suppliers.ready}
        onPress={() =>
          submit(async (id) => {
            setLocalError('');
            if (!items.length || !validDay(date) || !d.suppliers.rows.some((row) => row.id === supplier))
              throw Error('Tedarikçi, tarih ve alış kalemleri gerekli.');
            const normalized = items.map(({ qtyText, priceText, ...item }) => {
              const qty = parseNumber(qtyText, true);
              const unitPrice = parseNumber(priceText);
              const lineTotal = purchaseLineTotal(qty, unitPrice);
              if (!qty || !Number.isFinite(lineTotal)) throw Error('Pozitif adet ve geçerli fiyat gerekli.');
              return { ...item, qty, unitPrice, unitCost: unitPrice, lineTotal };
            });
            const travelCost = parseNumber(travel || '0');
            const monthKey = calendarMonth(date);
            const values = {
              supplierId: supplier,
              date: Timestamp.fromDate(new Date(date)),
              monthKey,
              year: Number(monthKey.slice(0, 4)),
              items: normalized,
              travelCost,
              notes,
              ...purchaseTotals(normalized, travelCost),
            };
            if (purchase?.id) await purchaseService.updatePurchase(purchase.id, values);
            else await purchaseService.addPurchase(values, id);
          })
        }
      />
      {allowCancel && purchase?.id && (
        <Btn
          label="Alışı iptal et"
          alt
          disabled={busy}
          onPress={() => confirmAction(
            'Alışı iptal et',
            'Stok hareketi geri alınacak.',
            [
              { text: 'Vazgeç', style: 'cancel' },
              { text: 'İptal et', style: 'destructive', onPress: () => submit(() => purchaseService.deletePurchase(purchase.id!)) },
            ],
          )}
        />
      )}
    </Dialog>
  );
}

export function PurchasePayForm({
  purchase,
  supplierName,
  remaining,
  onClose,
}: {
  purchase: Purchase;
  supplierName: string;
  remaining: number;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(remaining.toFixed(2));
  const [date, setDate] = useState(dateToday);
  const [notes, setNotes] = useState('');
  const { busy, error, submit } = useSubmit(onClose);
  return (
    <Dialog title={supplierName} onClose={onClose} busy={busy}>
      <Text style={ui.label}>Kalan {money(remaining)}</Text>
      <Field
        label="Ödeme tutarı"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />
      <Field label="Ödeme tarihi" value={date} onChangeText={setDate} />
      <Field label="Ödeme notu" value={notes} onChangeText={setNotes} />
      {error !== '' && <Text style={ui.error}>{error}</Text>}
      <Btn
        label="Ödemeyi kaydet"
        disabled={busy}
        onPress={() =>
          submit(async (id) => {
            const paidAmount = parseNumber(amount);
            if (
              !purchase.id ||
              !validDay(date) ||
              paidAmount <= 0 ||
              paidAmount > remaining
            )
              throw Error('Tutar veya tarih geçersiz.');
            await purchasePaymentService.addPayment(
              {
                purchaseId: purchase.id,
                supplierId: purchase.supplierId || '',
                supplierName,
                purchaseTotal: purchase.totalCostWithShipping,
                paidAmount,
                date: new Date(date),
                notes,
              },
              id,
            );
          })
        }
      />
    </Dialog>
  );
}
export function CashScreen() {
  const d = useDataV2();
  const [add, setAdd] = useState(false);
  const [error, setError] = useState('');
  const sums = new Map<string, { name: string; balance: number }>();
  for (const t of d.cash.rows) {
    const row = sums.get(t.userId) || { name: t.username, balance: 0 };
    row.balance += (t.type === 'income' ? 1 : -1) * Number(t.amount || 0);
    sums.set(t.userId, row);
  }
  return (
    <Page>
      <Btn
        label="+ Kasa hareketi"
        disabled={!d.operators.ready}
        onPress={() => setAdd(true)}
      />
      {!!error && <Text style={ui.error}>{error}</Text>}
      {!d.cash.ready && (
        <Text style={ui.muted}>{d.cash.error || 'Kasa yükleniyor…'}</Text>
      )}
      {Array.from(sums).map(([id, row]) => (
        <Card key={id}>
          <View style={ui.between}>
            <Text style={ui.label}>{row.name}</Text>
            <Text style={ui.label}>{money(row.balance)}</Text>
          </View>
        </Card>
      ))}
      <Text style={ui.label}>Son hareketler</Text>
      {[...d.cash.rows]
        .sort((a, b) =>
          calendarDay(b.createdAt).localeCompare(calendarDay(a.createdAt)),
        )
        .slice(0, 40)
        .map((t) => (
          <Card key={t.id}>
            <Text style={ui.text}>{t.description}</Text>
            <Text style={ui.label}>
              {t.type === 'expense' ? '−' : '+'}
              {money(t.amount)}
            </Text>
            {!t.expenseId && !t.paymentId && t.id && (
              <Btn
                label="Sil"
                alt
                onPress={() =>
                  confirmAction(
                    'Kasa hareketini sil',
                    'Bu manuel hareket kaldırılsın mı?',
                    [
                      { text: 'Vazgeç' },
                      {
                        text: 'Sil',
                        style: 'destructive',
                        onPress: () =>
                          cashService
                            .deleteTransaction(t.id!)
                            .catch((e) => setError(errorMessage(e))),
                      },
                    ],
                  )
                }
              />
            )}
          </Card>
        ))}
      {add && <CashForm onClose={() => setAdd(false)} />}
    </Page>
  );
}

export function PurchaseEdit(props: { purchase: Purchase; onClose: () => void; allowCancel?: boolean }) {
  return <PurchaseForm {...props} />;
}
export function CashForm({
  onClose,
  movement,
}: {
  onClose: () => void;
  movement?: import('../types/cash').CashTransaction;
}) {
  const d = useDataV2();
  const [operator, setOperator] = useState(movement?.userId || '');
  const [type, setType] = useState<'income' | 'expense'>(
    movement?.type || 'income',
  );
  const [amount, setAmount] = useState(movement ? String(movement.amount) : '');
  const [description, setDescription] = useState(movement?.description || '');
  const { busy, error, submit } = useSubmit(onClose);
  return (
    <Dialog
      title={movement ? 'Kasa hareketini düzenle' : 'Kasa hareketi ekle'}
      onClose={onClose}
      busy={busy}
    >
      <Choice
        label="Kullanıcı"
        value={operator}
        options={d.operators.rows.map((o) => ({ id: o.id, name: o.username }))}
        onChange={setOperator}
      />
      <Choice
        label="Hareket"
        value={type}
        options={[
          { id: 'income', name: 'Giriş' },
          { id: 'expense', name: 'Çıkış' },
        ]}
        onChange={(t) => setType(t === 'expense' ? 'expense' : 'income')}
      />
      <Field
        label="Tutar"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />
      <Field
        label="Açıklama"
        value={description}
        onChangeText={setDescription}
      />
      {!!error && <Text style={ui.error}>{error}</Text>}
      <Btn
        label="Kaydet"
        disabled={busy}
        onPress={() =>
          submit(async (id) => {
            const o = d.operators.rows.find((x) => x.id === operator);
            const n = parseNumber(amount);
            if (!o || !n || !description.trim())
              throw Error('Kullanıcı, pozitif tutar ve açıklama gerekli.');
            const values = {
              userId: o.id,
              username: o.username,
              type,
              amount: n,
              description: description.trim(),
            };
            if (movement?.id)
              await cashService.updateTransaction(movement.id, values);
            else await cashService.addTransaction(values, id);
          })
        }
      />
    </Dialog>
  );
}
