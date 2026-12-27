import React, { createContext, useCallback, useContext, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { View, useWindowDimensions, type ViewProps } from 'react-native';
import type { GiftRect } from './LivexaGiftBannerLayout';

type Kind = 'root' | 'camera' | 'comments' | 'rank';
type Snapshot = Partial<Record<Kind, GiftRect>>;
export function createGiftGeometry() {
  let value: Snapshot = {};
  const owners = new Map<Kind, symbol>();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach(fn => fn());
  return {
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    snapshot: () => value,
    set(kind: Kind, owner: symbol, rect: GiftRect) {
      const previous = value[kind];
      if (owners.get(kind) === owner && previous &&
          previous.x === rect.x && previous.y === rect.y &&
          previous.width === rect.width && previous.height === rect.height) return;
      owners.set(kind, owner);
      value = { ...value, [kind]: rect }; emit();
    },
    clear(kind: Kind, owner: symbol) {
      if (owners.get(kind) !== owner) return;
      owners.delete(kind);
      value = { ...value }; delete value[kind]; emit();
    },
  };
}
type Geometry = ReturnType<typeof createGiftGeometry>;
export const GiftGeometryContext = createContext<Geometry | null>(null);
const EMPTY: Snapshot = {};
const emptySub = () => () => {};
const emptySnapshot = () => EMPTY;
export function useGiftGeometry() {
  const geometry = useContext(GiftGeometryContext);
  return useSyncExternalStore(geometry?.subscribe ?? emptySub, geometry?.snapshot ?? emptySnapshot);
}
// A layout-identical View; the screen hierarchy and existing controls are not redesigned.
export function LivexaGiftBoundaryView({ boundary, onLayout, ...props }: ViewProps & { boundary: Kind }) {
  const geometry = useContext(GiftGeometryContext);
  const view = useRef<View>(null);
  const owner = useRef(Symbol(boundary)).current;
  const version = useRef(0);
  const raf = useRef<number | null>(null);
  const { width, height } = useWindowDimensions();
  const measure = useCallback(() => {
    if (!geometry) return;
    const token = ++version.current;
    if (raf.current !== null) cancelAnimationFrame(raf.current);
    raf.current = requestAnimationFrame(() => {
      raf.current = null;
      view.current?.measureInWindow((x, y, w, h) => {
        if (token !== version.current) return;
        if (w > 0 && h > 0 && [x, y, w, h].every(Number.isFinite)) {
          geometry.set(boundary, owner, { x, y, width: w, height: h });
        } else geometry.clear(boundary, owner);
      });
    });
  }, [geometry, boundary, owner]);
  useLayoutEffect(() => {
    measure();
    return () => {
      ++version.current;
      if (raf.current !== null) cancelAnimationFrame(raf.current);
      raf.current = null;
      geometry?.clear(boundary, owner);
    };
  }, [measure, geometry, boundary, owner, width, height]);
  return <View {...props} ref={view} collapsable={false}
    onLayout={event => { onLayout?.(event); measure(); }} />;
}
