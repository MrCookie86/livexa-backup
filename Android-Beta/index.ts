import { registerRootComponent } from 'expo';
import { registerGlobals } from '@livekit/react-native';
import { Platform } from 'react-native';
import { setVideoCacheSizeAsync } from 'expo-video';

const startupBegin = Date.now();

async function bootstrap() {
  if (Platform.OS === 'android') {
    try {
      await setVideoCacheSizeAsync(256 * 1024 * 1024);
      console.log('[VIDEO_CACHE] Limit configured: 256 MiB');
    } catch (error) {
      console.warn('[VIDEO_CACHE] Configuration failed', error);
    }
  }

  console.log('[STARTUP] App import BEGIN');
  const App = require('./App').default;
  console.log('[STARTUP] App import DONE:', Date.now() - startupBegin, 'ms');

  console.log('[STARTUP] LiveKit globals BEGIN');
  registerGlobals();
  console.log('[STARTUP] LiveKit globals DONE:', Date.now() - startupBegin, 'ms');

  registerRootComponent(App);
  console.log('[STARTUP] Root registered:', Date.now() - startupBegin, 'ms');
}

void bootstrap();