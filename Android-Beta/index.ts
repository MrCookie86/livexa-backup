import React from 'react';
import { Platform } from 'react-native';
import { registerRootComponent } from 'expo';
import { registerGlobals } from '@livekit/react-native';
import { setVideoCacheSizeAsync, clearVideoCacheAsync } from 'expo-video';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { markLivexaFeedCachePrepared } from './components/LivexaFeedCacheSession';
import { prepareLivexaOfflineDirectory } from './components/LivexaOfflineFeedWindow';

const startupBegin = Date.now();
const CACHE_CONFIG_KEY = 'livexa.video.cache.config.v2';
const CACHE_CONFIG_VALUE = '256MiB';

async function configureVideoCache() {
  if (Platform.OS !== 'android') return;

  try {
    // Independent local operations; no player is mounted until both complete.
    const [configured] = await Promise.all([
      AsyncStorage.getItem(CACHE_CONFIG_KEY),
      clearVideoCacheAsync(),
    ]);
    prepareLivexaOfflineDirectory();
    if (configured !== CACHE_CONFIG_VALUE) {
      await setVideoCacheSizeAsync(256 * 1024 * 1024);
      await AsyncStorage.setItem(CACHE_CONFIG_KEY, CACHE_CONFIG_VALUE);
    }
    markLivexaFeedCachePrepared();

    console.log('[STARTUP] Video cache configured');
  } catch (error) {
    console.warn('[STARTUP] Cache configuration failed', error);
  }
}

function LivexaBootstrap() {
  const [App, setApp] =
    React.useState<React.ComponentType | null>(null);

  React.useEffect(() => {
    let active = true;

    async function initialize() {
      const cacheReady = configureVideoCache();
      const RootApp = require('./App').default;
      await cacheReady;

      if (!active) return;
      setApp(() => RootApp);
    }

    void initialize();

    return () => {
      active = false;
    };
  }, []);

  return App ? React.createElement(App) : null;
}

registerGlobals();
registerRootComponent(LivexaBootstrap);

console.log(
  '[STARTUP] Root registered:',
  Date.now() - startupBegin,
  'ms'
);