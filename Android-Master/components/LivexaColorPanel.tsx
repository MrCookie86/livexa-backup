import React, { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { Canvas, Image as SkiaImage, ColorMatrix, type SkImage } from '@shopify/react-native-skia';
import { filterMatrix, filterNames } from './VideoFilterEngine';
import { type AdjustmentState, type VideoColorState, videoColorDefaults } from './VideoAdjustmentEngine';

const GREEN = '#19F45B';
const adjustments = [
  ['brightness', 'Light', 'sunny-outline'],
  ['contrast', 'Contrast', 'contrast-outline'],
  ['saturation', 'Color', 'color-palette-outline'],
  ['exposure', 'Exposure', 'aperture-outline'],
  ['temperature', 'Warmth', 'thermometer-outline'],
  ['tint', 'Tint', 'color-filter-outline'],
  ['highlights', 'Highlights', 'sunny-outline'],
  ['shadows', 'Shadows', 'moon-outline'],
  ['sharpness', 'Sharpness', 'scan-outline'],
  ['fade', 'Fade', 'contrast-outline'],
  ['vignette', 'Vignette', 'ellipse-outline'],
] as const;
type Props = {
  mode: 'photo' | 'video';
  tab: 'Filters' | 'Adjust';
  value: VideoColorState;
  source: SkImage | null;
  onTab: (tab: 'Filters' | 'Adjust') => void;
  onChange: (value: VideoColorState) => void;
  onCancel: () => void;
  onApply: () => void;
  busy?: boolean;
  error?: string;
  canApply?: boolean;
};
export default function LivexaColorPanel({
  mode, tab, value, source, onTab, onChange, onCancel, onApply,
  busy = false, error, canApply = true,
}: Props) {
  const [selectedAdjust, setSelectedAdjust] = useState<keyof AdjustmentState>('brightness');
  const available = mode === 'photo' ? adjustments.slice(0, 6) : adjustments;
  const current = available.find(a => a[0] === selectedAdjust) ?? available[0];
  const key = current[0];
  const isFilters = tab === 'Filters';
  const sliderValue = isFilters ? value.intensity : value[key];
  const min = isFilters || ['sharpness', 'fade', 'vignette'].includes(key) ? 0 : -100;
  const sliderDisabled = busy || (isFilters && value.name === 'Original');
  return (
    <View style={s.panel}>
      <View style={s.header}>
        <Pressable accessibilityLabel="Cancel color edits" disabled={busy} onPress={onCancel} style={s.iconButton}>
          <Ionicons name="close" size={23} color="#dbe2e4" />
        </Pressable>
        <View style={s.tabs}>
          {(['Filters', 'Adjust'] as const).map(item => (
            <Pressable key={item} accessibilityRole="tab" accessibilityState={{selected: tab === item}} disabled={busy} onPress={() => onTab(item)} style={[s.tab, tab === item && s.activeTab]}>
              <Text style={[s.tabText, tab === item && { color: '#fff' }]}>{item}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable accessibilityLabel="Reset color edits" disabled={busy} onPress={() => onChange({...videoColorDefaults})} style={s.iconButton}>
          <Ionicons name="refresh-outline" size={20} color="#aebbbc" />
        </Pressable>
        <Pressable accessibilityLabel="Apply color edits" disabled={busy || !canApply} onPress={onApply} style={[s.confirm, (busy || !canApply) && { opacity: .45 }]}>
          {busy ? <ActivityIndicator size="small" color="#06120a" /> : <Ionicons name="checkmark" size={23} color="#06120a" />}
        </Pressable>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip} style={{ flexGrow: 0 }}>
        {isFilters ? filterNames.map(name => {
          const selected = value.name === name;
          return (
            <Pressable accessibilityRole="button" accessibilityLabel={name + ' filter'} accessibilityState={{selected}} disabled={busy} key={name} onPress={() => onChange({...value, name, intensity: value.name === 'Original' && value.intensity === 0 ? 100 : value.intensity})} style={s.tile}>
              <View style={[s.thumbnail, selected && s.selected]}>
                {source ? (
                  <Canvas style={s.image}>
                    <SkiaImage image={source} x={0} y={0} width={46} height={46} fit="cover">
                      <ColorMatrix matrix={filterMatrix({name,intensity:100})} />
                    </SkiaImage>
                  </Canvas>
                ) : <Ionicons name="image-outline" color="#7f9096" size={21}/>}
              </View>
              <Text numberOfLines={1} style={[s.tileLabel, selected && {color:GREEN}]}>{name}</Text>
            </Pressable>
          );
        }) : available.map(([id,label,icon]) => (
          <Pressable accessibilityLabel={label} accessibilityState={{selected:key===id}} disabled={busy} key={id} onPress={() => setSelectedAdjust(id)} style={s.tile}>
            <View style={[s.adjustIcon,key===id && s.selected]}><Ionicons name={icon} size={23} color={key===id?GREEN:'#ddd'}/></View>
            <Text numberOfLines={1} style={[s.tileLabel,key===id && {color:GREEN}]}>{label}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <View style={s.sliderRow}>
        <Text style={s.sliderLabel}>{isFilters ? 'Strength' : current[1]}</Text>
        <Slider key={isFilters?'intensity':key} accessibilityLabel={isFilters?'Filter strength':current[1]} disabled={sliderDisabled} style={{flex:1,height:32,opacity:sliderDisabled ? .45 : 1}} minimumValue={min} maximumValue={100} step={1} value={sliderValue} minimumTrackTintColor={GREEN} maximumTrackTintColor="#434e52" thumbTintColor="#fff" onValueChange={n=>onChange(isFilters?{...value,intensity:n}:{...value,[key]:n})}/>
        <Text style={s.value}>{isFilters?sliderValue+'%':(sliderValue>0?'+':'')+sliderValue}</Text>
      </View>
      {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  panel: { backgroundColor:'#11181c',borderTopLeftRadius:16,borderTopRightRadius:16,borderTopWidth:1,borderColor:'#29363c',paddingHorizontal:10,paddingTop:7,paddingBottom:4 },
  header:{flexDirection:'row',alignItems:'center',gap:5,height:36,marginBottom:8},
  iconButton:{width:33,height:34,alignItems:'center',justifyContent:'center'},
  tabs:{flex:1,flexDirection:'row',borderRadius:10,backgroundColor:'#212b30',padding:3},
  tab:{flex:1,paddingVertical:5,alignItems:'center',borderRadius:7},
  activeTab:{backgroundColor:'#35454a'},
  tabText:{color:'#aebbbc',fontSize:12,fontWeight:'700'},
  confirm:{width:38,height:32,backgroundColor:GREEN,borderRadius:10,alignItems:'center',justifyContent:'center'},
  strip:{gap:7,paddingHorizontal:1},
  tile:{width:58,alignItems:'center',gap:4},
  thumbnail:{width:50,height:50,borderRadius:10,borderWidth:2,borderColor:'#344149',backgroundColor:'#263035',overflow:'hidden',justifyContent:'center',alignItems:'center'},
  image:{width:46,height:46},
  selected:{borderColor:GREEN},
  adjustIcon:{width:50,height:50,borderRadius:13,borderWidth:2,borderColor:'#344149',backgroundColor:'#212a30',justifyContent:'center',alignItems:'center'},
  tileLabel:{fontSize:10,color:'#ddd',maxWidth:58,fontWeight:'600'},
  sliderRow:{flexDirection:'row',alignItems:'center',gap:4,minHeight:36},
  sliderLabel:{fontSize:11,color:'#ced7d9',width:63},
  value:{fontSize:11,color:'#fff',width:39,textAlign:'right',fontVariant:['tabular-nums']},
  error:{fontSize:11,color:'#ffb4b4',paddingVertical:4,textAlign:'center'},
});
