import { useRef, useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import { Form } from '@components';
import yup from '@validation';
import * as fields from 'src/components/common/Form/schemas/_common';
import { OperationDateField } from 'src/components/shared/OperationDateField';
import { productionTaskService } from '../../services/productionTaskService';
import { breedingService } from '../../services/breedingService';
import type { ProductionTask } from '../../utils/breeding';
import type { ProductionTaskState } from '../../types/breeding';
import { calendarDay, shiftDay } from '../../utils/reportPeriod';
export function ProductionTaskDialog({
  task,
  status,
  close,
  done,
}: {
  task: ProductionTask;
  status: ProductionTaskState['status'];
  close: () => void;
  done: () => void;
}) {
  const [operationId] = useState(breedingService.newId);
  const [saving, setSaving] = useState(false),
    [error, setError] = useState('');
  const busy = useRef(false);
  const schema = yup.object({
    until: fields.text
      .label('Tekrar gösterilecek gün')
      .meta({ visible: false }),
    note: fields.textarea.required('Kısa bir açıklama girin.').label('Açıklama'),
  });
  const tomorrow = shiftDay(calendarDay(new Date()), 1);
  const form = useForm({ resolver: yupResolver(schema), defaultValues: { until: tomorrow, note: '' } });
  async function save(v: yup.InferType<typeof schema>) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      await productionTaskService.update(task, status, status === 'snoozed' ? v.until : null, v.note, operationId);
      done();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'İş kaydedilemedi.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return (
    <Dialog
      className="bom-editor"
      open
      fullWidth
      maxWidth="sm"
      onClose={() => {
        if (!saving) close();
      }}
    >
      <DialogTitle>
        {status === 'snoozed' ? 'İşi ertele' : status === 'done' ? 'İncelemeyi tamamla' : 'İşi yeniden aç'}
      </DialogTitle>
      <DialogContent>
        <p>
          {task.pairCode} · {task.label}
        </p>
        {error && <Alert severity="error">{error}</Alert>}
        {status === 'snoozed' && (
          <OperationDateField label="Tekrar gösterilecek gün" value={form.watch('until') || ''}
            min={tomorrow} onChange={(day) => form.setValue('until', day)} />
        )}
        <Form
          form={form}
          schema={schema}
          onSubmit={(e) => {
            e.preventDefault();
            void form.handleSubmit(save)();
          }}
        />
      </DialogContent>
      <DialogActions>
        <Button disabled={saving} onClick={close}>
          İptal
        </Button>
        <Button disabled={saving} variant="contained" onClick={form.handleSubmit(save)}>
          Kaydet
        </Button>
      </DialogActions>
    </Dialog>
  );
}
