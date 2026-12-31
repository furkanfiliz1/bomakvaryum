import { calendarDay } from './reportPeriod';
import type { BreedingPair, CountKind, FryBatch, FryMovement, ProductionTaskState, SpawnEvent } from '../types/breeding';
export const countLabels: Record<CountKind, string> = { unknown: 'Sayılmadı', estimated: 'Tahmini', exact: 'Net' };
export function batchCount(batch: Pick<FryBatch, 'quantity' | 'countKind'>) {
  return batch.countKind === 'unknown' || batch.quantity == null
    ? 'Sayılmadı'
    : (batch.countKind === 'estimated' ? '≈ ' : '') + batch.quantity.toLocaleString('tr-TR');
}
export function daysSince(day: string | null | undefined, today = calendarDay(new Date())) {
  if (!day) return null;
  const days = (Date.parse(today + 'T00:00:00Z') - Date.parse(day + 'T00:00:00Z')) / 86400000;
  return Number.isFinite(days) ? Math.floor(days) : null;
}
export function validDay(day: string, today = calendarDay(new Date())) {
  return /^\d{4}-\d\d-\d\d$/.test(day) && calendarDay(new Date(day + 'T12:00:00+03:00')) === day && day <= today;
}
export function wholeQuantity(value: unknown, zero = false) {
  if (value === '' || value == null) throw new Error('Adet girin.');
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < (zero ? 0 : 1)) throw new Error('Geçerli bir tam adet girin.');
  return n;
}

export const pairEndLabels = {
  male_replaced: 'Erkek değişti',
  female_replaced: 'Dişi değişti',
  death: 'Ölüm',
  sold: 'Satıldı',
  retired: 'Emekli / kapatıldı',
};

export const effectiveFirstCheck = (b: FryBatch) => b.firstCheckCorrection || b.firstCheck;
export function canReopenFailedHatch(batch: FryBatch) {
  return batch.schemaVersion === 1 && batch.stage === 'closed' && batch.quantity === 0 &&
    batch.firstCheck?.outcome === 'failed' && !batch.parentBatchId &&
    !batch.sourceBatchIds?.length && !batch.growoutCheckpoint && !batch.productionReleased &&
    !batch.reopenedAfterHatch;
}

export const effectiveGrowout = (b: FryBatch) => b.growoutCorrection || b.growoutCheckpoint;

export type PairTankFilter = '' | 'assigned' | 'unassigned';
export function matchesPairTank(pair: Pick<BreedingPair, 'tankId'>, filter: PairTankFilter) {
  // A missing tank document is not evidence that a stored assignment should be deleted.
  const assigned = typeof pair.tankId === 'string' && pair.tankId.trim().length > 0;
  return !filter || (filter === 'assigned' ? assigned : !assigned);
}

export function isTrial(pair: Pick<BreedingPair, 'trialStartedOn' | 'trialConfirmedOn'>) {
  return !!pair.trialStartedOn && !pair.trialConfirmedOn;
}
export function trialAge(pair: Pick<BreedingPair, 'trialStartedOn'>, today = calendarDay(new Date())) {
  return Math.max(0, daysSince(pair.trialStartedOn, today) ?? 0);
}
export function trialStatus(pair: BreedingPair, today = calendarDay(new Date())) {
  if (!isTrial(pair)) return '';
  const age = trialAge(pair, today);
  return (
    'Deneme · ' +
    age +
    '/40 gün' +
    (age >= 40 ? ' · karar gerekli' : age >= 30 ? ' · 30. gün kontrolü' : age >= 20 ? ' · 20. gün kontrolü' : '')
  );
}
const eggDay = (batch: FryBatch) => batch.sourceEggCollectedOn || batch.eggCollectedOn || '';
const hatchOutcome = (batch: FryBatch) => effectiveFirstCheck(batch)?.outcome || 'pending';

function pairEggBatches(pairId: string, batches: FryBatch[], period = '', pair?: BreedingPair) {
  const eligible = (date: string) => !pair?.trialStartedOn || date < pair.trialStartedOn ||
    (!!pair.trialConfirmedOn && date >= pair.trialConfirmedOn);
  const roots = batches.filter(
    (b) =>
      (b.sourcePairId || b.pairId) === pairId &&
      !b.parentBatchId &&
      b.trackingVersion === 1 &&
      eggDay(b).startsWith(period) &&
      eligible(eggDay(b)),
  );
  return [...new Map(roots.map((batch) => [batch.spawnEventId || batch.id, batch])).values()];
}

