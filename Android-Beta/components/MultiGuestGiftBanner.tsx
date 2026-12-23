import React from 'react';
import { getGiftThumbnailSource } from './GiftThumbnailSource';
import { Image, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { GIFT_PRESENTATION_CATALOG } from './GiftStudioCatalog';
import type { VerifiedGiftComment } from './SoloLiveGiftReceiver';

type Props = {
  gift: VerifiedGiftComment | null;
};

export default function MultiGuestGiftBanner({ gift }: Props) {
  const { width } = useWindowDimensions();
  if (!gift) return null;

  const catalogGift = GIFT_PRESENTATION_CATALOG.find(
    item => item.id === gift.giftId
  );

  const senderName =
    gift.displayName?.trim() ||
    gift.username?.trim() ||
    'Live User';

  return (
    <View pointerEvents="none" style={[styles.banner, { top: width * 1.40 - 50 + 5 }]}>
      {gift.avatarUrl ? (
        <Image source={{ uri: gift.avatarUrl }} style={styles.avatar} />
      ) : (
        <View style={[styles.avatar, styles.fallback]}>
          <Text style={styles.initial}>
            {senderName.charAt(0).toUpperCase()}
          </Text>
        </View>
      )}

      <View style={styles.details}>
        <Text style={styles.sender} numberOfLines={1}>
          {senderName}
        </Text>
        <Text style={styles.description} numberOfLines={1}>
          sent {gift.giftName}
          {gift.recipientName ? ` to ${gift.recipientName}` : ''}
        </Text>
      </View>

      {catalogGift?.assetImageSource ? (
        <Image
          source={getGiftThumbnailSource(catalogGift.assetImageSource)}
          style={styles.giftIcon}
          resizeMode="contain"
        />
      ) : (
        <Text style={styles.giftFallback}>
          {catalogGift?.icon ?? '🎁'}
        </Text>
      )}

      <Text style={styles.quantity}>×{gift.quantity}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute',
    left: 8,
    // Positioned against the Multi-Guest Host panel bottom.
    zIndex: 30,
    maxWidth: 310,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 24,
    backgroundColor: 'rgba(30,65,90,0.88)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    marginRight: 7,
  },
  fallback: {
    backgroundColor: '#30465A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  details: {
    flexShrink: 1,
    maxWidth: 160,
  },
  sender: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  description: {
    color: '#D8F3FF',
    fontSize: 10,
  },
  giftIcon: {
    width: 36,
    height: 36,
    marginLeft: 5,
  },
  giftFallback: {
    fontSize: 25,
    marginLeft: 5,
  },
  quantity: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    marginLeft: 4,
  },
});
