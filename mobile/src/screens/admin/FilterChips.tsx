import { ScrollView, StyleSheet } from 'react-native';

import { ChoiceChip } from '../../components';

type Props = {
  options: readonly { label: string; value: string | undefined }[];
  value: string | undefined;
  onChange: (value: string | undefined) => void;
};

// Fila de chips de las listas de administración (Usuarios, Registro): una opción marcada; undefined = sin filtro.
export function FilterChips({ options, value, onChange }: Props) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
      {options.map((option) => (
        <ChoiceChip key={option.label} label={option.label} selected={option.value === value} onPress={() => onChange(option.value)} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8 },
});
