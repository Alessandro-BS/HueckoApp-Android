import { render, screen } from '@testing-library/react-native';

import { AddWindowSheet } from '../AddWindowSheet';

const props = { existing: [], onAdd: jest.fn(), onDone: jest.fn(), onDismiss: jest.fn() };
const selectedWeek = () => screen.getAllByRole('button').find((b) => b.props.accessibilityState?.selected);

it('se abre en la semana del cierre de la votación', async () => {
  // Hoy lunes 16/11; la votación cierra el jueves 26/11 → «Próxima semana».
  await render(<AddWindowSheet {...props} now={new Date('2026-11-16T15:00:00Z')} votingDeadline="2026-11-26T20:00:00Z" />);
  expect(selectedWeek()).toBeTruthy();
  expect(screen.getByRole('button', { name: /Próxima semana/ }).props.accessibilityState.selected).toBe(true);
});

it('si la votación cierra un domingo, se abre en la semana siguiente (del domingo no queda nada útil)', async () => {
  // Hoy viernes 20/11; cierra el domingo 22/11 a las 21:00 de Lima → la semana del 23 («Próxima semana»).
  await render(<AddWindowSheet {...props} now={new Date('2026-11-20T15:00:00Z')} votingDeadline="2026-11-23T02:00:00Z" />);
  expect(screen.getByRole('button', { name: /Próxima semana/ }).props.accessibilityState.selected).toBe(true);
});
