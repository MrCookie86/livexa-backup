import React from 'react';
import { getGiftThumbnailSource } from './GiftThumbnailSource';
import { Image, StyleSheet, Text, View } from 'react-native';
import { GIFT_PRESENTATION_CATALOG } from './GiftStudioCatalog';

type Props = {
  giftId: string | null;
};

export default function MultiGuestRecipientGiftIcon({ giftId }: Props) {
  if (!giftId) return null;

  const gift = GIFT_PRESENTATION_CATALOG.find(
    item => item.id === giftId
  );

  if (!gift) return null;

  return (
    <View pointerEvents="none" style={styles.container}>
      {gift.assetImageSource ? (
        <Image
          source={getGiftThumbnailSource(gift.assetImageSource)}
          style={styles.icon}
          resizeMode="contain"
        />
      ) : (
        <Text style={styles.emoji}>{gift.icon}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: '38%',
    alignSelf: 'center',
    zIndex: 25,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    width: 48,
    height: 48,
  },
  emoji: {
    fontSize: 42,
  },
});