const recentEggs = (roots: FryBatch[]) => [...roots].sort((a, b) =>
  eggDay(b).localeCompare(eggDay(a)) || b.id.localeCompare(a.id),
).slice(0, 3);
const needsPairReview = (recent: FryBatch[]) =>
  recent.length === 3 && recent.every((batch) => hatchOutcome(batch) === 'failed');

export const hatchOutcomeLabels = { swimming: 'Çıktı', failed: 'Çıkmadı', pending: 'Bekliyor' };

export function pairHatchSummary(pairId: string, batches: FryBatch[], pair?: BreedingPair, period = '') {
  const roots = pairEggBatches(pairId, batches, period, pair);
  const recent = recentEggs(roots);
  const hatched = roots.filter((batch) => hatchOutcome(batch) === 'swimming');
  const resolved = roots.filter((batch) => hatchOutcome(batch) !== 'pending').length;
  const latestHatch = hatched.map(effectiveFirstCheck)
    .filter((check): check is NonNullable<typeof check> => !!check?.date)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
  const reviewEggs = period ? recentEggs(pairEggBatches(pairId, batches, '', pair)) : recent;
  const status = pair?.isActive && !isTrial(pair) && needsPairReview(reviewEggs)
    ? 'İncele'
    : resolved < 3 ? 'Veri az' : null;
  return {
    hatched: hatched.length,
    resolved,
    rate: resolved ? Math.round(hatched.length * 100 / resolved) : null,
    recent: recent.map(hatchOutcome).reverse(),
    lastEgg: recent[0] ? eggDay(recent[0]) : '',
    latestHatch,
    status,
  };
}

export function pairPerformance(pairId: string, batches: FryBatch[], period = '', pair?: BreedingPair) {
  // Exclude eggs collected during the evaluation phase, including after later promotion.
  const eligible = (date: string) =>
    !pair?.trialStartedOn || date < pair.trialStartedOn || (!!pair.trialConfirmedOn && date >= pair.trialConfirmedOn);

  const measured = [
    ...new Map(
      batches
        .map(effectiveGrowout)
        .filter(
          (c): c is NonNullable<typeof c> =>
            !!c && c.pairId === pairId && c.eggCollectedOn.startsWith(period) && eligible(c.eggCollectedOn),
        )
        .map((c) => [c.operationId, c]),
    ).values(),
  ];
  const ages = measured
    .filter((c) => !!c.freeSwimmingOn && c.freeSwimmingOn >= c.eggCollectedOn)
    .map((c) => daysSince(c.freeSwimmingOn, c.date))
    .filter((n): n is number => n != null && n >= 0);
  const outcomes = pairEggBatches(pairId, batches, period, pair);
  const resolved = outcomes.filter((b) => {
    const outcome = effectiveFirstCheck(b)?.outcome;
    return outcome === 'swimming' || outcome === 'failed';
  });
  const hatched = resolved.filter((b) => effectiveFirstCheck(b)?.outcome === 'swimming');
  const hatchCounts = hatched.map(effectiveFirstCheck).filter((c): c is NonNullable<typeof c> => !!c);
  return {
    total: outcomes.length,
    checked: resolved.length,
    swimming: hatched.length,
    failed: resolved.length - hatched.length,
    pending: outcomes.length - resolved.length,
    hatchExact: hatchCounts.filter((c) => c.countKind === 'exact').reduce((n, c) => n + (c.quantity ?? 0), 0),
    hatchEstimated: hatchCounts.filter((c) => c.countKind === 'estimated').reduce((n, c) => n + (c.quantity ?? 0), 0),
    exact: measured.filter((c) => c.countKind === 'exact').reduce((n, c) => n + (c.quantity || 0), 0),
    estimated: measured.filter((c) => c.countKind === 'estimated').reduce((n, c) => n + (c.quantity || 0), 0),
    growoutCount: measured.length,
    minAge: ages.length ? Math.min(...ages) : null,
    maxAge: ages.length ? Math.max(...ages) : null,
  };
}

// The egg collection day is the explicit business clock. Unknown/mixed ages never
// produce an exact-day warning or automatic grade transition.
export function growoutAge(batch: FryBatch, day = calendarDay(new Date())) {
  if (batch.mixedAges || batch.ageUncertain || !batch.eggCollectedOn || !validDay(batch.eggCollectedOn, day)) return null;
  return daysSince(batch.eggCollectedOn, day);
}
export function needsGrowout(batch: FryBatch, day = calendarDay(new Date())) {
  const age = growoutAge(batch, day);
  return batch.schemaVersion === 1 && batch.stage === 'growing' && !batch.productionReleased && !batch.growoutCheckpoint &&
    !batch.growoutTransferredOn && (!batch.grade || ['Piç', 'Piç üstü'].includes(batch.grade)) &&
    age != null && age >= 25;
}

