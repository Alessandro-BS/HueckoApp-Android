import { fireEvent, render, screen } from '@testing-library/react-native';

import { ExtendedFab } from '../ExtendedFab';

it('extendido muestra icono y texto; al pulsar ejecuta la acción', async () => {
  const onPress = jest.fn();
  await render(<ExtendedFab icon="add" label="Crear grupo" extended onPress={onPress} />);
  expect(screen.getByText('Crear grupo')).toBeTruthy();
  expect(onPress).not.toHaveBeenCalled(); // solo al pulsar, no al dibujarse
  await fireEvent.press(screen.getByRole('button', { name: 'Crear grupo' }));
  expect(onPress).toHaveBeenCalled();
});

it('encogido solo muestra el icono, pero el lector de pantalla sigue diciendo la acción', async () => {
  await render(<ExtendedFab icon="add" label="Crear grupo" extended={false} onPress={jest.fn()} />);
  expect(screen.queryByText('Crear grupo')).toBeNull();
  expect(screen.getByRole('button', { name: 'Crear grupo' })).toBeTruthy();
});
