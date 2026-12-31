import { productionTaskService } from '../../../services/productionTaskService';
import { useEffect, useState } from 'react';
import { Button, Box, Typography } from '@mui/material';
import EggOutlined from '@mui/icons-material/EggOutlined';
import FavoriteBorder from '@mui/icons-material/FavoriteBorder';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import { useNavigate } from 'react-router-dom';
import { breedingService } from '../../../services/breedingService';
import { BreedingPair, FryBatch, ProductionTaskState } from '../../../types/breeding';
import { dashboardTasks } from '../../../utils/dashboardSummary';
import { calendarDay } from '../../../utils/reportPeriod';
import { splitProductionAlerts } from '../../../utils/dashboardAlerts';
import { TaskChip } from './TaskChip';

export function useDashboardProduction() {
  const [batches, setBatches] = useState<FryBatch[]>();
  const [openBatches, setOpenBatches] = useState<FryBatch[]>();
  const [taskStates, setTaskStates] = useState<ProductionTaskState[]>();
  const [pairs, setPairs] = useState<BreedingPair[]>();
  const [error, setError] = useState(false);
  const [today, setToday] = useState(() => new Date());
  useEffect(() => {
    const stopOpen = breedingService.watchOpenBatches(setOpenBatches, () => setError(true));
    const stopStates = productionTaskService.watchStates(setTaskStates, () => setError(true));
    const stopPairs = breedingService.watchPairs(setPairs, () => setError(true));
    const stop = breedingService.watchTrackedBatches(
      (rows) => {
        setBatches(rows);
        setToday(new Date());
      },
      () => setError(true),
    );
    const tick = window.setInterval(() => setToday(new Date()), 60000);
    return () => {
      stopOpen();
      stopStates();
      stopPairs();
      stop();
      window.clearInterval(tick);
    };
  }, []);
  return {
    batches: batches && openBatches ? [...new Map([...batches, ...openBatches].map((batch) => [batch.id, batch])).values()] : undefined,
    pairs,
    taskStates,
    error,
    day: calendarDay(today),
  };
}

export function ProductionTasks({ batches, pairs, taskStates, error, day }: ReturnType<typeof useDashboardProduction>) {
  const navigate = useNavigate();
  const go = (close: () => void, taskFilter = 'active', taskKind = '') => {
    close();
    navigate('/production-tasks', { state: { taskFilter, taskKind } });
  };
  if (error)
    return (
      <TaskChip label="Üretim bağlantısı" icon={<ErrorOutline />} urgent>
        {(close) => <Button onClick={() => go(close)}>İş takibini aç</Button>}
      </TaskChip>
    );
  if (!batches || !pairs || !taskStates) return null;
  const tasks = dashboardTasks(batches, pairs, taskStates, day);
  const groups = splitProductionAlerts(tasks.active);
  return (
    <>
      <Button size="small" sx={{ flexShrink: 0 }} onClick={() => go(() => {}, 'due')}>Kontrol zamanı · {tasks.due}</Button>
      <Button size="small" color={tasks.overdue ? 'warning' : 'inherit'} sx={{ flexShrink: 0 }}
        onClick={() => go(() => {}, 'overdue')}>Gecikenler · {tasks.overdue}</Button>
      {[
        { label: 'Yavru', icon: <EggOutlined />, rows: groups.fry },
        { label: 'Deneme', icon: <FavoriteBorder />, rows: groups.trial },
        { label: 'Çift kontrolü', icon: <FavoriteBorder />, rows: groups.pair },
      ].map(({ label, icon, rows }) => (
        <TaskChip key={label} label={label} icon={icon} count={rows.length} urgent={rows.some((t) => t.trialDay === 40 || (t.action === 'transfer' && t.overdue))}>
          {(close) => (
            <>
              {rows.map((t) => (
                <Box key={t.id} sx={{ py: 0.75, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="body2" fontWeight={600}>{t.pairCode || 'Yavru partisi'}</Typography>
                  <Typography variant="caption" color="text.secondary">{t.label}</Typography>
                </Box>
              ))}
              <Button size="small" onClick={() => go(close, 'active', label === 'Yavru' ? 'check' : 'review')}>İş takibine git</Button>
            </>
          )}
        </TaskChip>
      ))}
    </>
  );
}

