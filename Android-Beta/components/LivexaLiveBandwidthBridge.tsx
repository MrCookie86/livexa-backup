import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';
import { useRoomContext } from '@livekit/react-native';
import { ConnectionQuality, LocalVideoTrack, RemoteTrackPublication, RoomEvent, Track, VideoQuality } from 'livekit-client';
import { createLiveBandwidthPolicy, liveReceiveDimensions, type LiveBandwidthMode, type LiveLinkQuality } from './LivexaLiveBandwidthPolicy';

function normalizeQuality(value: ConnectionQuality): LiveLinkQuality {
  if (value === ConnectionQuality.Excellent) return 'excellent';
  if (value === ConnectionQuality.Good) return 'good';
  if (value === ConnectionQuality.Poor) return 'poor';
  if (value === ConnectionQuality.Lost) return 'lost';
  return 'unknown';
}

// Camera quality ceilings only. Keep SDK congestion control, capture and audio intact.
export default function LivexaLiveBandwidthBridge() {
  const room = useRoomContext();
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const policy = createLiveBandwidthPolicy();
    let mode: LiveBandwidthMode = 'normal';
    const applied = new WeakMap<RemoteTrackPublication, {mode: LiveBandwidthMode; track: unknown}>();
    const failed = new WeakMap<RemoteTrackPublication, {mode: LiveBandwidthMode; track: unknown}>();
    const publishApplied = new WeakMap<LocalVideoTrack, LiveBandwidthMode>();
    const publishFailed = new WeakMap<LocalVideoTrack, LiveBandwidthMode>();
    let stopped = false;
    let warned = false;
    const sync = () => {
      if (stopped) return;
      if (AppState.currentState !== 'active' || room.state !== 'connected') {
        policy.suspend();
        return;
      }
      const next = policy.update(normalizeQuality(room.localParticipant.connectionQuality), Date.now());
      if (mode !== next) {
        mode = next;
        console.log('[LIVE_BANDWIDTH]', 'receive ceiling', mode);
      }
      for (const publication of room.localParticipant.trackPublications.values()) {
        const track = publication.track;
        if (publication.source !== Track.Source.Camera || !(track instanceof LocalVideoTrack) ||
            !track.isSimulcast || !track.sender || publication.isMuted) continue;
        const previous = publishApplied.get(track);
        if ((mode === 'normal' && previous === undefined) || previous === mode || publishFailed.get(track) === mode) continue;
        try {
          track.setPublishingQuality(mode === 'normal' ? VideoQuality.HIGH :
            mode === 'medium' ? VideoQuality.MEDIUM : VideoQuality.LOW);
          publishApplied.set(track, mode);
          publishFailed.delete(track);
          console.log('[LIVE_BANDWIDTH]', 'publish ceiling', mode);
        } catch {
          publishFailed.set(track, mode);
          console.warn('[LIVE_BANDWIDTH] SDK publish ceiling unavailable');
        }
      }
      for (const participant of room.remoteParticipants.values()) {
        for (const publication of participant.trackPublications.values()) {
          if (!(publication instanceof RemoteTrackPublication) ||
              publication.source !== Track.Source.Camera || !publication.isSubscribed || !publication.track) continue;
          const previous = applied.get(publication);
          if (mode === 'normal' && !previous) continue; // Don't touch healthy default streams.
          if (previous?.mode === mode && previous.track === publication.track) continue;
          const failure = failed.get(publication);
          if (failure?.mode === mode && failure.track === publication.track) continue;
          try {
            // With Adaptive Stream, SDK chooses the smaller of this upper bound
            // and the actual attached renderer dimensions; it may go lower for bandwidth.
            const width = publication.dimensions?.width;
            const height = publication.dimensions?.height;
            publication.setVideoDimensions(liveReceiveDimensions(
              mode,
              width && Number.isFinite(width) && width > 0 ? width : 1280,
              height && Number.isFinite(height) && height > 0 ? height : 720,
            ));
            applied.set(publication, { mode, track: publication.track });
            failed.delete(publication);
          } catch {
            // Unsupported native/SDK behavior must never break media playback.
            failed.set(publication, { mode, track: publication.track });
            if (!warned) { warned = true; console.warn('[LIVE_BANDWIDTH] SDK quality ceiling unavailable'); }
          }
        }
      }
    };
    const localQuality = () => sync();
    const appState = AppState.addEventListener('change', () => { policy.suspend(); sync(); });
    const timer = setInterval(sync, 2000);
    room.on(RoomEvent.ConnectionQualityChanged, localQuality);
    room.on(RoomEvent.TrackSubscribed, sync);
    room.on(RoomEvent.LocalTrackPublished, sync);
    room.on(RoomEvent.Reconnected, sync);
    room.on(RoomEvent.ConnectionStateChanged, sync);
    sync();
    return () => {
      stopped = true;
      clearInterval(timer);
      appState.remove();
      room.off(RoomEvent.ConnectionQualityChanged, localQuality);
      room.off(RoomEvent.TrackSubscribed, sync);
      room.off(RoomEvent.LocalTrackPublished, sync);
      room.off(RoomEvent.Reconnected, sync);
      room.off(RoomEvent.ConnectionStateChanged, sync);
      // Full-room bridge lifetime matches room lifetime; on effect teardown restore
      // any ceiling if the room still exists, without subscribing or enabling tracks.
      if (room.state === 'connected') {
        for (const publication of room.localParticipant.trackPublications.values()) {
          const track = publication.track;
          if (track instanceof LocalVideoTrack && publishApplied.has(track) && publishApplied.get(track) !== 'normal') {
            try { track.setPublishingQuality(VideoQuality.HIGH); } catch {}
          }
        }
        for (const participant of room.remoteParticipants.values()) {
          for (const pub of participant.trackPublications.values()) {
            if (!(pub instanceof RemoteTrackPublication) || applied.get(pub)?.mode === undefined || applied.get(pub)?.mode === 'normal' ||
                !pub.isSubscribed || !pub.track) continue;
            try { pub.setVideoDimensions(liveReceiveDimensions('normal', pub.dimensions?.width, pub.dimensions?.height)); } catch {}
          }
        }
      }
    };
  }, [room]);
  return null;
}
