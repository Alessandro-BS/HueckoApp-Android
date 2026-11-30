import { act, renderHook } from '@testing-library/react-native';

import { useFabExtended } from '../useFabExtended';

const scrollTo = (y: number) => ({ nativeEvent: { contentOffset: { x: 0, y } } }) as any;

it('empieza extendido, se encoge al bajar y se extiende al subir (como CoordinatorLayout)', async () => {
  const { result } = await renderHook(() => useFabExtended());
  expect(result.current.extended).toBe(true);

  await act(async () => result.current.onScroll(scrollTo(120)));
  expect(result.current.extended).toBe(false);

  await act(async () => result.current.onScroll(scrollTo(300)));
  expect(result.current.extended).toBe(false);

  await act(async () => result.current.onScroll(scrollTo(250)));
  expect(result.current.extended).toBe(true);
});

it('cerca del principio siempre está extendido, y los movimientos pequeños no lo cambian', async () => {
  const { result } = await renderHook(() => useFabExtended());
  await act(async () => result.current.onScroll(scrollTo(10)));
  expect(result.current.extended).toBe(true);

  await act(async () => result.current.onScroll(scrollTo(200)));
  expect(result.current.extended).toBe(false);
  await act(async () => result.current.onScroll(scrollTo(197))); // temblor del dedo
  expect(result.current.extended).toBe(false);

  await act(async () => result.current.onScroll(scrollTo(0)));
  expect(result.current.extended).toBe(true);
});
