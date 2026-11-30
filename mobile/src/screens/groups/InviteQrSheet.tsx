import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { BottomSheet } from '../../components';
import { colors, typography } from '../../theme';
import { inviteQrValue } from '../../utils/inviteQr';

// El código de invitación como QR: quien se une lo escanea desde «Mis grupos» → «Escanear QR».
export function InviteQrSheet({ code, onDismiss }: { code: string; onDismiss: () => void }) {
  return (
    <BottomSheet title="Invitar con QR" subtitle="Pide que lo escaneen desde «Mis grupos» → «Escanear QR»." onDismiss={onDismiss}>
      <View style={styles.box}>
        <QRCode value={inviteQrValue(code)} size={220} color={colors.onSurface} backgroundColor="#FFFFFF" />
      </View>
      <Text selectable style={[typography.titleLarge, styles.code]}>{code}</Text>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'center', padding: 16, borderRadius: 16, backgroundColor: '#FFFFFF' },
  code: { alignSelf: 'center', marginTop: 12, letterSpacing: 2, color: colors.onSurface },
});
