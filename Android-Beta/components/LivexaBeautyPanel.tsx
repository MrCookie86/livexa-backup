import React, { useEffect, useRef, useState } from 'react';
import { Modal, View, Text, Pressable, ScrollView, StyleSheet, Switch, useWindowDimensions } from 'react-native';
import Slider from '@react-native-community/slider';
import Ionicons from '@expo/vector-icons/Ionicons';
import {
  CONTROLS, PRESETS, type Control, type Preset, type BeautySettings,
  getBeautySettings, loadBeautySettings, updateBeautySettings, selectBeautyPreset, setBeautyIntensity,
  resetBeautySettings, setBeautyPreview, getBeautyStatus, DEFAULT_BEAUTY_STATUS, flushBeautySettings,
} from './LivexaBeautySettings';

const GREEN = '#19F45B';
const presetIcons = ['leaf-outline', 'sunny-outline', 'diamond-outline', 'sparkles-outline', 'person-outline', 'color-wand-outline'] as const;
export default function LivexaBeautyPanel({ onClose }: { onClose: () => void }) {
  const { height } = useWindowDimensions();
  const [settings, setSettings] = useState(getBeautySettings);
  const [status, setStatus] = useState(DEFAULT_BEAUTY_STATUS);
  const [tab, setTab] = useState<'presets' | 'adjust'>('presets');
  const [selected, setSelected] = useState<Control>('smooth');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const [original, setOriginal] = useState(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    loadBeautySettings().then(value => {
      if (alive.current) { setSettings(value); setReady(true); }
    }).catch(() => { if (alive.current) setError(true); });
    const poll = () => { getBeautyStatus().then(value => { if (alive.current) setStatus(value); }).catch(() => {}); };
    poll();
    const id = setInterval(poll, 650);
    return () => {
      alive.current = false;
      clearInterval(id);
      void setBeautyPreview(false).catch(console.warn);
      void flushBeautySettings();
    };
  }, []);
  function run(action: Promise<BeautySettings>) {
    void action.then(value => { if (alive.current) setSettings(value); })
      .catch(() => { if (alive.current) setError(true); });
  }
  const value = tab === 'presets' ? settings.intensity : settings[selected];
  const active = CONTROLS.some(([key]) => settings[key] > 0);
  const rejected = CONTROLS.filter(([key], i) => settings[key] > 0 && (status.rejectedMask & (1 << i)) !== 0);
  const label = error ? 'Unavailable' : !ready ? 'Loading…' : !status.authorized ? 'License not ready'
    : original ? 'Original' : !settings.enabled || !active ? 'Off' : rejected.length ? 'Some effects unavailable'
    : !status.processing ? 'Starting camera…' : status.faceDetected ? 'AI tracking' : 'No face detected';
  function change(v: number) {
    if (!ready) return;
    const rounded = Math.round(v);
    if (tab === 'presets') {
      if (settings.preset === 'Custom') return;
      setSettings(old => ({ ...old, intensity: rounded }));
      run(setBeautyIntensity(rounded));
    } else {
      setSettings(old => ({ ...old, [selected]: rounded, preset: 'Custom', enabled: true }));
      run(updateBeautySettings({ [selected]: rounded, preset: 'Custom', enabled: true }));
    }
  }
  function compare(showOriginal: boolean) {
    setOriginal(showOriginal);
    void setBeautyPreview(showOriginal).catch(() => { if (alive.current) setError(true); });
  }
  return (
    <View style={[styles.panel, { height: height * 0.25 }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Enhance</Text>
        <Text numberOfLines={1} style={[styles.status, status.processing && status.faceDetected && !rejected.length && { color: GREEN }]}>{label}</Text>
        <Switch disabled={!ready} value={settings.enabled} onValueChange={enabled => run(updateBeautySettings({ enabled }))} trackColor={{ false: '#434849', true: '#14743B' }} thumbColor={settings.enabled ? GREEN : '#AAA'} style={{ transform: [{ scale: 0.73 }] }} />
        <Pressable accessibilityLabel="Close Enhance" onPress={onClose} hitSlop={8}><Ionicons name="close" color="#FFF" size={23} /></Pressable>
      </View>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 5 }}>
        <View style={styles.tabs}>
          <Pressable onPress={() => setTab('presets')}><Text style={[styles.tab, tab === 'presets' && styles.selected]}>Looks</Text></Pressable>
          <Pressable onPress={() => setTab('adjust')}><Text style={[styles.tab, tab === 'adjust' && styles.selected]}>Adjust</Text></Pressable>
          <View style={{ flex: 1 }} />
          <Pressable disabled={!ready} onPress={() => run(resetBeautySettings())}><Text style={styles.small}>Reset</Text></Pressable>
          <Pressable disabled={!ready || !settings.enabled} onPressIn={() => compare(true)} onPressOut={() => compare(false)} accessibilityLabel="Hold for original video"><Text style={[styles.small, original && styles.selected]}>{original ? 'Original' : 'Before / After'}</Text></Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.items} keyboardShouldPersistTaps="handled">
          {tab === 'presets' ? (Object.keys(PRESETS) as Preset[]).map((preset, i) => (
            <Pressable key={preset} disabled={!ready} onPress={() => run(selectBeautyPreset(preset))} style={styles.item}>
              <View style={[styles.round, settings.preset === preset && settings.enabled && styles.activeRound]}><Ionicons name={presetIcons[i]} size={21} color={settings.preset === preset && settings.enabled ? GREEN : '#DDD'} /></View>
              <Text style={[styles.caption, settings.preset === preset && settings.enabled && styles.selected]}>{preset}</Text>
            </Pressable>
          )) : CONTROLS.map(([key, title], i) => (
            <Pressable key={key} onPress={() => setSelected(key)} style={styles.item}>
              <View style={[styles.round, key === selected && styles.activeRound]}><Ionicons name={key === 'lens' || key === 'eyes' ? 'eye-outline' : 'options-outline'} size={20} color={key === selected ? GREEN : '#DDD'} /></View>
              <Text style={[styles.caption, selected === key && styles.selected]}>{title}{(status.rejectedMask & (1 << i)) !== 0 && settings[key] > 0 ? ' !' : ''}</Text>
            </Pressable>
          ))}
        </ScrollView>
        {tab === 'adjust' && selected === 'lens' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7, paddingVertical: 3 }}>
            {Array.from({ length: 10 }, (_, i) => (
              <Pressable key={i} disabled={!ready} onPress={() => run(updateBeautySettings({ lensStyle: i, lens: settings.lens || 30, preset: 'Custom', enabled: true }))} style={[styles.lens, settings.lensStyle === i && styles.activeRound]}><Text style={styles.small}>Lens {i + 1}</Text></Pressable>
            ))}
          </ScrollView>
        )}
        <View style={styles.sliderRow}>
          <Text style={styles.small}>{tab === 'presets' ? settings.preset === 'Custom' ? 'Custom' : 'Intensity' : CONTROLS.find(([key]) => key === selected)?.[1]}</Text>
          <Slider style={{ flex: 1, height: 29 }} minimumValue={0} maximumValue={100} step={1} value={value}
            disabled={!ready || (tab === 'presets' && settings.preset === 'Custom')}
            minimumTrackTintColor={GREEN} maximumTrackTintColor="#454B4B" thumbTintColor="#F3FFF6"
            onValueChange={change} accessibilityLabel="Enhance intensity" />
          <Text style={[styles.small, { color: GREEN, width: 25, textAlign: 'right' }]}>{value}</Text>
        </View>
      </ScrollView>
    </View>
  );
}
export function LivexaEnhanceSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  if (!visible) return null;
  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable accessibilityLabel="Close Enhance" onPress={onClose} style={{ flex: 1 }} />
        <LivexaBeautyPanel onClose={onClose} />
      </View>
    </Modal>
  );
}
const styles = StyleSheet.create({
  panel: { backgroundColor: '#111819', borderTopLeftRadius: 20, borderTopRightRadius: 20, borderTopWidth: 1, borderColor: '#34443A', paddingHorizontal: 14, paddingTop: 5, paddingBottom: 4 },
  header: { flexDirection: 'row', alignItems: 'center', height: 34 },
  title: { color: '#FFF', fontSize: 15, fontWeight: '800', marginRight: 8 },
  status: { color: '#A6B4AC', fontSize: 10, flex: 1 },
  tabs: { flexDirection: 'row', alignItems: 'center', gap: 13, marginBottom: 4 },
  tab: { color: '#A0ADA6', fontSize: 13, fontWeight: '700' },
  selected: { color: GREEN },
  small: { color: '#DCE5DF', fontSize: 10 },
  items: { gap: 11, paddingVertical: 3, paddingRight: 10 },
  item: { width: 56, alignItems: 'center' },
  round: { width: 37, height: 37, borderRadius: 19, backgroundColor: '#25302B', borderWidth: 1, borderColor: '#39483E', alignItems: 'center', justifyContent: 'center' },
  activeRound: { borderColor: GREEN, backgroundColor: '#163A27' },
  caption: { color: '#CCD7CF', fontSize: 10, textAlign: 'center', marginTop: 3 },
  lens: { borderWidth: 1, borderColor: '#35443B', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 5 },
  sliderRow: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 29 },
});
