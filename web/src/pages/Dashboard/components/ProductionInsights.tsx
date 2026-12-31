import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Box, Button, Paper, Stack, Typography, Tooltip } from '@mui/material';
import CalculateOutlined from '@mui/icons-material/CalculateOutlined';
import StraightenOutlined from '@mui/icons-material/StraightenOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { TaskChip } from './TaskChip';
import { dashboardForecastValue, dashboardProduction } from '../../../utils/dashboardSummary';
import { countAlerts } from '../../../utils/dashboardAlerts';
import { useNavigate } from 'react-router-dom';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../../config/firebase';
import type { BreedingPair, FryBatch } from '../../../types/breeding';
import type { Fish } from '../../../types/fish';
import type { TankStock } from '../../../types/tank';
import { growthForecast, type GrowthMovement } from '../../../utils/growthForecast';
import { gradeLabel } from '../../../utils/partitions';
import { calendarDay, displayDate } from '../../../utils/reportPeriod';
import { formatTurkishCurrency } from '../../../utils/currency';

const number = (n: number) => n.toLocaleString('tr-TR');
const count = (rows: { quantity: number; estimated?: boolean }[]) =>
  number(rows.filter((s) => !s.estimated).reduce((n, s) => n + s.quantity, 0)) +
  ' net · ≈ ' +
  number(rows.filter((s) => s.estimated).reduce((n, s) => n + s.quantity, 0));
const tankLabel = (s: { tankName?: string; sectionName?: string }) =>
  [s.tankName || 'Tank', s.sectionName].filter(Boolean).join(' / ');

