import { Share } from 'react-native';

export async function shareActiveLive(roomName: string | null | undefined) {
  if (!roomName || !roomName.startsWith('live-social-')) {
    throw new Error('No active LIVE room available to share.');
  }

  const liveUrl = `livesocial://live/${encodeURIComponent(roomName)}`;

  return Share.share({
    title: 'Watch my LIVE on LIVEXA',
    message: `Join my LIVE on LIVEXA:\n${liveUrl}`,
    url: liveUrl,
  });
}