export interface ProductionTask {
  id: string;
  kind: 'check' | 'review';
  action?: 'transfer';
  pairId: string | null;
  pairCode: string;
  batchId?: string;
  label: string;
  age: number | null;
  overdue: boolean;
  trialDay?: 20 | 30 | 40;
}
export function productionTasks(
  batches: FryBatch[],
  pairs: import('../types/breeding').BreedingPair[],
  today = calendarDay(new Date()),
): ProductionTask[] {
  const tracked = batches.filter((b) => b.trackingVersion === 1 && !b.parentBatchId && !b.sourceBatchIds?.length);
  const tasks: ProductionTask[] = tracked
    .filter(
      (b) =>
        b.stage !== 'closed' &&
        !b.firstCheck &&
        !b.productionReleased &&
        !b.growoutCheckpoint &&
        (daysSince(b.eggCollectedOn, today) ?? -1) >= 4 &&
        (!b.latestCheck || b.latestCheck.date < today),
    )
    .map((b) => ({
      id: b.spawnEventId + ':first-check',
      kind: 'check',
      pairId: b.pairId,
      pairCode: b.pairCode,
      batchId: b.id,
      label: 'Çıktı / çıkmadı sonucunu gir',
      age: daysSince(b.eggCollectedOn, today),
      overdue: (daysSince(b.eggCollectedOn, today) || 0) > 7,
    }));
  for (const b of batches.filter((b) => needsGrowout(b, today))) {
    const age = growoutAge(b, today)!;
    tasks.push({
      id: b.id + ':growout-transfer',
      kind: 'check',
      action: 'transfer',
      pairId: b.pairId,
      pairCode: b.pairCode,
      batchId: b.id,
      label: age >= 30 ? 'Büyütme tankına taşıma gecikti' : 'Büyütme tankına taşıma zamanı',
      age,
      overdue: age >= 30,
    });
  }
  for (const pair of pairs.filter((p) => p.isActive)) {
    if (isTrial(pair)) {
      const age = trialAge(pair, today);
      const milestone = age >= 40 ? 40 : age >= 30 ? 30 : age >= 20 ? 20 : undefined;
      if (milestone)
        tasks.push({
          id: pair.id + ':trial:' + pair.trialStartedOn + ':' + milestone,
          kind: 'review',
          pairId: pair.id,
          pairCode: pair.pairCode,
          label:
            milestone === 40
              ? '40. gün · üretime al, eş değiştir veya kapat'
              : milestone + '. gün · deneme çiftini kontrol et',
          age,
          overdue: age >= 40 || age > milestone,
          trialDay: milestone,
        });
      continue;
    }
    const latest = recentEggs(pairEggBatches(pair.id, batches, '', pair));
    if (needsPairReview(latest))
      tasks.push({
        id: pair.id + ':review:' + latest.map((b) => b.spawnEventId || b.id).join(':'),
        kind: 'review',
        pairId: pair.id,
        pairCode: pair.pairCode,
        label: 'Son üç yumurtada olumsuz sonuç · çifti incele',
        age: null,
        overdue: true,
      });
  }
  return tasks.sort((a, b) => Number(b.overdue) - Number(a.overdue) || (b.age || 0) - (a.age || 0));
}

export const productionTaskStatusLabels = {
  due: 'Kontrol zamanı',
  overdue: 'Gecikmiş',
  decision: 'Karar gerekli',
  snoozed: 'Ertelendi',
  done: 'İnceleme tamamlandı',
};

export const productionTaskFilters = [
  { id: 'active', name: 'Bekleyenler' },
  { id: 'due', name: 'Kontrol zamanı' },
  { id: 'overdue', name: 'Gecikenler' },
  { id: 'snoozed', name: 'Ertelenenler' },
  { id: 'done', name: 'Tamamlananlar' },
];

export const productionTaskKinds = [
  { id: 'check', name: 'Yavru kontrolü' },
  { id: 'review', name: 'Çift kontrolü' },
];

export function productionTaskStatus(
  task: ProductionTask,
  state?: ProductionTaskState,
  today = calendarDay(new Date()),
): keyof typeof productionTaskStatusLabels {
  if (task.trialDay === 40) return 'decision';
  if (state?.status === 'done') return 'done';
  if (state?.status === 'snoozed' && state.until && state.until > today) return 'snoozed';
  return task.overdue ? 'overdue' : 'due';
}

