import { prepareRemoteVap, prepareLocalVap, retainRemoteGiftAsset } from './RemoteVapCacheEngine';
import React, { useEffect, useState } from 'react';
import {
  requireNativeComponent,
  Platform,
  StyleSheet,
  ViewProps,
  NativeSyntheticEvent,
} from 'react-native';
import { Asset } from 'expo-asset';

type NativeProps = ViewProps & {
  filePath: string;
  onVapDiagnostic?: (event: NativeSyntheticEvent<{ message: string }>) => void;
  onVapStarted?: () => void;
  onVapCompleted?: () => void;
  onVapError?: (
    event: NativeSyntheticEvent<{ message: string }>
  ) => void;
};

const vapGlobal = globalThis as typeof globalThis & {
  __LiveSocialVapNativeView?: React.ComponentType<NativeProps>;
};

const NativeVapPlayer =
  Platform.OS === 'android'
    ? (vapGlobal.__LiveSocialVapNativeView ??=
        requireNativeComponent<NativeProps>('LiveSocialVapPlayer'))
    : null;

type Props = {
  source: number | string;
  remoteGiftId?: string;
  remoteVersion?: number;
  onStarted: () => void;
  onCompleted: () => void;
  onError: (message: string) => void;
};

export default function LiveSocialVapPlayer({
  source,
  remoteGiftId,
  remoteVersion,
  onStarted,
  onCompleted,
  onError,
}: Props) {
  const [filePath, setFilePath] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false; let releaseCache: (() => void) | undefined;

    console.log('[VAP] Preparing asset:', remoteGiftId ?? 'local');

    const prepare = async () => {
      try {
        if (!NativeVapPlayer) {
          throw new Error('VAP player unavailable');
        }

        // REMOTE_VAP_LOCAL_FILE_V1
        if (
          typeof source === 'string' &&
          source.startsWith('file://')
        ) {
          const localPath = decodeURIComponent(
            source.replace(/^file:\/\//, '')
          );

          if (!cancelled) {
            setFilePath(localPath);
          }

          return;
        }

        // REMOTE_VAP_CACHE_PLAYER_V1
        if (
          typeof source === 'string' &&
          remoteGiftId &&
          typeof remoteVersion === 'number'
        ) {
          releaseCache = retainRemoteGiftAsset(remoteGiftId, remoteVersion, "mp4");
          const localUri = await prepareRemoteVap(
            remoteGiftId,
            remoteVersion,
            source
          );

          if (!cancelled) {
            setFilePath(
              decodeURIComponent(
                localUri.replace(/^file:\/\//, '')
              )
            );
          }

          return;
        }

        if (typeof source === 'number') {
          const localUri = await prepareLocalVap(source);

          if (!cancelled) {
            setFilePath(
              decodeURIComponent(
                localUri.replace(/^file:\/\//, '')
              )
            );
          }

          return;
        }

        const asset =
          Asset.fromURI(source);

        await asset.downloadAsync();
        console.log('[VAP] Asset ready:', asset.localUri);

        if (!asset.localUri) {
          throw new Error('VAP local file unavailable');
        }

        const path = decodeURIComponent(
          asset.localUri.replace(/^file:\/\//, '')
        );

        if (!cancelled) {
          setFilePath(path);
        }
      } catch (error) {
        if (!cancelled) {
          onError(String(error));
        }
      }
    };

    prepare();

    return () => {
      cancelled = true; releaseCache?.();
    };
  }, [source, remoteGiftId, remoteVersion]);

  const lastStage = React.useRef("awaiting native event");
  const startupTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // REMOTE_VAP_STARTUP_TIMEOUT_V1
    if (!filePath || !NativeVapPlayer) {
      return;
    }

    console.log("[VAP] Native startup timer started");
    startupTimer.current = setTimeout(() => {
      console.warn('[VAP] Native timeout stage:', lastStage.current);
      onError('VAP startup timeout');
    }, 5000);

    return () => {
      if (startupTimer.current) clearTimeout(startupTimer.current);
    };
  }, [source, remoteGiftId, remoteVersion, filePath]);

  if (!NativeVapPlayer || !filePath) {
    return null;
  }

  return (
    <NativeVapPlayer
      key={filePath}
      style={{ flex: 1, width: "100%", height: "100%" }}
      pointerEvents="none"
      filePath={filePath}
      onLayout={(e) => console.log("[VAP Layout]", e.nativeEvent.layout)}
      onVapDiagnostic={(event) => {
        lastStage.current = event.nativeEvent.message;
        console.log("[VAP Native]", lastStage.current);
      }}
      onVapStarted={() => {
        if (startupTimer.current) clearTimeout(startupTimer.current);
        onStarted();
      }}
      onVapCompleted={() => {
        if (startupTimer.current) clearTimeout(startupTimer.current);
        onCompleted();
      }}
      onVapError={(event) => {
        if (startupTimer.current) clearTimeout(startupTimer.current);
        onError(event.nativeEvent.message);
      }}
    />
  );
}



