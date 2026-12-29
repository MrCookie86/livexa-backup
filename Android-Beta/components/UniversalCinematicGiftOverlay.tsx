// Screen-local visual outlet. Original renderer lifecycle and all receivers stay mounted in place.
import React, { createContext, useContext, useId, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

type Entry = { id: string; content: React.ReactNode };

function createOverlayStore() {
  const entries = new Map<string, React.ReactNode>();
  const listeners = new Set<() => void>();
  let snapshot: Entry[] = [];
  let size = { width: 0, height: 0 };
  const sizeListeners = new Set<() => void>();
  const publish = () => {
    snapshot = Array.from(entries, ([id, content]) => ({ id, content }));
    listeners.forEach(listener => listener());
  };
  return {
    put(id: string, content: React.ReactNode) {
      if (entries.has(id) && entries.get(id) === content) return;
      entries.set(id, content);
      publish();
    },
    remove(id: string) {
      if (entries.delete(id)) publish();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getSnapshot: () => snapshot,
    getSize: () => size,
    subscribeSize(fn: () => void) { sizeListeners.add(fn); return () => { sizeListeners.delete(fn); }; },
    setSize(width: number, height: number) {
      if (size.width === width && size.height === height) return;
      size = { width, height }; sizeListeners.forEach(fn => fn());
    },
  };
}

type OverlayStore = ReturnType<typeof createOverlayStore>;
const OverlayContext = createContext<OverlayStore | null>(null);

export function UniversalGiftOverlayProvider({ children }: { children: React.ReactNode }) {
  const [store] = useState(createOverlayStore);
  return <OverlayContext.Provider value={store}>{children}</OverlayContext.Provider>;
}

export function useUniversalGiftOverlayAvailable() {
  return useContext(OverlayContext) !== null;
}

export function UniversalGiftOverlayPortal({ children }: { children: React.ReactNode }) {
  const store = useContext(OverlayContext);
  const id = useId();
  useLayoutEffect(() => {
    if (!store) return;
    return () => store.remove(id);
  }, [store, id]);
  useLayoutEffect(() => {
    store?.put(id, children);
  }, [store, id, children]);
  return store ? null : <>{children}</>;
}

const emptySize = { width: 0, height: 0 };
const getEmptySize = () => emptySize;
const emptySubscribe = () => () => {};
export function useUniversalGiftCanvasSize() {
  const store = useContext(OverlayContext);
  const window = useWindowDimensions();
  const size = useSyncExternalStore(store?.subscribeSize ?? emptySubscribe, store?.getSize ?? getEmptySize, store?.getSize ?? getEmptySize);
  const width = size.width || window.width;
  return { width, height: Math.max(1, size.height || window.height) };
}

function OverlayOutlet({ store, layer }: { store: OverlayStore; layer: number }) {
  const entries = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  return (
    <View pointerEvents="none" collapsable={false} onLayout={e => store.setSize(e.nativeEvent.layout.width, e.nativeEvent.layout.height)} style={[StyleSheet.absoluteFill, { zIndex: layer, backgroundColor: 'transparent' }]}>
      <View pointerEvents="none" style={{position: 'absolute', left: 0, right: 0, bottom: 0, top: 0, overflow: 'hidden', backgroundColor: 'transparent'}}>
        {entries.map(entry => <React.Fragment key={entry.id}>{entry.content}</React.Fragment>)}
      </View>
    </View>
  );
}

export function UniversalGiftOverlayHost({ layer }: { layer: number }) {
  const store = useContext(OverlayContext);
  return store ? <OverlayOutlet store={store} layer={layer} /> : null;
}