export function matchesProductionTaskStatus(status: keyof typeof productionTaskStatusLabels, filter: string) {
  if (!filter) return true;
  if (filter === 'active') return status !== 'snoozed' && status !== 'done';
  if (filter === 'overdue') return status === 'overdue' || status === 'decision';
  return status === filter;
}

export function visibleProductionTasks(
  tasks: ProductionTask[],
  states: ProductionTaskState[],
  today = calendarDay(new Date()),
) {
  const byId = new Map(states.map((state) => [state.taskId, state]));
  return tasks.filter((task) => matchesProductionTaskStatus(productionTaskStatus(task, byId.get(task.id), today), 'active'));
}

// Match by immutable pair/source identifiers, never by a reused display code.
export function pairFryHistory(pairId: string, batches: FryBatch[], events: SpawnEvent[]) {
  const pairEvents = events.filter((e) => e.pairId === pairId);
  const linkedIds = new Set(pairEvents.map((e) => e.fryBatchId).filter(Boolean));
  const linkedEvents = new Set(pairEvents.map((e) => e.id));
  const rows = batches.filter(
    (b) => b.pairId === pairId || b.sourcePairId === pairId || linkedIds.has(b.id) || linkedEvents.has(b.spawnEventId),
  );
  const covered = new Set(rows.map((b) => b.spawnEventId));
  const rowIds = new Set(rows.map((b) => b.id));
  return {
    batches: [...rows].sort((a, b) => (b.eggCollectedOn || '').localeCompare(a.eggCollectedOn || '')),
    events: pairEvents.filter((e) => !covered.has(e.id) && !rowIds.has(e.fryBatchId || '')),
  };
}

/** Legacy documents are displayed independently: no fabricated batches, counts or ages. */
export function legacyFryRows(
  events: SpawnEvent[],
  pairs: BreedingPair[],
  query = '',
  period = '',
  tankFilter: PairTankFilter = '',
) {
  const byId = new Map(pairs.map((pair) => [pair.id, pair]));
  const safeDay = (value: SpawnEvent['date'] | SpawnEvent['createdAt']) => {
    try {
      return calendarDay(value);
    } catch {
      return '';
    }
  };
  const search = query.trim().toLocaleLowerCase('tr-TR');
  return events
    .filter((event) => event.schemaVersion !== 1)
    .map((event) => ({
      event,
      id: event.id,
      pair: event.pairId ? byId.get(event.pairId) : undefined,
      day: safeDay(event.eggCollectedOn) || safeDay(event.date) || safeDay(event.createdAt),
    }))
    .filter(
      ({ event, pair, day }) =>
        (!period || day.startsWith(period)) &&
        (!tankFilter || (!!pair && matchesPairTank(pair, tankFilter))) &&
        [event.id, event.pairId, pair?.pairCode, pair?.maleFishName, pair?.femaleFishName, day]
          .join(' ')
          .toLocaleLowerCase('tr-TR')
          .includes(search),
    )
    .sort((a, b) => b.day.localeCompare(a.day) || a.id.localeCompare(b.id));
}




export function fryMovementAge(movement: FryMovement, batch: FryBatch) {
  if (movement.type !== 'transfer' && movement.type !== 'split') return '';
  if (typeof movement.ageDays === 'number') return movement.ageDays + '. gün';
  if (movement.ageUncertain || batch.mixedAges || batch.ageUncertain) return 'Yaş belirsiz';
  const age = batch.eggCollectedOn ? daysSince(batch.eggCollectedOn, movement.date) : null;
  return age != null && age >= 0 ? age + '. gün' : '';
}

export function fryMovementSummary(movements: FryMovement[]) {
  const result = { lossExact: 0, lossEstimated: 0, lossUnclassified: 0, countChanges: 0, transfers: 0 };
  for (const movement of movements) {
    if (movement.type === 'loss' && movement.quantity != null) {
      if (movement.countKind === 'exact') result.lossExact += movement.quantity;
      else if (movement.countKind === 'estimated') result.lossEstimated += movement.quantity;
      else result.lossUnclassified += movement.quantity;
    } else if (movement.type === 'count' ||
      (movement.type === 'transfer' && movement.quantity != null)) {
      result.countChanges += 1;
    }
    if (movement.type === 'transfer' || movement.type === 'split') result.transfers += 1;
  }
  return result;
}
