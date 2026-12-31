import { useRef } from 'react';
import { Box, Button, TextField } from '@mui/material';
import { calendarDay, shiftDay } from '../../utils/reportPeriod';

export function OperationDateField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: string;
  min?: string;
  max?: string;
  onChange: (day: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const today = calendarDay(new Date());
  const shortcuts = min && min > today
    ? [{ label: 'Yarın', day: shiftDay(today, 1) }]
    : [{ label: 'Bugün', day: today }, { label: 'Dün', day: shiftDay(today, -1) }];
  return (
    <Box sx={{ display: 'grid', gap: 0.5, my: 1 }}>
      <TextField
        type="date"
        label={label}
        size="small"
        fullWidth
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        inputRef={input}
        inputProps={{ min, max }}
        InputLabelProps={{ shrink: true }}
      />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
        {shortcuts.map(({ label, day }) => (
          <Button key={label} size="small" disabled={(!!min && day < min) || (!!max && day > max)} onClick={() => onChange(day)}>
            {label}
          </Button>
        ))}
        <Button size="small" onClick={() => {
          const field = input.current;
          if (!field) return;
          field.focus();
          try {
            field.showPicker?.();
          } catch {
            // The native date input remains available when embedded browsers block showPicker.
          }
        }}>
          Takvimden seç
        </Button>
      </Box>
    </Box>
  );
}
