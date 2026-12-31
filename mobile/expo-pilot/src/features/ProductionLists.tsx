import { DateCalendar } from '../../../src/v2/mobile/DateCalendar';
import { returnColonyPair } from '../../../src/v2/services/stockMovementService';
import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useDataV2, operationId } from '../../../src/v2/mobile/data';
import {
  PairForm,
  PairManage,
  SpawnForm,
  FryForm,
} from '../../../src/v2/mobile/BusinessScreens';
import { PairProductionPanel } from '../../../src/v2/mobile/PairProductionPanel';
import { Intake, FryHistory } from '../../../src/v2/mobile/FryExtras';
import { errorMessage } from '../../../src/v2/mobile/model';
import { productionTaskService } from '../../../src/v2/services/productionTaskService';
import {
  batchCount,
  canReopenFailedHatch,
  productionTasks,
  matchesProductionTaskStatus,
  productionTaskFilters,
  productionTaskKinds,
  productionTaskStatus,
  productionTaskStatusLabels,
} from '../../../src/v2/utils/breeding';
import { locationName } from '../../../src/v2/utils/partitions';
import { calendarDay, displayDate, reportYears, shiftDay } from '../../../src/v2/utils/reportPeriod';
import type { BreedingPair, FryBatch, ProductionTaskState } from '../../../src/v2/types/breeding';
import { Dialog, Field } from '../components/BusinessFormUI';
import { RecordList, SummaryLine } from '../components/RecordList';
import { RemoveAction } from '../components/RemoveAction';
import { deleteRecords } from '../../../src/v2/services/deleteService';
import { Button, Notice, number, styles } from '../components/ui';

const tankAddress = (
  tanks: ReturnType<typeof useDataV2>['current']['tanks'],
  id?: string | null,
  section?: string,
) => {
  const tank = tanks.find((item) => item.id === id);
  return tank ? locationName(tank, section) : 'Tank atanmamış';
};

