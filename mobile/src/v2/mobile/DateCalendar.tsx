import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { calendarDay, displayDate } from '../utils/reportPeriod';
import { Btn, ui } from './ui';

export function DateCalendar({
  value,
  min,
  max,
  onSelect,
  onClose,
}: {
  value: string;
  min?: string;
  max?: string;
  onSelect: (day: string) => void;
  onClose: () => void;
}) {
  const [month, setMonth] = useState((value || min || calendarDay(new Date())).slice(0, 7));
  const [year, monthNumber] = month.split('-').map(Number);
  const first = new Date(Date.UTC(year, monthNumber - 1, 1, 12));
  const length = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
  const start = (first.getUTCDay() + 6) % 7;
  const cells = Array.from({ length: start + length }, (_, index) => index - start + 1);
  const adjacent = (delta: number) => calendarDay(new Date(Date.UTC(year, monthNumber - 1 + delta, 1, 12))).slice(0, 7);
  const monthLabel = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul' }).format(first);

  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={ui.body}>
      <View style={ui.between}>
        <Text accessibilityRole="header" style={ui.heading}>Takvimden seç</Text>
        <Btn label="Vazgeç" alt onPress={onClose} />
      </View>
      <View style={ui.between}>
        <Btn label="Önceki ay" alt disabled={!!min && adjacent(-1) < min.slice(0, 7)} onPress={() => setMonth(adjacent(-1))} />
        <Btn label="Sonraki ay" alt disabled={!!max && adjacent(1) > max.slice(0, 7)} onPress={() => setMonth(adjacent(1))} />
      </View>
      <Text accessibilityRole="header" style={ui.label}>{monthLabel}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pa'].map((day) => (
          <Text key={day} style={[ui.muted, { width: '14.28%', textAlign: 'center', marginBottom: 8 }]}>{day}</Text>
        ))}
        {cells.map((number) => {
          if (number < 1) return <View key={number} style={{ width: '14.28%' }} />;
          const day = month + '-' + String(number).padStart(2, '0');
          const disabled = (!!min && day < min) || (!!max && day > max);
          const selected = day === value;
          return (
            <View key={day} style={{ width: '14.28%', padding: 2 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={displayDate(day)}
                accessibilityState={{ selected, disabled }}
                disabled={disabled}
                onPress={() => onSelect(day)}
                style={[ui.btn, { paddingHorizontal: 0 }, !selected && ui.btnAlt, disabled && ui.disabled]}
              >
                <Text style={[ui.btnText, !selected && ui.altText]}>{number}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </ScrollView>
  );
}
