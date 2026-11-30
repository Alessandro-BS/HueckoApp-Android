import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import * as adminApi from '../../../api/admin';
import { ANA } from '../../../testing/fixtures';
import { makeGroupSummary, page } from '../../../testing/adminFixtures';
import { GroupsTab } from '../tabs/GroupsTab';

jest.mock('../../../api/admin');
jest.mock('../../../hooks/useRefreshOnFocus', () => ({ useRefreshOnFocus: jest.fn() }));
jest.mock('../../../utils/toast', () => ({ showToast: jest.fn() }));
const mocked = adminApi as jest.Mocked<typeof adminApi>;
const CARLOS = { ...ANA, id: 'u_carlos', name: 'Carlos', email: 'carlos@correo.com' };

beforeEach(() => jest.clearAllMocks());

it('cada grupo con miembros, propuestas y quién lo administra; busca y abre el detalle', async () => {
  const onOpen = jest.fn();
  mocked.listAdminGroups.mockResolvedValue(page([makeGroupSummary(), makeGroupSummary({ id: 'g2', name: 'Sin gente', memberCount: 0, proposalCount: 0, organizers: [] }), makeGroupSummary({ id: 'g3', name: 'Dos al mando', memberCount: 3, organizers: [ANA, CARLOS] })]));
  await render(<GroupsTab onOpen={onOpen} />);
  expect(await screen.findByText('Proyecto Integrador')).toBeTruthy();
  expect(screen.getByText('2 miembros · 1 propuesta')).toBeTruthy();
  expect(screen.getByText('Organiza: Usuario de Prueba')).toBeTruthy();
  expect(screen.getByText('Sin organizadores')).toBeTruthy();
  expect(screen.getByText('Organiza: Ana, Carlos')).toBeTruthy();
  await fireEvent.changeText(screen.getByLabelText('Buscar grupos'), 'proy');
  await fireEvent.press(screen.getByText('Buscar'));
  await waitFor(() => expect(mocked.listAdminGroups).toHaveBeenLastCalledWith('proy', 1));
  await fireEvent.press(await screen.findByText('Proyecto Integrador'));
  expect(onOpen).toHaveBeenCalledWith(makeGroupSummary());
});

it('los grupos se muestran en una FlatList', async () => {
  mocked.listAdminGroups.mockResolvedValue(page([makeGroupSummary()]));
  await render(<GroupsTab onOpen={jest.fn()} />);
  expect(await screen.findByText('Proyecto Integrador')).toBeTruthy();
  expect(screen.getByTestId('groups-list').props.data).toHaveLength(1);
});