export function PairsList({
  spawnId,
  reviewId,
  initialPeriod,
  onShortcutClose,
}: { spawnId?: string; reviewId?: string; initialPeriod?: string; onShortcutClose?: () => void } = {}) {
  const d = useDataV2();
  const [form, setForm] = useState(false);
  const [returnPair, setReturnPair] = useState<BreedingPair>();
  const [returnError, setReturnError] = useState('');
  const [returnBusy, setReturnBusy] = useState(false);
  const returnLock = useRef(false),
    returnOp = useRef('');
  const [selected, setSelected] = useState<BreedingPair>();
  const [editing, setEditing] = useState<BreedingPair>();
  const [spawn, setSpawn] = useState<BreedingPair>();
  const [shortcut, setShortcut] = useState(spawnId || reviewId);
  const target = d.pairs.rows.find(
    (item) => item.id === shortcut && (reviewId || item.isActive),
  );
  useEffect(() => {
    if (!d.ready || !shortcut) return;
    setShortcut(undefined);
    if (target && reviewId) setSelected(target);
    else if (target) setSpawn(target);
  }, [d.ready, shortcut, target, reviewId]);
  const rows = d.pairs.rows
    .map((p) => ({
      id: p.id,
      title: tankAddress(d.current.tanks, p.tankId, p.sectionId),
      subtitle:
        p.maleFishName === p.femaleFishName
          ? p.maleFishName
          : p.maleFishName + ' / ' + p.femaleFishName,
      value: p.isActive ? 'Aktif' : 'Kapalı',
      tone: p.isActive ? ('positive' as const) : ('neutral' as const),
      status: p.isActive ? 'active' : 'closed',
      search: p.pairCode,
      tags: {
        location:
          p.tankId && d.current.tanks.some((tank) => tank.id === p.tankId)
            ? 'assigned'
            : 'unknown',
      },
    }))
    .sort((a, b) => a.title.localeCompare(b.title, 'tr', { numeric: true }));
  return (
    <>
      <RecordList
        title="Damızlık çiftler"
        searchLabel="Tank, çift veya tür ara"
        rows={rows}
        loading={!d.ready}
        error={d.error}
        primary={{
          label: 'Çift durumu',
          initial: 'active',
          options: [
            { id: 'active', name: 'Aktif' },
            { id: 'closed', name: 'Kapalı' },
          ],
        }}
        filters={[
          {
            key: 'location',
            label: 'Tank ataması',
            options: [
              { id: 'assigned', name: 'Tankı atanmış' },
              { id: 'unknown', name: 'Tankı atanmamış' },
            ],
          },
        ]}
        onAdd={d.ready && d.fish.ready ? () => setForm(true) : undefined}
        addLabel="Çift ekle"
        rowActions={(id) => {
          const pair = d.pairs.rows.find((item) => item.id === id);
          if (!pair) return [];
          const manage = {
            label: pair.isActive ? 'Düzenle' : 'Geçmiş',
            icon: pair.isActive ? ('edit-2' as const) : ('clock' as const),
            onPress: () => setEditing(pair),
          };
          return pair.isActive && d.ready
            ? [
                {
                  label: 'Yavru al',
                  icon: 'plus-circle',
                  onPress: () => setSpawn(pair),
                },
                manage,
              ]
            : [manage];
        }}
        open={(id) => setSelected(d.pairs.rows.find((item) => item.id === id))}
        summary={(items) => (
          <SummaryLine
            label="Aktif çift"
            value={number(items.filter((i) => i.status === 'active').length)}
          />
        )}
      />
      {selected && (
        <Dialog
          title={selected.pairCode || 'Damızlık çift'}
          onClose={() => setSelected(undefined)}
        >
          <Text style={styles.label}>
            {selected.maleFishName} / {selected.femaleFishName}
          </Text>
          <Text style={styles.muted}>
            {tankAddress(d.current.tanks, selected.tankId, selected.sectionId)}
          </Text>
          <SummaryLine
            label="Son yumurta"
            value={displayDate(
              d.batches.rows
                .filter((batch) => batch.pairId === selected.id)
                .map((batch) => batch.eggCollectedOn)
                .filter(Boolean)
                .sort()
                .at(-1),
            )}
          />
          <PairProductionPanel key={selected.id} pairId={selected.id} initialPeriod={initialPeriod} />
          {selected.isActive && d.ready && (
            <Button
              onPress={() => {
                setSpawn(selected);
                setSelected(undefined);
              }}
            >
              Yavru al
            </Button>
          )}
          <Button
            outline
            onPress={() => {
              setEditing(selected);
              setSelected(undefined);
            }}
          >
            Çift işlemleri
          </Button>
          {selected.isActive && selected.sourceColonyStockId && (
            <Button
              outline
              onPress={() => {
                setReturnPair(selected);
                setSelected(undefined);
                setReturnError('');
                returnOp.current = operationId();
              }}
            >
              Koloniye geri aktar
            </Button>
          )}
          <RemoveAction
            label="Çifti sil"
            message="Çift silinecek. Yumurta veya eşleşme geçmişi olan kayıtlar korunur."
            remove={async () => {
              const failed = await deleteRecords('pair', [selected.id]);
              if (failed.has(selected.id)) throw Error(failed.get(selected.id));
            }}
            onRemoved={() => setSelected(undefined)}
          />
        </Dialog>
      )}
      {returnPair && (
        <Dialog
          title="Koloniye geri aktar"
          onClose={() => setReturnPair(undefined)}
          busy={returnBusy}
        >
          <Notice warning>
            İki eş kaynak koloniye geri aktarılacak, eşleşme kapanacak. Yavru ve
            yumurta geçmişi korunur.
          </Notice>
          {!!returnError && <Notice warning>{returnError}</Notice>}
          <Button
            disabled={returnBusy}
            onPress={async () => {
              if (returnLock.current) return;
              returnLock.current = true;
              setReturnBusy(true);
              setReturnError('');
              try {
                await returnColonyPair(
                  returnPair.id,
                  returnOp.current,
                  calendarDay(new Date()),
                );
                setReturnPair(undefined);
              } catch (e) {
                setReturnError(errorMessage(e));
              } finally {
                returnLock.current = false;
                setReturnBusy(false);
              }
            }}
          >
            Geri aktar
          </Button>
        </Dialog>
      )}
      {form && <PairForm onClose={() => setForm(false)} />}
      {editing && (
        <PairManage
          pair={editing}
          initial="edit"
          onClose={() => setEditing(undefined)}
        />
      )}
      {spawn && (
        <SpawnForm
          pair={spawn}
          onClose={() => {
            setSpawn(undefined);
            onShortcutClose?.();
          }}
        />
      )}
    </>
  );
}

