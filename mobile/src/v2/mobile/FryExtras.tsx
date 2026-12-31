import { VisualTarget } from './VisualTarget';
import React, { useState, useRef, useEffect } from 'react';
import { Text, View } from 'react-native';
import { useDataV2, operationId } from './data';
import { Btn, Card, Choice, Dialog, Field, ui } from './ui';
import { errorMessage, parseNumber } from './model';
import { breedingService } from '../services/breedingService';
import type { FryBatch, FryCheck, FryMovement, CountKind } from '../types/breeding';
import { batchCount, countLabels, fryMovementSummary, fryMovementAge, hatchOutcomeLabels } from '../utils/breeding';
import { destination, fryTankOptions, gradeLabel, locationName } from '../utils/partitions';
import { displayDate } from '../utils/reportPeriod';
type Close = { onClose: () => void };
const blank = () => ({
  id: operationId(),
  fishTypeId: '',
  countKind: 'unknown' as CountKind,
  qty: '',
});
export function Intake({ onClose }: Close) {
  const d = useDataV2(),
    [groups, setGroups] = useState(() => [blank()]),
    [target, setTarget] = useState(''),
    [date, setDate] = useState(''),
    [notes, setNotes] = useState(''),
    [kind, setKind] = useState<'incubation' | 'existing'>('incubation'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    lock = useRef(false);
  function patch(i: number, fields: Partial<ReturnType<typeof blank>>) {
    setGroups((old) => old.map((g, j) => (j === i ? { ...g, ...fields } : g)));
  }
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await breedingService.startUnassignedBatches({
        kind,
        ...(date ? { eggCollectedOn: date } : {}),
        ...(target ? destination(target) : { tankId: null }),
        notes,
        groups: groups.map(({ qty, ...g }) => ({
          ...g,
          quantity: g.countKind === 'unknown' ? null : parseNumber(qty, true),
        })),
      });
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const targets = fryTankOptions(d.current.tanks, d.current.stocks, d.pairs.rows, d.batches.rows);
  return (
    <Dialog title="Çiftsiz yavru girişi" onClose={onClose} busy={busy}>
      <Choice
        label="Giriş"
        value={kind}
        options={[
          { id: 'incubation', name: 'Kuluçka' },
          { id: 'existing', name: 'Mevcut yavrular' },
        ]}
        onChange={(v) => setKind(v as typeof kind)}
      />
      {!busy && <VisualTarget options={targets} value={target} onChange={setTarget} initiallyOpen={!target} stepByStep />}
      <Choice
        label="Tank"
        value={target}
        options={[
          { id: '', name: 'Henüz atanmadı' },
          ...targets,
        ]}
        onChange={setTarget}
      />
      <Field
        label="Yumurta tarihi (isteğe bağlı)"
        placeholder="YYYY-AA-GG"
        value={date}
        onChangeText={setDate}
      />
      {groups.map((g, i) => (
        <Card key={g.id}>
          <Choice
            label="Tür"
            options={d.fish.rows
              .filter((f) => f.id)
              .map((f) => ({ id: f.id!, name: f.name }))}
            value={g.fishTypeId}
            onChange={(v) => patch(i, { fishTypeId: v })}
          />
          <Choice
            label="Sayım"
            options={Object.entries(countLabels).map(([id, name]) => ({
              id,
              name,
            }))}
            value={g.countKind}
            onChange={(v) => patch(i, { countKind: v as CountKind })}
          />
          {g.countKind !== 'unknown' && (
            <Field
              label="Adet"
              keyboardType="number-pad"
              value={g.qty}
              onChangeText={(v) => patch(i, { qty: v })}
            />
          )}
          {groups.length > 1 && (
            <Btn
              alt
              label="Grubu çıkar"
              onPress={() =>
                setGroups((old) => old.filter((x) => x.id !== g.id))
              }
            />
          )}
        </Card>
      ))}
      {groups.length < 20 && (
        <Btn
          alt
          label="+ Grup ekle"
          onPress={() => setGroups([...groups, blank()])}
        />
      )}
      <Field label="Not" value={notes} onChangeText={setNotes} />
      {!!error && <Text style={ui.error}>{error}</Text>}
      <Btn
        label="Kaydet"
        disabled={busy || !d.ready || !d.fish.ready}
        onPress={save}
      />
    </Dialog>
  );
}
const names: Record<string, string> = {
  check: 'İlk kontrol',
  count: 'Sayım',
  loss: 'Ölüm',
  transfer: 'Taşıma',
  grade: 'Boy değişikliği',
  split: 'Boylama / bölme',
  merge: 'Birleştirme',
  swim: 'Serbest yüzüş',
  ready: 'Hazır',
  close: 'Kapanış',
  stock: 'Stoka aktarım',
  growout: 'Büyütme',
  reopenHatch: 'Yavru partisi geri açıldı',
  correctCheck: 'İlk kontrol düzeltmesi',
  correctGrowout: 'Büyütme düzeltmesi',
  start: 'Giriş',
  intake: 'Yavru girişi',
};
export function FryHistory({ batch, onClose }: Close & { batch: FryBatch }) {
  const { current } = useDataV2();
  const [rows, setRows] = useState<FryMovement[]>(),
    [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    breedingService
      .getMovements(batch.id)
      .then((r) => {
        if (active) setRows(r.sort((a, b) => b.date.localeCompare(a.date)));
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      });
    return () => {
      active = false;
    };
  }, [batch.id]);
  const summary = rows && fryMovementSummary(rows);
  return (
    <Dialog title={batch.fishTypeName + ' · Geçmiş'} onClose={onClose}>
      {!!error ? (
        <Text style={ui.error}>{error}</Text>
      ) : !rows ? (
        <Text style={ui.muted}>Yükleniyor…</Text>
      ) : !rows.length ? (
        <Text style={ui.muted}>Hareket yok.</Text>
      ) : (
        <>
        {summary && (
          <Card>
            <Text style={ui.label}>Parti hareket özeti</Text>
            <Text style={ui.muted}>
              Kayıp · {summary.lossExact} net / ≈ {summary.lossEstimated} tahmini
              {summary.lossUnclassified > 0 && ' · Sayım türü kayıtsız ' + summary.lossUnclassified}
            </Text>
            <Text style={ui.muted}>Sayım kayıtları ve aktarımda yeniden sayım · {summary.countChanges} · Taşıma / bölme · {summary.transfers}</Text>
          </Card>
        )}
        {rows.map((r) => (
          <Card key={r.id}>
            <View style={ui.between}>
              <Text style={ui.label}>{names[r.type] || r.type}</Text>
              <Text style={ui.muted}>{displayDate(r.date)}{fryMovementAge(r, batch) && ' · ' + fryMovementAge(r, batch)}</Text>
            </View>
            {r.quantity != null && (
              <Text style={ui.text}>
                {r.countKind === 'estimated' ? '≈ ' : ''}
                {r.quantity} adet
              </Text>
            )}
            {r.previousCheckpoint && r.correctedCheckpoint && (
              <Text style={ui.muted}>
                {'outcome' in r.previousCheckpoint ? hatchOutcomeLabels[(r.previousCheckpoint as FryCheck).outcome] + ' · ' : ''}
                {batchCount(r.previousCheckpoint)} → {'outcome' in r.correctedCheckpoint ? hatchOutcomeLabels[(r.correctedCheckpoint as FryCheck).outcome] + ' · ' : ''}
                {batchCount(r.correctedCheckpoint)}
              </Text>
            )}
            {!!r.grade && <Text style={ui.muted}>{gradeLabel(r.grade)}</Text>}
            {r.previousQuantity !== undefined && r.resultingQuantity !== undefined &&
              (r.previousQuantity !== r.resultingQuantity || r.previousCountKind !== r.resultingCountKind) && (
                <Text style={ui.muted}>Sayım: {batchCount({ quantity: r.previousQuantity, countKind: r.previousCountKind || 'unknown' })} → {batchCount({ quantity: r.resultingQuantity, countKind: r.resultingCountKind || 'unknown' })}</Text>
              )}
            {r.resultingGrade && r.previousGrade !== r.resultingGrade && (
              <Text style={ui.muted}>Boy: {gradeLabel(r.previousGrade || undefined) || 'Belirtilmedi'} → {gradeLabel(r.resultingGrade)}</Text>
            )}
            {r.tankId && (
              <Text style={ui.muted}>{r.sourceTankId ? locationName(current.tanks.find(t => t.id === r.sourceTankId), r.sourceSectionId) + ' → ' : ''}{locationName(current.tanks.find(t => t.id === r.tankId), r.sectionId)}</Text>
            )}
            {!!r.note && <Text style={ui.muted}>{r.note}</Text>}
          </Card>
        ))}
        </>
      )}
    </Dialog>
  );
}


