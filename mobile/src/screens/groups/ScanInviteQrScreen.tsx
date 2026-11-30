import { useQueryClient } from '@tanstack/react-query';
import { CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import { useRef, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';

import { errorMessage } from '../../api/client';
import { joinGroup } from '../../api/groups';
import { queryKeys } from '../../api/queryClient';
import { EmptyState, ErrorBanner, PrimaryButton, SecondaryButton } from '../../components';
import type { AppStackScreen } from '../../navigation/types';
import { colors, typography } from '../../theme';
import { parseInviteQr } from '../../utils/inviteQr';
import { showToast } from '../../utils/toast';

type Phase = { kind: 'scanning'; hint: string | null } | { kind: 'joining' } | { kind: 'error'; message: string };

// «Escanear QR»: se apunta al QR que muestra un miembro (detalle del grupo → «QR») y se entra al grupo directamente.
export function ScanInviteQrScreen({ navigation }: AppStackScreen<'ScanInviteQr'>) {
  const client = useQueryClient();
  const [permission, requestPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>({ kind: 'scanning', hint: null });
  // La cámara avisa muchas veces por segundo mientras ve el QR: solo vale la primera lectura válida.
  const busy = useRef(false);

  const onScanned = async ({ data }: BarcodeScanningResult) => {
    if (busy.current) return;
    const code = parseInviteQr(data);
    if (!code) {
      setPhase({ kind: 'scanning', hint: 'Ese QR no es una invitación de HueckoApp.' });
      return;
    }
    busy.current = true;
    setPhase({ kind: 'joining' });
    try {
      const group = await joinGroup(code);
      await client.invalidateQueries({ queryKey: queryKeys.groups });
      showToast(`Te uniste a «${group.name}».`);
      navigation.replace('GroupDetail', { groupId: group.id, name: group.name });
    } catch (error) {
      setPhase({ kind: 'error', message: errorMessage(error) });
    }
  };

  const scanAgain = () => {
    busy.current = false;
    setPhase({ kind: 'scanning', hint: null });
  };

  if (!permission) return <ActivityIndicator accessibilityLabel="Cargando" color={colors.primary} style={styles.spinner} />;

  if (!permission.granted) {
    return (
      <View style={styles.centered}>
        <EmptyState
          icon="photo-camera"
          title="HueckoApp necesita la cámara"
          description="Solo se usa para leer el QR de invitación que te muestra un miembro del grupo."
        />
        {permission.canAskAgain ? (
          <PrimaryButton title="Permitir la cámara" icon="photo-camera" onPress={() => void requestPermission()} />
        ) : (
          <SecondaryButton title="Abrir ajustes" icon="settings" onPress={() => void Linking.openSettings()} />
        )}
      </View>
    );
  }

  if (phase.kind === 'error') {
    return (
      <View style={styles.centered}>
        <ErrorBanner message={phase.message} />
        <PrimaryButton title="Escanear otra vez" icon="qr-code-scanner" onPress={scanAgain} />
      </View>
    );
  }

  return (
    <View style={styles.flex}>
      <CameraView
        style={styles.flex}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={phase.kind === 'scanning' ? (result) => void onScanned(result) : undefined}
      />
      <View style={styles.overlay}>
        {phase.kind === 'joining' ? (
          <>
            <ActivityIndicator color={colors.onPrimary} />
            <Text style={[typography.bodyMedium, styles.overlayText]}>Uniéndote al grupo…</Text>
          </>
        ) : (
          <Text style={[typography.bodyMedium, styles.overlayText]}>
            {phase.hint ?? 'Apunta al QR de invitación del grupo.'}
          </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#000000' },
  spinner: { marginTop: 32 },
  centered: { flex: 1, padding: 24, gap: 16, justifyContent: 'center', backgroundColor: colors.surface },
  overlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 16,
    backgroundColor: 'rgba(29,27,32,0.72)',
  },
  overlayText: { color: colors.onPrimary, textAlign: 'center' },
});