const stages = [
  { id: 'eggs', name: 'Yumurta' },
  { id: 'growing', name: 'Büyütme' },
  { id: 'ready', name: 'Hazır' },
  { id: 'closed', name: 'Kapalı' },
];

export function FryList({
  batchId,
  initial,
  initialPeriod,
  onShortcutClose,
}: {
  batchId?: string;
  initial?: 'transfer' | 'check';
  initialPeriod?: string;
  onShortcutClose?: () => void;
} = {}) {
  const d = useDataV2();
  const [intake, setIntake] = useState(false);
  const [selected, setSelected] = useState<FryBatch>();
  const [editing, setEditing] = useState<FryBatch>();
  const [history, setHistory] = useState<FryBatch>();
  const [shortcut, setShortcut] = useState(batchId);
  const shortcutBatch = d.batches.rows.find(
    (b) => b.id === shortcut && b.stage !== 'closed',
  );
  useEffect(() => {
    if (d.ready && shortcut) {
      setShortcut(undefined);
      if (shortcutBatch) setEditing(shortcutBatch);
    }
  }, [d.ready, shortcut, shortcutBatch]);
  const rows = [...d.batches.rows]
    .sort((a, b) =>
      (b.eggCollectedOn || '').localeCompare(a.eggCollectedOn || ''),
    )
    .map((batch) => ({
      id: batch.id,
      title: batch.fishTypeName || 'Yavru partisi',
      subtitle:
        (batch.sourceTankLabel || batch.pairCode || 'Çiftsiz') +
        ' → ' +
        tankAddress(d.current.tanks, batch.tankId, batch.sectionId),
      search: [
        batch.pairCode,
        batch.sourceTankLabel,
        displayDate(batch.eggCollectedOn),
      ]
        .filter(Boolean)
        .join(' '),
      status: batch.stage,
      value: batch.stage === 'eggs' ? 'Yumurta' : batchCount(batch),
      detail: batch.stage === 'closed' ? 'Kapalı' : undefined,
      tone:
        batch.stage !== 'closed' &&
        (batch.stage === 'eggs' || batch.countKind !== 'exact')
          ? ('warning' as const)
          : ('neutral' as const),
      tags: { source: batch.pairId ? 'pair' : 'intake', period: batch.eggCollectedOn || batch.intakeOn || '' },
    }));
  return (
    <>
      <RecordList
        title="Yavru takibi"
        searchLabel="Tank veya tür ara"
        rows={rows}
        loading={!d.ready}
        error={d.error}
        primary={{ label: 'Parti aşaması', options: stages }}
        initialFilters={initialPeriod ? { period: initialPeriod } : undefined}
        filters={[
          {
            key: 'period',
            label: 'Yumurta alma tarihi',
            options: reportYears().flatMap((year) => [
              { id: String(year), name: String(year) },
              ...Array.from({ length: 12 }, (_, i) => {
                const month = String(12 - i).padStart(2, '0');
                return { id: year + '-' + month, name: month + '/' + year };
              }),
            ]),
          },
          {
            key: 'source',
            label: 'Kaynak',
            options: [
              { id: 'pair', name: 'Çiftten' },
              { id: 'intake', name: 'Çiftsiz' },
            ],
          },
        ]}
        onAdd={d.ready && d.fish.ready ? () => setIntake(true) : undefined}
        addLabel="Çiftsiz yavru ekle"
        rowActions={(id) => {
          const batch = d.batches.rows.find((item) => item.id === id);
          if (!batch) return [];
          const past = {
            label: 'Geçmiş',
            icon: 'clock' as const,
            onPress: () => setHistory(batch),
          };
          const actionable =
            d.ready &&
            (batch.stage !== 'closed' ||
              batch.growoutCheckpoint ||
              (batch.firstCheck &&
                !batch.parentBatchId));
          return actionable
            ? [
                {
                  label: canReopenFailedHatch(batch) ? 'Yavru partisini geri aç' : 'Parti işlemi',
                  icon: 'edit-2',
                  onPress: () => setEditing(batch),
                },
                past,
              ]
            : [past];
        }}
        open={(id) =>
          setSelected(d.batches.rows.find((item) => item.id === id))
        }
        summary={(items) => (
          <>
            {stages.map((stage) => (
              <SummaryLine
                key={stage.id}
                label={stage.name}
                value={number(
                  items.filter((i) => i.status === stage.id).length,
                )}
              />
            ))}
          </>
        )}
      />
      {intake && <Intake onClose={() => setIntake(false)} />}
      {selected && (
        <Dialog
          title={selected.fishTypeName || 'Yavru partisi'}
          onClose={() => setSelected(undefined)}
        >
          <Text style={styles.label}>
            {tankAddress(d.current.tanks, selected.tankId, selected.sectionId)}
          </Text>
          <Text style={styles.muted}>
            {displayDate(selected.eggCollectedOn)} ·{' '}
            {stages.find((item) => item.id === selected.stage)?.name}
          </Text>
          <Button
            outline
            onPress={() => {
              setHistory(selected);
              setSelected(undefined);
            }}
          >
            Geçmiş
          </Button>
          {d.ready &&
            (selected.stage !== 'closed' ||
              selected.growoutCheckpoint ||
              (selected.firstCheck &&
                !selected.parentBatchId)) && (
              <Button
                onPress={() => {
                  setEditing(selected);
                  setSelected(undefined);
                }}
              >
                {canReopenFailedHatch(selected) ? 'Yavru partisini geri aç' : 'Parti işlemleri'}
              </Button>
            )}
          <RemoveAction
            label="Partiyi sil"
            message="Parti silinecek. İşlem görmüş veya başka partiye bağlı kayıtlar korunur."
            remove={async () => {
              const failed = await deleteRecords('batch', [selected.id]);
              if (failed.has(selected.id)) throw Error(failed.get(selected.id));
            }}
            onRemoved={() => setSelected(undefined)}
          />
        </Dialog>
      )}
      {editing && (
        <FryForm
          batch={editing}
          initial={editing.id === batchId ? initial : undefined}
          onClose={() => {
            setEditing(undefined);
            if (editing.id === batchId) onShortcutClose?.();
          }}
        />
      )}
      {history && (
        <FryHistory batch={history} onClose={() => setHistory(undefined)} />
      )}
    </>
  );
}

