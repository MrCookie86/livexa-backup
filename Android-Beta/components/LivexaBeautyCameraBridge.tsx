import { loadBeautySettings } from './LivexaBeautySettings';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useRoomContext } from '@livekit/react-native';
import { RoomEvent, Track, LocalVideoTrack } from 'livekit-client';

export default function LivexaBeautyCameraBridge() {
  const room = useRoomContext();

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    loadBeautySettings().catch(console.warn);

    const attached = new WeakSet<object>();
    const pending = new WeakSet<object>();
    let disposed = false;

    const sync = () => {
      const track = room.localParticipant
        .getTrackPublication(Track.Source.Camera)
        ?.track as LocalVideoTrack | undefined;

      const media = track?.mediaStreamTrack as any;

      if (disposed || !media || attached.has(media) || pending.has(media)) return;

      if (typeof media._setVideoEffects !== 'function') {
        return;
      }

      try {
        pending.add(media);
        Promise.resolve(media._setVideoEffects(['livexa-tencent-beauty']))
          .then(() => { if (!disposed) attached.add(media); })
          .catch(error => console.warn('[LIVEXABeauty] Camera attach failed', error))
          .finally(() => pending.delete(media));
      } catch (error) {
        pending.delete(media);
        console.warn('[LIVEXABeauty] Camera attach failed', error);
      }
    };

    room.on(RoomEvent.LocalTrackPublished, sync);
    room.on(RoomEvent.TrackUnmuted, sync);
    room.on(RoomEvent.Reconnected, sync);

    sync();

    const timer = setInterval(sync, 1000);

    return () => {
      disposed = true;
      clearInterval(timer);
      room.off(RoomEvent.LocalTrackPublished, sync);
      room.off(RoomEvent.TrackUnmuted, sync);
      room.off(RoomEvent.Reconnected, sync);
    };
  }, [room]);

  return null;
}
