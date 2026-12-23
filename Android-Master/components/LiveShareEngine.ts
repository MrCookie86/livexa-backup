import { Share } from 'react-native';

export async function shareActiveLive(roomName: string | null | undefined) {
  if (!roomName || !roomName.startsWith('live-social-')) {
    throw new Error('No active LIVE room available to share.');
  }

  const liveUrl = `livesocial://live/${encodeURIComponent(roomName)}`;

  return Share.share({
    title: 'Watch my LIVE on Live Social',
    message: `Join my LIVE on Live Social:\n${liveUrl}`,
    url: liveUrl,
  });
}
