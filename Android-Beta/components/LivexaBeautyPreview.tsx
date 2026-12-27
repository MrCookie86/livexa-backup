import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { CameraView } from 'expo-camera';
import { mediaDevices, RTCView, type MediaStream } from '@livekit/react-native-webrtc';
import { loadBeautySettings } from './LivexaBeautySettings';

export type BeautyPreviewHandle = { stop: () => Promise<void> };
type Props = { facing: 'front' | 'back'; onReady?: (ready: boolean) => void };
let cameraQueue: Promise<void> = Promise.resolve();
function serial(job: () => Promise<void>) {
  cameraQueue = cameraQueue.catch(() => {}).then(job);
  return cameraQueue;
}
function closeStream(stream: MediaStream | null) {
  if (!stream) return;
  try { stream.getTracks().forEach(track => track.stop()); }
  finally { stream.release(); }
}
const LivexaBeautyPreview = forwardRef<BeautyPreviewHandle, Props>(function LivexaBeautyPreview({ facing, onReady }, ref) {
  const streamRef = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const stopped = useRef(false);
  const callback = useRef(onReady);
  callback.current = onReady;
  const [url, setUrl] = useState('');
  const [error, setError] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background' && AppState.currentState !== 'inactive');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => subscription.remove();
  }, []);
  function stop(): Promise<void> {
    stopped.current = true;
    generation.current++;
    callback.current?.(false);
    setUrl('');
    setError(false);
    return serial(async () => {
      const old = streamRef.current;
      streamRef.current = null;
      closeStream(old);
      // Native camera release is dispatched asynchronously by WebRTC/Expo.
      await new Promise<void>(resolve => setTimeout(resolve, 300));
    });
  }
  useImperativeHandle(ref, () => ({ stop }), []);
  useEffect(() => {
    const token = ++generation.current;
    setUrl('');
    setError(false);
    callback.current?.(false);
    void serial(async () => {
      const old = streamRef.current;
      streamRef.current = null;
      closeStream(old);
      if (!foreground || stopped.current || token !== generation.current) return;
      await new Promise<void>(resolve => setTimeout(resolve, 200));
      if (stopped.current || token !== generation.current) return;
      let acquired: MediaStream | null = null;
      try {
        await loadBeautySettings();
        if (stopped.current || token !== generation.current) return;
        acquired = await mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: facing === 'front' ? 'user' : 'environment', width: 720, height: 1280, frameRate: 30 },
        });
        if (stopped.current || token !== generation.current) { closeStream(acquired); return; }
        const track = acquired.getVideoTracks()[0] as unknown as { _setVideoEffects?: (effects: string[]) => void | Promise<void> };
        if (typeof track?._setVideoEffects !== 'function') throw new Error('Local camera effect API missing');
        await track._setVideoEffects(['livexa-tencent-beauty']);
        if (stopped.current || token !== generation.current) { closeStream(acquired); return; }
        streamRef.current = acquired;
        setUrl(acquired.toURL());
        callback.current?.(true);
      } catch (e) {
        if (streamRef.current === acquired) streamRef.current = null;
        closeStream(acquired);
        await new Promise<void>(resolve => setTimeout(resolve, 300));
        if (token === generation.current) {
          setError(true);
          callback.current?.(false);
        }
        console.warn('[LIVEXABeauty] Local preview failed', e);
      }
    }).catch(e => {
      console.warn('[LIVEXABeauty] Preview lifecycle failed', e);
      if (token === generation.current) setError(true);
    });
    return () => {
      generation.current++;
      void serial(async () => {
        const old = streamRef.current;
        streamRef.current = null;
        closeStream(old);
      }).catch(console.warn);
    };
  }, [facing, foreground]);
  return (
    <View style={{ flex: 1, backgroundColor: '#080D0A' }}>
      {url ? <RTCView streamURL={url} mirror={facing === 'front'} objectFit="cover" style={StyleSheet.absoluteFill} /> :
        error && foreground && !stopped.current ? (
          <View style={{ flex: 1 }}>
            <CameraView style={{ flex: 1 }} facing={facing} />
            <View style={{ position: 'absolute', bottom: '32%', alignSelf: 'center', padding: 8, backgroundColor: '#18201B', borderRadius: 9 }}>
              <Text style={{ color: '#FFF', fontSize: 11 }}>Original preview · Enhance unavailable</Text>
            </View>
          </View>
        ) :
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 25 }}>
          <Text style={{ color: '#DBE5DE', textAlign: 'center' }}>{error ? 'Enhance camera unavailable. You can still start LIVE.' : 'Opening camera…'}</Text>
        </View>}
    </View>
  );
});
export default LivexaBeautyPreview;
