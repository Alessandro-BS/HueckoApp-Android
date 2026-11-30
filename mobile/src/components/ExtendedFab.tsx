import { MaterialIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors, radius, typography } from '../theme';
import type { IconName } from './icons';

type Props = {
  icon: IconName;
  label: string;
  /** true: icono y texto; false: solo el icono (al bajar por la lista, ver useFabExtended). */
  extended: boolean;
  onPress: () => void;
};

// FloatingActionButton extendido de Material 3: flota abajo a la derecha sobre el contenido, con la acción principal
// de la pantalla. Encogido conserva el nombre para el lector de pantalla.
export function ExtendedFab({ icon, label, extended, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.fab, extended ? styles.extended : styles.compact, pressed && styles.pressed]}
    >
      <MaterialIcons name={icon} size={24} color={colors.onPrimaryContainer} />
      {extended ? <Text style={[typography.labelLarge, styles.label]}>{label}</Text> : null}
    </Pressable>
  );
}

// Margen inferior que necesita una lista para que el botón no tape su último elemento.
export const FAB_CLEARANCE = 88;

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 16,
    bottom: 16,
    height: 56,
    minWidth: 56,
    borderRadius: radius.xxxl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: colors.primaryContainer,
    // Sombra de nivel 3 (Material 3): elevation en Android, shadow* en iOS.
    elevation: 6,
    shadowColor: '#000000',
    shadowOpacity: 0.2,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  extended: { paddingLeft: 16, paddingRight: 20 },
  compact: { paddingHorizontal: 16 },
  pressed: { opacity: 0.85 },
  label: { color: colors.onPrimaryContainer },
});
