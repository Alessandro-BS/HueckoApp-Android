import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { useCameraPermissions } from 'expo-camera';
import { Linking } from 'react-native';

import { ApiError } from '../../../api/client';
import * as groupsApi from '../../../api/groups';
import { withQueryClient } from '../../../testing/queryClient';
import { showToast } from '../../../utils/toast';
import { ScanInviteQrScreen } from '../ScanInviteQrScreen';

jest.mock('../../../api/groups');
jest.mock('../../../utils/toast', () => ({ showToast: jest.fn() }));

const mocked = groupsApi as jest.Mocked<typeof groupsApi>;
const navigation = { replace: jest.fn(), goBack: jest.fn() } as any;
const request = jest.fn();
const setPermission = (permission: object | null) => jest.mocked(useCameraPermissions).mockReturnValue([permission as any, request, jest.fn()]);
const renderScreen = () => render(<ScanInviteQrScreen navigation={navigation} route={{ key: 'k', name: 'ScanInviteQr' } as any} />, withQueryClient());
const scan = (data: string) => fireEvent(screen.getByTestId('camera'), 'barcodeScanned', { type: 'qr', data });

beforeEach(() => {
  jest.clearAllMocks();
  setPermission({ granted: true, canAskAgain: true, status: 'granted' });
});

it('sin permiso todavía, lo pide en contexto', async () => {
  setPermission({ granted: false, canAskAgain: true, status: 'undetermined' });
  await renderScreen();
  expect(screen.queryByTestId('camera')).toBeNull();
  await fireEvent.press(screen.getByText('Permitir la cámara'));
  expect(request).toHaveBeenCalled();
});

it('con el permiso denegado para siempre, ofrece abrir los ajustes', async () => {
  setPermission({ granted: false, canAskAgain: false, status: 'denied' });
  const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
  await renderScreen();
  await fireEvent.press(screen.getByText('Abrir ajustes'));
  expect(openSettings).toHaveBeenCalled();
});

it('al leer un QR de invitación se une al grupo y lo abre', async () => {
  mocked.joinGroup.mockResolvedValue({ id: 'g1', name: 'Estudio', description: '', memberCount: 2, availabilityThreshold: 80, inviteCode: 'PROY2026', members: [] });
  await renderScreen();
  expect(screen.getByTestId('camera').props.barcodeScannerSettings).toEqual({ barcodeTypes: ['qr'] });
  await scan('hueckoapp://unirse/PROY2026');
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith('GroupDetail', { groupId: 'g1', name: 'Estudio' }));
  expect(mocked.joinGroup).toHaveBeenCalledWith('PROY2026');
  expect(mocked.joinGroup).toHaveBeenCalledTimes(1);
  expect(showToast).toHaveBeenCalledWith('Te uniste a «Estudio».');
});

it('lee una sola vez aunque la cámara siga detectando el QR', async () => {
  mocked.joinGroup.mockReturnValue(new Promise(() => undefined));
  await renderScreen();
  await scan('PROY2026');
  await scan('PROY2026');
  expect(mocked.joinGroup).toHaveBeenCalledTimes(1);
});

it('un QR que no es de HueckoApp avisa y sigue escaneando', async () => {
  await renderScreen();
  await scan('https://example.com');
  expect(screen.getByText('Ese QR no es una invitación de HueckoApp.')).toBeTruthy();
  expect(mocked.joinGroup).not.toHaveBeenCalled();
  expect(screen.getByTestId('camera')).toBeTruthy();
});

it('si el servidor rechaza el código, muestra el error y deja volver a escanear', async () => {
  mocked.joinGroup.mockRejectedValue(new ApiError(404, 'GROUP_NOT_FOUND', 'No existe un grupo con ese código.'));
  await renderScreen();
  await scan('PROY2026');
  expect(await screen.findByText('No existe un grupo con ese código.')).toBeTruthy();
  await fireEvent.press(screen.getByText('Escanear otra vez'));
  expect(screen.getByTestId('camera')).toBeTruthy();
});
