import { NativeModules } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const CONTROLS = [
  ['smooth', 'Smooth'], ['brightness', 'Brighten'], ['slim', 'Slim face'],
  ['retouch', 'AI retouch'], ['eyes', 'Big eyes'], ['nose', 'Nose slim'],
  ['jaw', 'Jawline'], ['eyeLight', 'Eye light'], ['eyeBags', 'Eye bags'],
  ['teeth', 'Teeth'], ['wrinkles', 'Fine lines'], ['cheeks', 'Cheekbones'],
  ['lens', 'Eye lens'],
] as const;
export type Control = typeof CONTROLS[number][0];
export type Preset = 'Natural' | 'Glow' | 'Elegant' | 'Glam' | 'Handsome' | 'AI Auto';
export type BeautySettings = Record<Control, number> & {
  enabled: boolean; preset: Preset | 'Custom'; intensity: number; lensStyle: number;
};
export type BeautyStatus = {
  authorized: boolean; enabled: boolean; faceDetected: boolean; processing: boolean;
  acceptedMask: number; rejectedMask: number;
};
// Order must match native EFFECTS. Values are intentionally restrained.
export const PRESETS: Record<Preset, readonly number[]> = {
  Natural:  [32, 13, 10, 22,  8,  5,  6, 12, 18,  8, 10,  4,  0],
  Glow:     [43, 29,  8, 26, 10,  5,  5, 24, 28, 14, 15,  3,  0],
  Elegant:  [38, 18, 20, 28, 16, 12, 17, 18, 24, 12, 14, 10,  0],
  Glam:     [49, 32, 25, 35, 26, 18, 20, 30, 32, 22, 18, 14, 24],
  Handsome: [25, 10,  6, 25,  4,  6, 13,  8, 22, 12, 12,  3,  0],
  'AI Auto':[31, 12,  8, 50,  7,  5,  7, 14, 22, 10, 14,  4,  0],
};
const clamp = (v: unknown, fallback = 0, max = 100) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.round(v))) : fallback;
function presetValues(preset: Preset, intensity: number): Record<Control, number> {
  const result = {} as Record<Control, number>;
  CONTROLS.forEach(([key], i) => { result[key] = Math.round(PRESETS[preset][i] * intensity / 100); });
  return result;
}
export const DEFAULT_BEAUTY: BeautySettings = {
  ...presetValues('Natural', 70), enabled: false, preset: 'Natural', intensity: 70, lensStyle: 0,
};
export const DEFAULT_BEAUTY_STATUS: BeautyStatus = {
  authorized: false, enabled: false, faceDetected: false, processing: false, acceptedMask: 0, rejectedMask: 0,
};
const KEY = 'livexa.beauty.settings.v2';
const native = NativeModules.LivexaBeauty;
let current = { ...DEFAULT_BEAUTY };
let original = false;
let loaded: Promise<void> | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
let dirty = false;
let writes: Promise<void> = Promise.resolve();
let nativeQueue: Promise<void> = Promise.resolve();

function normalize(data: Partial<BeautySettings>): BeautySettings {
  const result = { ...DEFAULT_BEAUTY };
  CONTROLS.forEach(([key]) => { result[key] = clamp(data[key], DEFAULT_BEAUTY[key]); });
  result.enabled = data.enabled === true;
  result.preset = data.preset && Object.prototype.hasOwnProperty.call(PRESETS, data.preset) ? data.preset : 'Custom';
  result.intensity = clamp(data.intensity, 70);
  result.lensStyle = clamp(data.lensStyle, 0, 9);
  return result;
}
async function ensureLoaded() {
  if (!loaded) {
    loaded = (async () => {
      const raw = await AsyncStorage.getItem(KEY) ?? await AsyncStorage.getItem('livexa.beauty.settings.v1');
      if (raw) {
        try { current = normalize(JSON.parse(raw)); } catch { current = { ...DEFAULT_BEAUTY }; }
      }
    })().catch(error => { loaded = undefined; throw error; });
  }
  await loaded;
}
function apply(): Promise<void> {
  // Read latest snapshot at execution; no stale slider calls after a newer setting.
  nativeQueue = nativeQueue.catch(() => {}).then(async () => {
    if (typeof native?.updateAdvanced !== 'function') throw new Error('Enhance native module unavailable');
    await native.updateAdvanced(current.enabled && !original, CONTROLS.map(([key]) => current[key]), current.lensStyle);
  });
  return nativeQueue;
}
export function getBeautySettings() { return { ...current }; }
export async function loadBeautySettings() { await ensureLoaded(); await apply(); return getBeautySettings(); }
export function flushBeautySettings(): Promise<void> {
  if (timer) clearTimeout(timer);
  timer = undefined;
  if (!dirty) return writes;
  dirty = false;
  const snapshot = JSON.stringify(current);
  writes = writes.catch(() => {}).then(async () => {
    try { await AsyncStorage.setItem(KEY, snapshot); } catch (error) {
      dirty = true; console.warn('[LIVEXABeauty] Settings save failed', error);
    }
  });
  return writes;
}
export async function updateBeautySettings(patch: Partial<BeautySettings>) {
  await ensureLoaded();
  current = normalize({ ...current, ...patch });
  dirty = true;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => { void flushBeautySettings(); }, 200);
  await apply();
  return getBeautySettings();
}
export async function selectBeautyPreset(preset: Preset, intensity = 70) {
  return updateBeautySettings({ ...presetValues(preset, clamp(intensity)), preset, intensity: clamp(intensity), enabled: true, lensStyle: 0 });
}
export async function setBeautyIntensity(value: number) {
  await ensureLoaded();
  if (current.preset === 'Custom') return getBeautySettings();
  return updateBeautySettings({ ...presetValues(current.preset, clamp(value)), intensity: clamp(value) });
}
export async function resetBeautySettings() { return updateBeautySettings({ ...DEFAULT_BEAUTY, enabled: false }); }
export async function setBeautyPreview(value: boolean) { await ensureLoaded(); original = value; await apply(); }
export async function getBeautyStatus(): Promise<BeautyStatus> {
  if (!native?.getStatus) return { ...DEFAULT_BEAUTY_STATUS };
  return { ...DEFAULT_BEAUTY_STATUS, ...await native.getStatus() };
}
