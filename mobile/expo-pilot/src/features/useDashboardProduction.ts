import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../../../src/v2/config/firebase';
import { breedingService } from '../../../src/v2/services/breedingService';
import { productionTaskService } from '../../../src/v2/services/productionTaskService';
import type { BreedingPair, FryBatch, ProductionTaskState } from '../../../src/v2/types/breeding';
import type { GrowthMovement } from '../../../src/v2/utils/growthForecast';
import { calendarDay } from '../../../src/v2/utils/reportPeriod';

export function useDashboardProduction() {
  const [tracked, setTracked] = useState<FryBatch[]>();
  const [open, setOpen] = useState<FryBatch[]>();
  const [pairs, setPairs] = useState<BreedingPair[]>();
  const [states, setStates] = useState<ProductionTaskState[]>();
  const [movements, setMovements] = useState<GrowthMovement[]>();
  const [error, setError] = useState(false);
  const [taskError, setTaskError] = useState(false);
  const [movementError, setMovementError] = useState(false);
  const [day, setDay] = useState(() => calendarDay(new Date()));

  useFocusEffect(useCallback(() => {
    setDay(calendarDay(new Date()));
    setError(false);
    setTaskError(false);
    setMovementError(false);
    const failProduction = () => setError(true);
    const stop = [
      breedingService.watchTrackedBatches(setTracked, failProduction),
      breedingService.watchOpenBatches(setOpen, failProduction),
      breedingService.watchPairs(setPairs, failProduction),
      productionTaskService.watchStates(setStates, () => setTaskError(true)),
      onSnapshot(query(collection(db, 'tankMovements'), where('type', 'in', ['grade', 'transfer'])), (snapshot) => {
        setMovements(snapshot.docs.map((doc) => {
          const row = doc.data();
          let day = '';
          try { day = calendarDay(row.at); } catch { /* Legacy timestamp. */ }
          return { ...row, day } as GrowthMovement;
        }));
      }, () => setMovementError(true)),
    ];
    const timer = setInterval(() => setDay(calendarDay(new Date())), 60000);
    return () => {
      stop.forEach((unsubscribe) => unsubscribe());
      clearInterval(timer);
    };
  }, []));

  return {
    day,
    batches: tracked && open ? [...new Map([...tracked, ...open].map((batch) => [batch.id, batch])).values()] : undefined,
    pairs,
    states,
    movements,
    error,
    taskError,
    movementError,
  };
}
