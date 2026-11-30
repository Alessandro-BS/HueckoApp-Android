import { MaterialIcons } from '@expo/vector-icons';
import type { AdminStats } from '@hueckoapp/shared';
import { StyleSheet, Text, View } from 'react-native';

import { HueckoCard } from '../../components';
import { colors, typography } from '../../theme';
import { adminAlerts, type AdminAlert } from '../../utils/adminAlerts';

const LOOK: Record<AdminAlert['level'], { icon: 'warning' | 'info' | 'check-circle'; color: string }> = {
  warning: { icon: 'warning', color: colors.error },
  info: { icon: 'info', color: colors.primary },
  ok: { icon: 'check-circle', color: colors.success },
};

// «Resumen» de Estadísticas: lo que merece atención de un vistazo (adminAlerts), antes de las cifras y los gráficos.
export function AdminAlertsCard({ stats }: { stats: AdminStats }) {
  return (
    <HueckoCard>
      <View style={styles.body}>
        <Text style={[typography.titleMedium, { color: colors.onSurface }]}>Resumen</Text>
        {adminAlerts(stats).map((alert) => (
          <View key={alert.text} style={styles.row}>
            <MaterialIcons name={LOOK[alert.level].icon} size={20} color={LOOK[alert.level].color} />
            <Text style={[typography.bodyMedium, styles.text]}>{alert.text}</Text>
          </View>
        ))}
      </View>
    </HueckoCard>
  );
}

const styles = StyleSheet.create({
  body: { gap: 10 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  text: { flex: 1, color: colors.onSurface },
});
