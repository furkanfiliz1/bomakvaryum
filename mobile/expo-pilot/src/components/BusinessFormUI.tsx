import { useState, type ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { FormSelect, fieldStyle } from './FormSelect';
import { OptionList, Panel, type Option } from './choice';
import { Button, Card, Page, color, money, styles } from './ui';

export { Card, Page, money };
export const ui = StyleSheet.create({
  page: styles.page,
  heading: styles.heading,
  label: styles.label,
  muted: styles.muted,
  text: { color: color.ink, fontSize: 14 },
  error: { color: color.error, fontSize: 13 },
  input: fieldStyle,
  body: { gap: 9, paddingBottom: 12 },
  btn: styles.button,
  btnAlt: styles.outline,
  btnText: styles.buttonText,
  altText: { color: color.ink },
  disabled: { opacity: 0.45 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});

export function Btn({
  label,
  onPress,
  alt,
  disabled,
}: {
  label: string;
  onPress: () => void;
  alt?: boolean;
  disabled?: boolean;
}) {
  return (
    <Button onPress={onPress} outline={alt} disabled={disabled}>
      {label}
    </Button>
  );
}

export function Field({
  label,
  style,
  ...props
}: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        {...props}
        style={[fieldStyle, style]}
        placeholderTextColor={color.muted}
      />
    </View>
  );
}

export function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <FormSelect
        label={label}
        value={options.find(item => item.id === value)?.name}
        onPress={() => setOpen(true)}
      />
      {open && (
        <Card>
          <OptionList
            options={options}
            value={value}
            onChange={id => {
              onChange(id);
              setOpen(false);
            }}
          />
          <Button outline onPress={() => setOpen(false)}>
            Seçimi kapat
          </Button>
        </Card>
      )}
    </>
  );
}

export function Dialog({
  title,
  headerAction,
  footer,
  overlay,
  closeOverlay,
  children,
  onClose,
  busy,
}: {
  title: string;
  headerAction?: ReactNode;
  footer?: ReactNode;
  overlay?: ReactNode;
  closeOverlay?: () => void;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  return (
    <Panel
      title={overlay ? 'Seçim' : title}
      headerAction={overlay ? undefined : headerAction}
      onClose={() => {
        if (overlay) closeOverlay?.();
        else if (!busy) onClose();
      }}
    >
      {overlay ? <View style={{ flexShrink: 1, minHeight: 0 }}>{overlay}</View> : <>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 9 }}
        style={{ flexGrow: 0, flexShrink: 1 }}
        pinchGestureEnabled={false}
      >
        {children}
      </ScrollView>
      {footer}
      </>}
    </Panel>
  );
}