export function ProductionInsights({
  stocks,
  fishes,
  inventoryReady,
  detailed,
  period,
  batches,
  pairs,
  productionError,
  children,
}: {
  stocks: TankStock[];
  fishes: Fish[];
  inventoryReady: boolean;
  detailed: boolean;
  period: string;
  batches?: FryBatch[];
  pairs?: BreedingPair[];
  productionError: boolean;
  children?: ReactNode;
}) {
  const navigate = useNavigate();
  const [movements, setMovements] = useState<GrowthMovement[] | null>(null);
  const [movementError, setMovementError] = useState(false);
  const [today, setToday] = useState(() => calendarDay(new Date()));
  useEffect(() => {
    const stopMovements = onSnapshot(
      query(collection(db, 'tankMovements'), where('type', 'in', ['grade', 'transfer'])),
      (snap) => {
        setMovements(snap.docs.map((d) => {
          const row = d.data();
          let day = '';
          try { day = calendarDay(row.at); } catch { /* Invalid legacy dates are not measurements. */ }
          return { ...row, day } as GrowthMovement;
        }));
        setMovementError(false);
      },
      () => setMovementError(true),
    );
    const timer = window.setInterval(() => setToday(calendarDay(new Date())), 60000);
    return () => { stopMovements(); window.clearInterval(timer); };
  }, []);
  const { rows: counting, locations } = countAlerts(stocks);
  const production = detailed && batches && pairs ? dashboardProduction(batches, pairs, period, today) : undefined;
  const forecast = inventoryReady && movements && !movementError
    ? growthForecast(stocks, movements, today) : null;
  const predicted = forecast?.nextMonth || [];
  const forecastValue = dashboardForecastValue(predicted, fishes);

  function openStock(id: string | undefined, kind: 'count' | 'regrade', close: () => void) {
    if (!id) return;
    close();
    navigate('/tank-stocks', { state: { stockAlert: { id, kind } } });
  }
  return (
    <>
      <Box
        aria-label="Bekleyen işler"
        sx={{
          display: 'flex', alignItems: 'center', gap: 1, px: 1, py: 0.5, mb: 2,
          border: '1px solid', borderColor: 'divider', borderRadius: 2, bgcolor: 'background.paper',
          overflowX: 'auto', '&:empty': { display: 'none' },
        }}
      >
        {inventoryReady && (
          <TaskChip label="Sayım" icon={<CalculateOutlined />} count={locations} title={locations + ' akvaryum · ' + counting.length + ' grup'}>
            {(close) => counting.map((s) => (
              <Box key={s.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.75, borderBottom: '1px solid', borderColor: 'divider' }}>
                <Box flex={1}>
                  <Typography variant="body2" fontWeight={600}>{tankLabel(s)} · {s.fishTypeName}</Typography>
                  <Typography variant="caption" color="text.secondary">{gradeLabel(s.grade)} · {s.unknown ? 'Sayılmadı' : '≈ ' + number(s.quantity)}</Typography>
                </Box>
                <Button size="small" disabled={!s.id} onClick={() => openStock(s.id, 'count', close)}>Say</Button>
              </Box>
            ))}
          </TaskChip>
        )}
        {movementError ? (
          <TaskChip label="Boylama bağlantısı" icon={<ErrorOutline />} urgent>
            {() => <Typography variant="body2">Boylama geçmişi okunamadı.</Typography>}
          </TaskChip>
        ) : !!forecast?.grading.length && (
          <TaskChip label="Boylama" icon={<StraightenOutlined />} count={forecast.grading.length} urgent={forecast.grading.some((r) => r.overdue)}>
            {(close) => forecast.grading.map((r) => (
              <Box key={r.stock.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 0.75, borderBottom: '1px solid', borderColor: 'divider' }}>
                <Box flex={1}>
                  <Typography variant="body2" fontWeight={600}>{tankLabel(r.stock)} · {r.stock.fishTypeName}</Typography>
                  <Typography variant="caption" color="text.secondary">{gradeLabel(r.stock.grade)} → {gradeLabel(r.target)} · {displayDate(r.day)}</Typography>
                </Box>
                <Button size="small" disabled={!r.stock.id || r.stock.unknown} onClick={() => openStock(r.stock.id, 'regrade', close)}>Boyla</Button>
              </Box>
            ))}
          </TaskChip>
        )}
        {children}
      </Box>
      {detailed && (
        <Stack spacing={2} mb={2}>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={700}>Üretim sonuçları · {period || 'Tüm dönemler'}</Typography>
            {productionError ? <Alert severity="warning">Üretim kayıtları okunamadı.</Alert> : !production ?
              <Typography variant="body2">Üretim verisi yükleniyor…</Typography> :
              <Stack spacing={0.75} mt={1}>
                <Typography variant="body2">
                  {number(production.eggs.events)} yumurtlama kaydı · {number(production.eggs.exact)} net yumurta · ≈ {number(production.eggs.estimated)} tahmini · {number(production.eggs.unknown)} adedi bilinmeyen kayıt
                </Typography>
                <Typography variant="body2">
                  Çift çıkım sonuçları · {number(production.swimming)} çıktı / {number(production.failed)} çıkmadı / {number(production.pending)} bekliyor
                </Typography>
                <Typography variant="body2">Çıkım adedi · {number(production.hatchExact)} net / ≈ {number(production.hatchEstimated)} tahmini</Typography>
                <Typography variant="body2">Büyütmeye çıkan · {number(production.exact)} net / ≈ {number(production.estimated)} tahmini</Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap">
                  <Button size="small" onClick={() => navigate('/breeding-pairs')}>Damızlık çiftler</Button>
                  <Button size="small" onClick={() => navigate('/fry-batches')}>Yavru takibi</Button>
                </Stack>
              </Stack>}
          </Paper>
          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={700}>Gelecek ay satış boyu tahmini <Tooltip title="En az üç bağımsız geçmiş parti gerekir. Güncel stok, dönem filtresinden bağımsızdır. Potansiyel değer satış boyu fiyatıdır, gerçekleşmiş gelir değildir."><InfoOutlined fontSize="inherit" /></Tooltip></Typography>
            {movementError ? <Alert severity="warning">Boylama geçmişi okunamadı.</Alert> : !forecast ?
              <Typography variant="body2">Stok ve boylama geçmişi yükleniyor…</Typography> : (
                <Stack spacing={1} mt={1}>
                  <Typography variant="body2">{displayDate(forecast.monthStart)} – {displayDate(forecast.monthEnd)}</Typography>
                  <Typography fontWeight={700}>Şu anda hazır: {count(forecast.ready)}</Typography>
                  {forecast.nextMonth.length ? (
                    <>
                      <Typography fontWeight={700}>Gelecek ay: {count(predicted.map((r) => r.stock))}</Typography>
                      <Typography variant="body2">Potansiyel değer: {formatTurkishCurrency(forecastValue.total)}{forecastValue.unpriced ? ' · ' + forecastValue.unpriced + ' fiyatı eksik grup' : ''}</Typography>
                      {forecastValue.groups.map(({ name, rows, value }) => (
                        <Box key={rows[0].stock.fishTypeId} sx={{ borderTop: '1px solid', borderColor: 'divider', pt: 1 }}>
                          <Typography fontWeight={600}>{name} · {count(rows.map((r) => r.stock))}</Typography>
                          <Typography variant="body2" color="text.secondary">{formatTurkishCurrency(value)} · {rows.map((r) => r.estimate?.day).filter(Boolean).sort()[0]?.split('-').reverse().join('.')} itibarıyla</Typography>
                        </Box>
                      ))}
                    </>
                  ) : <Typography variant="body2">Güvenilir tahmin henüz yok.</Typography>}
                  <Typography variant="caption" color="text.secondary">
                    {forecast.uncertain > 0 ? forecast.uncertain + ' grup için veri yetersiz. ' : ''}
                    {forecast.overdue > 0 ? forecast.overdue + ' grup satış boyu kontrolü bekliyor.' : ''}
                  </Typography>
                </Stack>
              )}
          </Paper>
        </Stack>
      )}
    </>
  );
}