export function TasksList({ initialFilter }: { initialFilter?: string } = {}) {
  const d = useDataV2();
  const router = useRouter();
  const today = calendarDay(new Date());
  const tomorrow = shiftDay(today, 1);
  const tasks = productionTasks(d.batches.rows, d.pairs.rows, today);
  const states = new Map(d.taskStates.rows.map((state) => [state.taskId, state]));
  const byId = new Map(tasks.map((task) => [task.id, task]));
  const batches = new Map(d.batches.rows.map((batch) => [batch.id, batch]));
  const pairs = new Map(d.pairs.rows.map((pair) => [pair.id, pair]));
  const [id, setId] = useState('');
  const [change, setChange] = useState<ProductionTaskState['status']>();
  const [check, setCheck] = useState<FryBatch>();
  const [taskAction, setTaskAction] = useState<'check' | 'transfer'>('check');
  const [note, setNote] = useState('');
  const [until, setUntil] = useState(tomorrow);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const op = useRef('');
  const current = byId.get(id);
  const currentState = current && states.get(current.id);
  const ready = d.ready && d.batches.ready && d.pairs.ready && d.taskStates.ready;
  const taskStatus = (task: (typeof tasks)[number]) => productionTaskStatus(task, states.get(task.id), today);
  const actionLabel = (task: (typeof tasks)[number]) =>
    task.action === 'transfer' ? 'Yavru taşı' : task.kind === 'check' ? 'Sonucu gir' : 'Çifti aç';

  function openTask(task: (typeof tasks)[number]) {
    const batch = task.batchId ? batches.get(task.batchId) : undefined;
    setId('');
    setChange(undefined);
    if (batch) {
      setTaskAction(task.action || 'check');
      setCheck(batch);
    } else if (task.pairId) {
      router.navigate({ pathname: '/records', params: { screen: 'pairs', reviewPair: task.pairId } });
    }
  }

  function startChange(status: ProductionTaskState['status']) {
    setChange(status);
    setCalendarOpen(false);
    setNote('');
    setUntil(currentState?.until && currentState.until > today ? currentState.until : tomorrow);
    setError('');
    op.current = operationId();
  }

  async function apply() {
    if (!current || !change || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await productionTaskService.update(current, change, change === 'snoozed' ? until : null, note, op.current);
      setId('');
      setChange(undefined);
    } catch (issue) {
      setError(errorMessage(issue));
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  return (
    <>
      <RecordList
        title="İş takibi"
        searchLabel="Görev, tank veya çift ara"
        rows={ready ? tasks.map((task) => {
          const batch = task.batchId ? batches.get(task.batchId) : undefined;
          const pair = task.pairId ? pairs.get(task.pairId) : undefined;
          const state = states.get(task.id);
          const status = taskStatus(task);
          const tank = batch || pair;
          const address = tankAddress(d.current.tanks, tank?.tankId, tank?.sectionId);
          return {
            id: task.id,
            title: task.label,
            subtitle: batch?.sourceTankLabel ? batch.sourceTankLabel + ' → ' + address : address,
            search: task.pairCode,
            value: productionTaskStatusLabels[status],
            detail: [
              status === 'snoozed' ? displayDate(state?.until) : task.age == null ? '' : task.age + ' gün',
              state?.note,
            ].filter(Boolean).join(' · '),
            status,
            tone: status === 'overdue' || status === 'decision' ? 'warning' : 'neutral',
            tags: { kind: task.kind },
          };
        }) : []}
        primary={{
          label: 'Görev durumu',
          initial: productionTaskFilters.some((option) => option.id === initialFilter) ? initialFilter : 'active',
          reset: 'active',
          options: productionTaskFilters,
          matches: (row, value) => matchesProductionTaskStatus(row.status as keyof typeof productionTaskStatusLabels, value),
        }}
        filters={[{ key: 'kind', label: 'İş türü', options: productionTaskKinds }]}
        showClear
        loading={!ready}
        error={d.error || d.batches.error || d.pairs.error || d.taskStates.error}
        rowActions={(taskId) => {
          const task = byId.get(taskId);
          return task ? [{ label: actionLabel(task), icon: 'check-circle', onPress: () => openTask(task) }] : [];
        }}
        open={(taskId) => { setId(taskId); setChange(undefined); }}
      />
      {current && (
        <Dialog
          title={change === 'snoozed' ? 'İşi ertele' : change === 'done' ? 'İncelemeyi tamamla' : change === 'open' ? 'İşi yeniden aç' : current.label}
          onClose={() => { if (calendarOpen) setCalendarOpen(false); else { setId(''); setChange(undefined); } }}
          busy={busy}
        >
          {calendarOpen ? (
            <DateCalendar value={until} min={tomorrow}
              onSelect={(day) => { setUntil(day); setCalendarOpen(false); }}
              onClose={() => setCalendarOpen(false)} />
          ) : change ? (
            <>
              {change === 'snoozed' && (
                <>
                  <Text style={styles.label}>Tekrar gösterilecek gün · {displayDate(until)}</Text>
                  <Button outline onPress={() => setUntil(tomorrow)}>Yarın</Button>
                  <Button outline onPress={() => setCalendarOpen(true)}>Takvimden seç</Button>
                </>
              )}
              <Field label="Açıklama" value={note} onChangeText={setNote} />
              {!!error && <Notice warning>{error}</Notice>}
              <Button disabled={busy} onPress={apply}>Kaydet</Button>
              <Button disabled={busy} outline onPress={() => setChange(undefined)}>Vazgeç</Button>
            </>
          ) : (
            <>
              <Text style={styles.label}>{productionTaskStatusLabels[taskStatus(current)]}</Text>
              {taskStatus(current) === 'snoozed' && <Text style={styles.muted}>Tekrar gösterilecek gün · {displayDate(currentState?.until)}</Text>}
              {!!currentState?.note && <Text style={styles.muted}>{currentState.note}</Text>}
              <Button onPress={() => openTask(current)}>{actionLabel(current)}</Button>
              {current.trialDay !== 40 && (
                <>
                  <Button outline onPress={() => startChange('snoozed')}>Ertele</Button>
                  {current.kind === 'review' && <Button outline onPress={() => startChange('done')}>İncelemeyi tamamla</Button>}
                  {(taskStatus(current) === 'done' || taskStatus(current) === 'snoozed') &&
                    <Button outline onPress={() => startChange('open')}>Yeniden aç</Button>}
                </>
              )}
            </>
          )}
        </Dialog>
      )}
      {check && (
        <FryForm initial={taskAction} batch={check} onClose={() => setCheck(undefined)} />
      )}
    </>
  );
}
