import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import type { SpawnEvent } from '../types/breeding';
import { breedingService } from '../services/breedingService';
import { batchCount, hatchOutcomeLabels, pairHatchSummary, pairPerformance } from '../utils/breeding';
import { displayDate, reportYears } from '../utils/reportPeriod';
import { activeBatchDetails, pairProduction } from '../utils/pairProduction';
import { useDataV2 } from './data';
import { Btn, Card, Choice, ui } from './ui';

const periods = [
  { id: '', name: 'Tüm dönemler' },
  ...reportYears().flatMap((year) => [
    { id: String(year), name: String(year) },
    ...Array.from({ length: 12 }, (_, index) => {
      const month = String(index + 1).padStart(2, '0');
      return { id: year + '-' + month, name: month + '/' + year };
    }),
  ]),
];

export function PairProductionPanel({ pairId, initialPeriod = '' }: { pairId: string; initialPeriod?: string }) {
  const { batches, pairs, view } = useDataV2();
  const [period, setPeriod] = useState(initialPeriod);
  const [events, setEvents] = useState<SpawnEvent[]>();
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let disposed = false;
    breedingService.getPairSpawnEvents(pairId)
      .then((rows) => { if (!disposed) setEvents(rows); })
      .catch(() => { if (!disposed) setError(true); });
    return () => { disposed = true; };
  }, [pairId, retry]);
  const { active, eggs } = pairProduction(pairId, batches.rows, events || []);
  const pair = pairs.rows.find((p) => p.id === pairId);
  const summary = pairHatchSummary(pairId, batches.rows, pair, period);
  const metrics = pairPerformance(pairId, batches.rows, period, pair);
  return (
    <>
      {batches.ready && pairs.ready && (
        <Card>
          <Text style={ui.label}>Çift değerlendirmesi</Text>
          <Choice label="Analiz dönemi" value={period} options={periods} onChange={setPeriod} />
          <Text style={ui.label}>
            Çıkım başarısı: {summary.rate == null ? '—' : `${summary.hatched}/${summary.resolved} (%${summary.rate})`}
          </Text>
          {!!summary.status && <Text style={ui.muted}>İnceleme durumu · {summary.status}</Text>}
          <Text style={ui.muted}>Son 3 parti: {summary.recent.map((outcome) => hatchOutcomeLabels[outcome]).join(' → ') || '—'}</Text>
          <Text style={ui.muted}>
            Son çıkım: {summary.latestHatch ? `${batchCount(summary.latestHatch)} · ${displayDate(summary.latestHatch.date)}` : '—'}
          </Text>
          <Text style={ui.muted}>Son yumurta: {summary.lastEgg ? displayDate(summary.lastEgg) : '—'}</Text>
          <Text style={ui.muted}>{metrics.swimming} çıktı · {metrics.failed} çıkmadı · {metrics.pending} bekliyor</Text>
          <Text style={ui.muted}>Çıkım adedi · {metrics.hatchExact} net / ≈ {metrics.hatchEstimated} tahmini</Text>
          <Text style={ui.muted}>Büyütmeye çıkan · {metrics.exact} net / ≈ {metrics.estimated} tahmini</Text>
          <Text style={ui.muted}>
            {metrics.growoutCount} büyütme ölçümü · Serbest yüzüşten büyütmeye {metrics.minAge == null ? '—' : `${metrics.minAge}–${metrics.maxAge} gün`}
          </Text>
        </Card>
      )}
      <Text style={ui.label}>Aktif yumurta ve yavrular</Text>
      {!active.length && <Text style={ui.muted}>Aktif parti yok.</Text>}
      {active.map((batch) => {
        const detail = activeBatchDetails(batch, view.tanks);
        return (
          <Card key={batch.id}>
            <Text style={ui.label}>{detail.title} · {detail.count}</Text>
            <Text style={ui.muted}>
              {detail.tank} · {displayDate(detail.day)}{detail.group && ' · ' + detail.group}
            </Text>
          </Card>
        );
      })}
      <Text style={ui.label}>Yumurta geçmişi</Text>
      {error && <Btn alt label="Geçmiş yüklenemedi · Tekrar dene" onPress={() => { setError(false); setRetry((n) => n + 1); }} />}
      {!events && !error && <Text style={ui.muted}>Geçmiş yükleniyor…</Text>}
      {!!events && !eggs.length && <Text style={ui.muted}>Yumurta kaydı yok.</Text>}
      {eggs.map((egg) => (
        <Text key={egg.id} style={ui.muted}>
          {displayDate(egg.day)} · {egg.label} · {egg.count}{egg.result && ' · ' + egg.result}
        </Text>
      ))}
    </>
  );
}

