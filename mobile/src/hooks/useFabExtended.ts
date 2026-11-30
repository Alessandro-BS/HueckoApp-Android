import { useCallback, useRef, useState } from 'react';
import { LayoutAnimation, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

// Cerca del principio de la lista el botón siempre va extendido; por debajo de este umbral de movimiento no cambia
// (evita que tiemble con el pulso del dedo).
const TOP_ZONE = 24;
const MIN_DELTA = 8;

/**
 * Comportamiento de CoordinatorLayout para un botón flotante extendido: al bajar por la lista se encoge a solo el
 * icono y al subir (o al volver arriba) se extiende otra vez. Se conecta con `onScroll` de la lista.
 */
export function useFabExtended() {
  const [extended, setExtended] = useState(true);
  const lastY = useRef(0);
  const current = useRef(true);

  const onScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = event.nativeEvent.contentOffset.y;
    const delta = y - lastY.current;
    let next = current.current;
    if (y <= TOP_ZONE) next = true;
    else if (delta > MIN_DELTA) next = false;
    else if (delta < -MIN_DELTA) next = true;
    else return; // movimiento pequeño: ni cambia ni mueve la referencia
    lastY.current = y;
    if (next !== current.current) {
      current.current = next;
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
      setExtended(next);
    }
  }, []);

  return { extended, onScroll };
}
