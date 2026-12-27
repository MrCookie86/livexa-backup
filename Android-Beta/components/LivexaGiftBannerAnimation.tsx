import React, { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { getGiftBannerAsset } from './LivexaGiftBannerAssetRegistry';
import { loadCachedRemoteGiftLottie } from './LivexaRemoteGiftBannerAsset';
type LottieSource = React.ComponentProps<typeof import('lottie-react-native').default>['source'];

class AnimationBoundary extends React.Component<{ children: React.ReactNode; onFailure: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFailure(); }
  render() { return this.state.failed ? null : this.props.children; }
}
function LottiePlayer(props: React.ComponentProps<typeof import('lottie-react-native').default>) {
  const Player = (require('lottie-react-native') as typeof import('lottie-react-native')).default;
  return <Player {...props} />;
}
function SvgaBannerPlayer(props: React.ComponentProps<typeof import('@dasimems/react-native-svga').SvgaPlayer>) {
  const Player = (require('@dasimems/react-native-svga') as typeof import('@dasimems/react-native-svga')).SvgaPlayer;
  return <Player {...props} />;
}

export function LivexaGiftBannerAnimation({ giftId, fallback, onVisible, remoteThumbnailUri }: {
  giftId: string; fallback: React.ReactNode; onVisible?: () => void; remoteThumbnailUri?: string;
}) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [complete, setComplete] = useState(false);
  const local = useMemo(() => getGiftBannerAsset(giftId), [giftId]);
  const [remote, setRemote] = useState<LottieSource | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'android' || local || !remoteThumbnailUri) return;
    let alive = true;
    void loadCachedRemoteGiftLottie(remoteThumbnailUri).then(value => {
      if (alive && value) setRemote(value as unknown as LottieSource);
    }).catch(() => {});
    return () => { alive = false; };
  }, [local, remoteThumbnailUri]);
  const lottieSource: LottieSource | null = useMemo(() =>
    local?.format === 'lottie' ? local.load() : remote, [local, remote]);
  const svgaSource = local?.format === 'svga' ? local.source : null;
  const animate = Platform.OS === 'android' && !!(lottieSource || svgaSource) && !failed && !complete;
  useEffect(() => {
    if (!animate || loaded) return;
    const timer = setTimeout(() => setFailed(true), 1000);
    return () => clearTimeout(timer);
  }, [animate, loaded]);
  const ready = () => { setLoaded(true); onVisible?.(); };
  return (
    <View pointerEvents="none" style={styles.icon}>
      {!animate || !loaded ? fallback : null}
      {animate && <View style={[StyleSheet.absoluteFill, { opacity: loaded ? 1 : 0 }]}>
        <AnimationBoundary onFailure={() => setFailed(true)}>
          {lottieSource ?
            <LottiePlayer source={lottieSource} style={styles.player} autoPlay loop={false}
              resizeMode="contain" cacheComposition={!!local}
              onAnimationLoaded={ready} onAnimationFailure={() => setFailed(true)}
              onAnimationFinish={cancelled => { if (!cancelled) setComplete(true); }} /> :
            <SvgaBannerPlayer source={svgaSource!} style={styles.player} autoPlay loops={1}
              muteBuiltInAudio playInBackground={false} scaleMode="aspectFit"
              onStart={ready} onError={() => setFailed(true)} onFinish={() => setComplete(true)} />}
        </AnimationBoundary>
      </View>}
    </View>
  );
}
const styles = StyleSheet.create({
  icon: { width: 28, height: 28, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  player: { width: 28, height: 28 },
});
