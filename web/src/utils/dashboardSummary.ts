import type { BreedingPair, FryBatch, ProductionTaskState } from '../types/breeding';
import type { Fish } from '../types/fish';
import type { growthForecast } from './growthForecast';
import type { TankStock } from '../types/tank';
import { effectiveGrowout, matchesProductionTaskStatus, pairPerformance, productionTasks, productionTaskStatus } from './breeding';
import { estimatedSaleValue } from './stockPurpose';

export function dashboardStock(stocks: TankStock[]) {
  const exact = stocks.filter((s) => !s.unknown && !s.estimated);
  const estimated = stocks.filter((s) => !s.unknown && s.estimated);
  const groups = new Map<
    string,
    { name: string; exact: number; estimated: number; unknown: number }
  >();
  for (const stock of stocks) {
    const key = stock.fishTypeId || stock.fishTypeName || 'unknown';
    const row = groups.get(key) || {
      name: stock.fishTypeName || 'Belirsiz',
      exact: 0,
      estimated: 0,
      unknown: 0,
    };
    if (stock.unknown) row.unknown++;
    else row[stock.estimated ? 'estimated' : 'exact'] += stock.quantity;
    groups.set(key, row);
  }
  return {
    exact: exact.reduce((n, s) => n + s.quantity, 0),
    estimated: estimated.reduce((n, s) => n + s.quantity, 0),
    unknown: stocks.filter((s) => s.unknown).length,
    purchaseCost: exact.reduce(
      (n, s) => n + s.quantity * Number(s.unitCost || 0),
      0,
    ),
    exactSaleValue: exact.reduce((n, s) => n + estimatedSaleValue(s), 0),
    estimatedSaleValue: estimated.reduce(
      (n, s) => n + estimatedSaleValue(s),
      0,
    ),
    groups: [...groups.values()].sort((a, b) =>
      a.name.localeCompare(b.name, 'tr'),
    ),
  };
}

export function dashboardEggs(
  batches: FryBatch[],
  period: string,
  today: string,
) {
  const eggs = [
    ...new Map(
      batches
        .filter(
          (b) =>
            b.trackingVersion === 1 &&
            !b.parentBatchId &&
            !b.sourceBatchIds?.length &&
            b.intakeKind !== 'existing' &&
            b.spawnEventId &&
            b.eggCollectedOn &&
            b.eggCollectedOn.startsWith(period) &&
            b.eggCollectedOn <= today,
        )
        .map((b) => [b.spawnEventId, b]),
    ).values(),
  ];
  return {
    events: eggs.length,
    exact: eggs
      .filter((b) => b.eggCountKind === 'exact' && b.eggQuantity != null)
      .reduce((n, b) => n + (b.eggQuantity || 0), 0),
    estimated: eggs
      .filter((b) => b.eggCountKind === 'estimated' && b.eggQuantity != null)
      .reduce((n, b) => n + (b.eggQuantity || 0), 0),
    unknown: eggs.filter(
      (b) => b.eggCountKind === 'unknown' || b.eggQuantity == null,
    ).length,
  };
}

export function dashboardTasks(batches: FryBatch[], pairs: BreedingPair[], states: ProductionTaskState[], today: string) {
  const byId = new Map(states.map((state) => [state.taskId, state]));
  const tasks = productionTasks(batches, pairs, today).map((task) => ({
    task,
    status: productionTaskStatus(task, byId.get(task.id), today),
  })).filter(({ status }) => matchesProductionTaskStatus(status, 'active'));
  return {
    active: tasks.map(({ task }) => task),
    due: tasks.filter(({ status }) => matchesProductionTaskStatus(status, 'due')).length,
    overdue: tasks.filter(({ status }) => matchesProductionTaskStatus(status, 'overdue')).length,
  };
}

export function dashboardProduction(batches: FryBatch[], pairs: BreedingPair[], period: string, today: string) {
  const byPair = new Map<string, FryBatch[]>();
  for (const batch of batches) {
    const growout = effectiveGrowout(batch);
    const source = batch.sourcePairId || batch.pairId;
    const ids = new Set([source, growout?.pairId]);
    for (const id of ids) {
      if (!id) continue;
      const pairBatches = byPair.get(id) || [];
      pairBatches.push(batch);
      byPair.set(id, pairBatches);
    }
  }
  const outcomes = { swimming: 0, failed: 0, pending: 0, hatchExact: 0, hatchEstimated: 0, exact: 0, estimated: 0 };
  for (const pair of pairs) {
    const rows = byPair.get(pair.id);
    if (!rows) continue;
    const metrics = pairPerformance(pair.id, rows, period, pair);
    for (const key of Object.keys(outcomes) as (keyof typeof outcomes)[]) outcomes[key] += metrics[key];
  }
  return {
    eggs: dashboardEggs(batches, period, today),
    ...outcomes,
  };
}

export function dashboardForecastValue(rows: ReturnType<typeof growthForecast>['nextMonth'], fishes: Fish[]) {
  const prices = new Map(fishes.map((fish) => [fish.id, Number(fish.gradePrices?.['Satış'] || 0)]));
  const grouped = new Map<string, { name: string; rows: typeof rows; value: number }>();
  let total = 0, unpriced = 0;
  for (const row of rows) {
    const id = row.stock.fishTypeId;
    const price = prices.get(id) || 0;
    const value = price > 0 ? row.stock.quantity * price : 0;
    if (price <= 0) unpriced++;
    total += value;
    const group = grouped.get(id) || { name: row.stock.fishTypeName || id, rows: [], value: 0 };
    group.rows.push(row);
    group.value += value;
    grouped.set(id, group);
  }
  return { total, unpriced, groups: [...grouped.values()] };
}
