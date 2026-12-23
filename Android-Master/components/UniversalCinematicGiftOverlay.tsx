// Screen-local visual outlet. Original renderer lifecycle and all receivers stay mounted in place.
import React, { createContext, useContext, useId, useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { StyleSheet, View } from 'react-native';

type Entry = { id: string; content: React.ReactNode };

function createOverlayStore() {
  const entries = new Map<string, React.ReactNode>();
  const listeners = new Set<() => void>();
  let snapshot: Entry[] = [];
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

function OverlayOutlet({ store, layer }: { store: OverlayStore; layer: number }) {
  const entries = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
  return (
    <View pointerEvents="none" collapsable={false} style={[StyleSheet.absoluteFill, { zIndex: layer, backgroundColor: 'transparent' }]}>
      {entries.map(entry => <React.Fragment key={entry.id}>{entry.content}</React.Fragment>)}
    </View>
  );
}

export function UniversalGiftOverlayHost({ layer }: { layer: number }) {
  const store = useContext(OverlayContext);
  return store ? <OverlayOutlet store={store} layer={layer} /> : null;
}
