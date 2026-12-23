import React, { useEffect, useState, useRef } from 'react';
import {
  View, Text, Image, Pressable, ScrollView,
  ActivityIndicator, StyleSheet, Alert, Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';
import {
  getFollowStatus,
  performFollowAction,
  type FollowStatus,
} from './LivexaFollowRequestEngine';
import { Image as ExpoImage } from 'expo-image';
import { GIFT_PRESENTATION_CATALOG } from './GiftStudioCatalog';

const GALLERY_THUMBNAILS: Record<string, number> = {
  'basic-sweet-donut': require('../assets/gallery-thumbnails/sweet-donut.png'),
  'basic-corgi': require('../assets/gallery-thumbnails/corgi.png'),
  'basic-butterfly': require('../assets/gallery-thumbnails/butterfly.png'),
  'basic-teddy-heart': require('../assets/gallery-thumbnails/teddy-heart.png'),
  'basic-standard-swan-love': require('../assets/gallery-thumbnails/swan-love.png'),
  'basic-standard-crystal-butterfly': require('../assets/gallery-thumbnails/crystal-butterfly.png'),
  'dubai-desert-safari': require('../assets/gallery-thumbnails/desert-safari.png'),
  'exclusive-dolphin': require('../assets/gallery-thumbnails/dolphin.png'),
  'burj-khalifa': require('../assets/gallery-thumbnails/white-tiger.png'),
  'unicorn': require('../assets/gallery-thumbnails/unicorn.png'),
  'legend-lion': require('../assets/gallery-thumbnails/lion.png'),
};

type Gift = {
  gift_id: string;
  name: string;
  quantity: number;
};

type Profile = {
  id: string;
  display_name: string | null;
  username: string | null;
  avatar_url: string | null;
};

type Props = {
  visible: boolean;
  userId: string | null;
  onClose: () => void;
  onGalleryGiftPress?: (giftId: string) => void;
  onWatchLivePress?: () => void;
};

export default function LiveProfileBottomSheet({
  visible, userId, onClose, onGalleryGiftPress, onWatchLivePress,
}: Props) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [viewerId, setViewerId] = useState<string | null>(null);
  const [level, setLevel] = useState<number | null>(null);
  const [gifts, setGifts] = useState<Gift[]>([]);
  const [giftLoaded, setGiftLoaded] = useState(false);
  const [followStatus, setFollowStatus] =
    useState<FollowStatus | null>(null);
  const actionLock = useRef(false);
  const popupGeneration = useRef(0);
  const [followsMe, setFollowsMe] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);

  type GalleryProgress = {
    gift_id: string;
    target_quantity: number;
    progress: number;
    unlocked: boolean;
    top_gifter_id: string | null;
    top_gifter_quantity: number;
  };

  const [galleryProgress, setGalleryProgress] =
    useState<Record<string, GalleryProgress>>({});
  const [galleryLoading, setGalleryLoading] = useState(false);
  const [galleryGifters, setGalleryGifters] = useState<
    Record<string, {
      username: string | null;
      display_name: string | null;
      avatar_url: string | null;
    }>
  >({});
  const [galleryError, setGalleryError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !galleryOpen || !userId) return;

    let active = true;
    setGalleryLoading(true);
    setGalleryError(null);
    setGalleryProgress({});
    setGalleryGifters({});

    const loadGallery = async () => {
      const { data, error } = await supabase.rpc(
        'get_live_gallery_progress',
        { p_user_id: userId }
      );

      if (!active) return;

      if (error) {
        setGalleryError(error.message);
        setGalleryLoading(false);
        return;
      }

      const records: Record<string, GalleryProgress> = {};

      for (const item of data ?? []) {
        records[item.gift_id] = {
          gift_id: item.gift_id,
          target_quantity: Number(item.target_quantity),
          progress: Number(item.progress),
          unlocked: item.unlocked === true,
          top_gifter_id: item.top_gifter_id ?? null,
          top_gifter_quantity: Number(item.top_gifter_quantity),
        };
      }

      const gifterIds = [...new Set(
        Object.values(records)
          .map(item => item.top_gifter_id)
          .filter((id): id is string => !!id)
      )];

      if (gifterIds.length > 0) {
        const { data: profiles, error: profileError } = await supabase
          .from('profiles')
          .select('id, username, display_name, avatar_url')
          .in('id', gifterIds);

        if (!active) return;

        if (profileError) {
          console.warn('[GiftGallery] Gifter profiles:', profileError.message);
        } else {
          const mapped: Record<string, {
            username: string | null;
            display_name: string | null;
            avatar_url: string | null;
          }> = {};

          for (const profile of profiles ?? []) {
            mapped[profile.id] = {
              username: profile.username,
              display_name: profile.display_name,
              avatar_url: profile.avatar_url,
            };
          }

          setGalleryGifters(mapped);
        }
      }

      if (!active) return;
      setGalleryProgress(records);
      setGalleryLoading(false);
    };

    void loadGallery();

    return () => {
      active = false;
    };
  }, [visible, galleryOpen, userId]);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const generation = ++popupGeneration.current;
    if (!visible) return;

    let active = true;

    setProfile(null);
    setViewerId(null);
    setLevel(null);
    setGifts([]);
    setGiftLoaded(false);
    setFollowStatus(null);
    setBusy(false);
    setFollowsMe(false);
    setLoaded(false);
    setGalleryOpen(false);
    setError(null);

    if (!userId) {
      setError('Profile unavailable.');
      setLoaded(true);
      return () => { active = false; };
    }

    const load = async () => {
      try {
        const { data: auth, error: authError } =
          await supabase.auth.getUser();

        if (authError || !auth.user) {
          throw new Error('Please sign in again.');
        }

        const currentId = auth.user.id;

        const [profileResult, giftsResult, followsResult, verifiedStatus] =
          await Promise.all([
            supabase
              .from('profiles')
              .select('id, display_name, username, avatar_url')
              .eq('id', userId)
              .maybeSingle(),

            supabase.rpc('get_live_profile_public_gifts', {
              p_user_id: userId,
            }),

            supabase
              .from('profile_follows')
              .select('follower_id, following_id')
              .in('follower_id', [currentId, userId])
              .in('following_id', [currentId, userId]),

            getFollowStatus(currentId, userId)
              .catch(() => null),
          ]);

        if (!active) return;

        if (profileResult.error || !profileResult.data) {
          throw new Error(
            profileResult.error?.message ?? 'Profile not found.'
          );
        }

        setProfile(profileResult.data);
        setViewerId(currentId);

        if (!giftsResult.error && giftsResult.data) {
          const result = giftsResult.data as {
            gifter_level?: unknown;
            received_gifts?: unknown;
          };

          if (
            typeof result.gifter_level === 'number' &&
            Number.isFinite(result.gifter_level)
          ) {
            setLevel(result.gifter_level);
          }

          if (Array.isArray(result.received_gifts)) {
            setGifts(
              result.received_gifts.filter(
                (gift: any) =>
                  typeof gift.gift_id === 'string' &&
                  typeof gift.name === 'string' &&
                  typeof gift.quantity === 'number'
              )
            );
          }

          setGiftLoaded(true);
        } else {
          console.warn(
            '[LiveProfile] Public gifts:',
            giftsResult.error?.message
          );
        }

        if (!followsResult.error) {
          const relations = followsResult.data ?? [];

          setFollowStatus(verifiedStatus);

          setFollowsMe(relations.some(
            row =>
              row.follower_id === userId &&
              row.following_id === currentId
          ));
        } else {
          console.warn(
            '[LiveProfile] Follow status:',
            followsResult.error.message
          );
        }
      } catch (e: any) {
        if (active) {
          setError(e?.message ?? 'Unable to load profile.');
        }
      } finally {
        if (active && generation === popupGeneration.current) {
          setLoaded(true);
        }
      }
    };

    void load();

    return () => {
      active = false;
      popupGeneration.current++;
    };
  }, [visible, userId]);

  const follow = async () => {
    if (!visible || !userId || !viewerId ||
        userId === viewerId || actionLock.current ||
        followStatus !== 'not_following') return;

    const generation = popupGeneration.current;
    actionLock.current = true;
    setBusy(true);

    try {
      const status = await performFollowAction(
        viewerId,
        userId,
        'follow'
      );

      if (generation !== popupGeneration.current) return;

      setFollowStatus(status);

      const reverse = await supabase
        .from('profile_follows')
        .select('follower_id')
        .eq('follower_id', userId)
        .eq('following_id', viewerId)
        .maybeSingle();

      if (generation === popupGeneration.current &&
          !reverse.error) {
        setFollowsMe(!!reverse.data);
      }
    } catch (e: any) {
      if (generation === popupGeneration.current) {
        Alert.alert('Follow', e?.message ?? 'Unable to follow.');
      }
    } finally {
      actionLock.current = false;
      if (generation === popupGeneration.current) {
        setBusy(false);
      }
    }
  };

  if (!visible) return null;

  const ownProfile = !!viewerId && viewerId === userId;
  const displayName =
    profile?.display_name?.trim() ||
    profile?.username?.trim() ||
    'Profile';

  // CRYSTAL_PROFILE_BOTTOM_MODAL_V2
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent={false}
      navigationBarTranslucent={false}
      onRequestClose={galleryOpen
        ? () => setGalleryOpen(false)
        : onClose}
    >
    <View style={[styles.overlay, galleryOpen && { display: "none" }]}>
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        accessibilityLabel="Close profile"
      />

      <View style={styles.sheet}>
        <View style={styles.handle} />

        <Pressable
          style={styles.close}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close profile"
        >
          <Ionicons name="close" size={19} color="#85928E" />
        </Pressable>

        {!loaded ? (
          <ActivityIndicator color="#39BD87" style={styles.loading} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : profile ? (
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
          >
            <View style={styles.profileRow}>
              <View style={styles.avatarRing}>
                {profile.avatar_url ? (
                  <Image
                    source={{ uri: profile.avatar_url }}
                    style={styles.avatar}
                  />
                ) : (
                  <Ionicons
                    name="person"
                    size={32}
                    color="#A7B3CE"
                  />
                )}
              </View>

              <View style={styles.profileText}>
                <Text style={styles.name} numberOfLines={1}>
                  {displayName}
                </Text>
                {!!profile.username && (
                  <Text style={styles.username} numberOfLines={1}>
                    @{profile.username}
                  </Text>
                )}
              </View>
            </View>

            <View style={styles.crystalLine} />

            {(giftLoaded || (onWatchLivePress && !ownProfile)) && (
              <View style={styles.actionRow}>
                {giftLoaded && (
                  <Pressable onPress={() => setGalleryOpen(v => !v)}
                    style={styles.capsuleTouch} accessibilityRole="button"
                    accessibilityLabel="Open Gift Gallery">
                    <View style={[styles.capsule, styles.galleryCapsule]}>
                      <Image source={{ uri: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAAAoCAIAAAD2TmbPAAADVElEQVR4nO1by3KDMAx0Z/wvvffa//8u95KkfqyklWODY2CmkyJpJfCyQiXl6/v3J8At/X8kHFFFGtaEzSowSQ4IslMLgSoQORP0UfUfockRLK4dyNGYooNILmUSPTKwiVS5pImsEw0i0spUxCUX72IBhktojfgACDBNZFC4XEyUbxDJXnhV5mFE5ubcF5mU73dXA82LclJ3tTIVcSNE6WGNvx5BUMSHMEuULkWwWWcR6RLlhO6am6nzR0HROocuIsMtSr+VJ9IRFyIDvkVpF3SKkumuSgL5sJohKz/jxUaexudR2ZojjwbkF4nmIoQQ0TnQRKLKFgDaTu6uuOCEkceMY0RpIvNKkaFznCiP6q4BX4C44Bmi7CcytJeKBoz5zj3yVLbFROnmImRT9KVHHtlXAicRCSrw2lerpvLvYAl/GVFOH3lc3VV11kRKW0QntYMoT+6uoMIwUdJbCql6Fu0B7zTy1M61RQmAcheGz6Jr8PvdFexjk2BdceRRgdaqEvcelNS+ndbu4knWTqI8qLsazimiVA+gDox2qz1t5AmdK9wvykFE0vX7REkdzfMjNmYAPk6Uu488niJ2rNBDCz/xLHqkKK8+8qjH4GoRVoWnLfbR25yFDLxFCdx9otSIlGxRT3mL8hE6WpRMdzVtWtBLwTmHi408KtBa4zVHHiWF00ZxEYT/6KBEeVB3NZyHiHLcyGPa+kabGpAdSmTw40Q5iEi6/rKiZLqruaVgcwGfRdcJ6GroU45U3J8w8giOiaJ0cxEeU/TG3ZWuoa7BgaK0rimrZH0e6n90XE6U00eeAtB1p6sTWMExN+0kyrndVcvcAEaLUg2u3fKzaAu808iDbOuK0nCXaxzbAK3qJFF+5MhDYxCXw4mUNvntwg8X5ZjuGsDCqNFCAipYcLsuv+bKIb4uzEsdOvIIjomidDFf7x8mSjO0adEWeJgoLz/yvH713Os8q9boin51BYG1qHvkee51d1etJn03Ra+uFJCTuquWuQFsLErXWIRWzvq6MPfdonzuvS9KpruaR8QsM3oBfJWRh8ag1Vpz5Gn2e0QpApHN+rpQto3prtkPFy0koIIFt+vymyRKbeWopZeSNa+usAn7ROlivt7fSZTdNzbk1Lj4AyA1RSbTOKE+AAAAAElFTkSuQmCC" }} style={styles.capsuleGradient} resizeMode="stretch" />
                      <Ionicons name="gift-outline" size={16} color="#D5C38B" />
                      <Text style={styles.capsuleLabel}>Gallery</Text>
                      <Ionicons name="chevron-forward" size={13} color="#9DB9A8" />
                    </View>
                  </Pressable>
                )}
                {onWatchLivePress && !ownProfile && (
                  <Pressable onPress={onWatchLivePress} style={styles.capsuleTouch}
                    accessibilityRole="button" accessibilityLabel="Watch LIVE">
                    <View style={[styles.capsule, styles.watchCapsule]}>
                      <Image source={{ uri: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAKAAAAAoCAIAAAD2TmbPAAAEU0lEQVR4nO2aXZbbIAyFRcoeup3upPtfREIfHGz9CzB2Mzk8OJlRgCuQPtnKTPr99w8AQALY394/Q0IXtutGAEh8BkCiAxSVOoQa8UKq8a1GpFV/sD0xlzw/hVPurpkxCWmuohnx5uJzwzL2rjM8UjW2ek9GN3uPfmv1XjosY2ZJJ0vFlk7E7uXW8a6fWyDNj68hrZNUCUMGkBLk9Ej2aARXs/ds3h1QKlH3pJVA4sHGwelQuglHGTCKhJAOoZTGJKT3394E61CGuGB3Qu/x6B7vSbKMQRkVCWyPq6smbUJpJ9wIlHiOvWts3AgehTLCJfHBZpHAdrO62tK3QhkWCSHtQWkknA5llHDywDM8HswhJZCu98KhUShDXPAnDcmObBGUmnEcyvDcqHQvlDyQWEUY8T048F6DsvXg5kAZHxyKZZBwNI1DKIXxFJStd4HExjamNU6DDA/z9rn6kJY+RBqdRx7H2A4lX9stEhkeKa6uXVDaBzcA5ef3IdLoS5uBdKUV5qJ6sJlz4gRrUK4+5DyU4bnhZTrrU+KDD5WjRIvg9EBpeq84+mV9yDQow4TDJ6f6U+pbKQDbCyHYO7hboWxLdmz0oDQOblYf4qmogbRUQiixRNmuUqNZ4wk4zAD0IUtCGXtfbX3eC4VOKMOoU+mZULrSnVAG1RVgDyRAKe+QHZZ9DAltHfe27AQ3HtzqQ9An/Y881D4IZf3RC/NmKZXga6AMccEyQboYgbRUNOMAlG4xM6X7oVRigy0MSpXgAloeAOT0K3V5L7bcCuW39iHMeCWUKNDadJQOx/T6VaXhKMVr9SExlG2B5BYJZW8g2fTdUv+a5EBpH9zqQwDCWHZByQZDFMtYq34XfWynH8qwutpkUGngsWxIF5CBtFRCKGdWVxDROgPlaAEARDDZeIgLPbiZULrSnVDe0Ycc4+6CskuLEdwM5epDYC6UVxUARPDqQ/h0MhixSvqQfaliLI7HF2NxPLhEnnRpIYJXH8IrHp8+tbreUgDQPXj1Icpg43CJ5Vj3Lii7tLYArz5kCpQfVwBKgZz2LzrGHnm6oJxZXQHEEcw7XHM61zI+Ze90KWK5+q6MH7L2l9WH9GldU125qyNa5IuO1Yec0UJLzYbyVAHgBK8+5Eatel1ZAMS/za4+pKsAoPEnoLywAFSCEZSrD/khWvVytAByeZXO5PWhNDL9S/sQNM9MdxIEQ278FqZoEUuG58vYsCIz73A9L4mWvWH8Tpcilh8F5XytXJ7lGPL/odS1PrkPMZaaCyXT4hZHK5fXy9/waCCVLRV7eqyFlvqoPuR+KDu0oGRA9+AfWoVsrXpdokWmkyVGoLyqAOTyNAn+iD4EJeNn9iEyNoB3E2mdC2SsleFZaGqd3/ClUN6pVS9HC78EUJIb9xkoG7SOvFHuwZdByQaj47W1yMN0x4bngsK09OmTtA7LBC0oWx9srvL9jyGztJRP50I5WAD+AZuPzyPF7NbnAAAAAElFTkSuQmCC" }} style={styles.capsuleGradient} resizeMode="stretch" />
                      <Ionicons name="play" size={14} color="#E1FFEB" />
                      <Text style={styles.capsuleLabel}>Watch LIVE</Text>
                    </View>
                  </Pressable>
                )}
              </View>
            )}
            {level !== null && (
              <View style={styles.compactLevel}>
                <Ionicons name="diamond-outline" size={16} color="#D5C38B" />
                <Text style={styles.cardTitle}>Gifter Level</Text>
                <View style={styles.levelChip}><Text style={styles.levelText}>Lv.{level}</Text></View>
              </View>
            )}

          </ScrollView>
        ) : null}

        {loaded && !error && profile &&
         !ownProfile && viewerId && (
          <View style={styles.followArea}>
            <Pressable
              disabled={busy || followStatus !== 'not_following'}
              onPress={() => void follow()}
              style={styles.followTouch}
              accessibilityRole="button"
              accessibilityLabel="Follow profile"
            >
              <View style={[
                styles.followButton,
                followStatus !== 'not_following' &&
                  styles.followStatus
              ]}>
                {followStatus === 'not_following' && !busy && (
                  <Ionicons
                    name="add"
                    size={14}
                    color="#092216"
                  />
                )}

                <Text numberOfLines={1} style={[
                  styles.followLabel,
                  followStatus === 'not_following' &&
                    styles.followActiveLabel
                ]}>
                  {busy ? 'Please wait...' :
                   followStatus === null ? 'Unavailable' :
                   followStatus === 'requested' ? 'Requested' :
                   followStatus === 'following'
                     ? (followsMe ? 'Friends' : 'Following')
                     : (followsMe ? 'Follow back' : 'Follow')}
                </Text>
              </View>
            </Pressable>
          </View>
        )}
       </View>
     </View>

       {galleryOpen && (
         <View style={[styles.premiumGalleryOverlay, { flex: 1 } ]}>
           <View style={styles.premiumGalleryPanel}>
             <View style={styles.premiumGalleryHeader}>
               <View>
                 <Text style={styles.premiumGalleryEyebrow}>
                   WEEKLY COLLECTION
                 </Text>
                 <Text style={styles.premiumGalleryTitle}>
                   Gift Gallery
                 </Text>
                 <Text style={styles.premiumGallerySubtitle}>
                   Collect 12 exclusive gifts every week
                 </Text>
               </View>
               <Pressable
                 onPress={() => setGalleryOpen(false)}
                 style={styles.premiumGalleryClose}
               >
                 <Ionicons name="close" size={22} color="#F5DFA8" />
               </Pressable>
             </View>

             {galleryLoading && (
               <ActivityIndicator color="#F5DFA8" />
             )}
             {galleryError && (
               <Text style={styles.premiumGalleryLocked}>
                 {galleryError}
               </Text>
             )}
             {!galleryLoading && !galleryError && (
             <View style={styles.premiumGalleryGrid}>
  {[
    ['rose', 'Rose'],
    ['basic-sweet-donut', 'Sweet Donut'],
    ['basic-corgi', 'Corgi'],
    ['basic-butterfly', 'Butterfly'],
    ['basic-teddy-heart', 'Teddy Heart'],
    ['basic-standard-swan-love', 'Swan Love'],
    ['basic-standard-crystal-butterfly', 'Crystal Butterfly'],
    ['dubai-desert-safari', 'Dubai Desert Safari'],
    ['exclusive-dolphin', 'Dolphin'],
    ['burj-khalifa', 'White Tiger'],
    ['unicorn', 'Unicorn'],
    ['legend-lion', 'Lion'],
  ].map(([giftId, name]) => {
    const progress = galleryProgress[giftId];
    const asset = GIFT_PRESENTATION_CATALOG.find(
      gift => gift.id === giftId
    );

    return (
      <Pressable
        key={giftId}
        style={styles.premiumGallerySlot}
        disabled={!onGalleryGiftPress}
        onPress={() => onGalleryGiftPress?.(giftId)}
      >
        <View style={styles.premiumGalleryArtwork}>
          {GALLERY_THUMBNAILS[giftId] ? (
            <ExpoImage
              source={GALLERY_THUMBNAILS[giftId]}
              style={{ width: 64, height: 64, opacity: progress?.unlocked ? 1 : 0.55 }}
              contentFit="contain"
              autoplay={false}
            />
          ) : asset?.icon ? (
            <Text style={{ fontSize: 35, opacity: progress?.unlocked ? 1 : 0.55 }}>
              {asset.icon}
            </Text>
          ) : null}

          {!progress?.unlocked && (<View style={styles.premiumGalleryLockBadge}>
            <Ionicons
              name="lock-closed"
              size={11}
              color="#F6DFB3"
            />
          </View>)}
        </View>

        <Text
          style={styles.premiumGalleryGiftName}
          numberOfLines={2}
        >
          {name}
        </Text>

        {progress && (
          <Text style={styles.premiumGalleryLocked}>
            {progress.unlocked
              ? null
              : `${progress.progress}/${progress.target_quantity}`}
          </Text>
        )}
        {progress?.unlocked &&
          progress.top_gifter_id &&
          galleryGifters[progress.top_gifter_id] &&
          (galleryGifters[progress.top_gifter_id].display_name) && (
          <View style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: -14,
            width: '100%',
            gap: 4,
          }}>
            {galleryGifters[progress.top_gifter_id].avatar_url ? (
              <Image
                source={{
                  uri: galleryGifters[progress.top_gifter_id].avatar_url!,
                }}
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                }}
              />
            ) : null}
            <View style={{ flexShrink: 1 }}>
              <Text style={{
                color: '#F5DFA8',
                fontSize: 7,
                fontWeight: '700',
              }}>
                TOP GIFTER
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  color: '#FFFFFF',
                  fontSize: 9,
                  fontWeight: '600',
                }}
              >
                {galleryGifters[progress.top_gifter_id].display_name}
              </Text>
            </View>
          </View>
        )}

      </Pressable>
    );
  })}
</View>
             )}
             <Text style={styles.premiumGalleryFooter}>
               Resets every Monday at 00:00 UTC
             </Text>
           </View>
         </View>
       )}
     </Modal>
  );
}

const styles = StyleSheet.create({
  followTouch: {
    width: 110,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  followActiveLabel: {
    color: '#092216',
  },
  actionRow: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, flexWrap: 'wrap', width: '100%' },
  capsuleTouch: { width: 120, maxWidth: '100%', flexShrink: 1, minHeight: 44, justifyContent: 'center' },
  capsule: { width: '100%', height: 34, paddingHorizontal: 6, borderRadius: 17, borderWidth: 1, overflow: 'hidden', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5 },
  galleryCapsule: { backgroundColor: '#263B32', borderColor: '#76B998' },
  watchCapsule: { backgroundColor: '#175F40', borderColor: '#83CBA1' },
  capsuleGradient: { position: 'absolute', top: 0, left: 0, width: 120, height: 34 },
  capsuleLabel: { color: '#F0FFF5', fontSize: 12, fontWeight: '600' },
  compactLevel: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10, paddingVertical: 6 },
  galleryProgressTrack: {
    height: 6,
    borderRadius: 6,
    backgroundColor: '#31233E',
    borderWidth: 1,
    borderColor: '#80619A',
    marginTop: 10,
    overflow: 'hidden',
  },
  galleryProgressShine: {
    width: '100%',
    height: 1,
    backgroundColor: '#B88AD7',
    opacity: 0.35,
  },
  galleryProgressCaption: {
    color: '#A88CB9',
    fontSize: 10,
    marginTop: 5,
  },
  premiumGalleryOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: '#090611',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingTop: 48,
    paddingBottom: 32,
    zIndex: 100,
    elevation: 100,
  },
  premiumGalleryPanel: {
    backgroundColor: '#151024',
    borderRadius: 23,
    borderWidth: 1.5,
    borderColor: '#8061A7',
    paddingHorizontal: 13,
    paddingTop: 19,
    paddingBottom: 17,
    shadowColor: '#B18AFF',
    shadowOpacity: 0.55,
    shadowRadius: 25,
    elevation: 22,
  },
  premiumGalleryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 17,
    paddingHorizontal: 5,
  },
  premiumGalleryEyebrow: {
    color: '#D8B77B',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2.5,
  },
  premiumGalleryTitle: {
    color: '#FFF1CD',
    fontSize: 26,
    fontWeight: '900',
    marginTop: 4,
  },
  premiumGallerySubtitle: {
    color: '#A99DBD',
    fontSize: 11,
    marginTop: 5,
  },
  premiumGalleryClose: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#2A203B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  premiumGalleryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 9,
  },
  premiumGallerySlot: {
    width: '31.7%',
    height: 112,
    backgroundColor: '#21182F',
    borderRadius: 13,
    borderWidth: 1,
    borderColor: '#66517E',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingTop: 6,
    shadowColor: '#AC7CFF',
    shadowOpacity: 0.2,
    shadowRadius: 9,
  },
  premiumGalleryArtwork: {
    width: 57,
    height: 45,
    borderRadius: 12,
    backgroundColor: '#30233F',
    borderWidth: 1,
    borderColor: '#514164',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 5,
  },
  premiumGalleryGiftName: {
    color: '#E7D9F2',
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'center',
    minHeight: 25,
  },
  premiumGalleryLocked: {
    color: '#9E88B0',
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 1,
  },
  premiumGalleryLockBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#4D345D',
    borderWidth: 1,
    borderColor: '#D6B475',
    alignItems: 'center',
    justifyContent: 'center',
  },
  premiumGalleryFooter: {
    color: '#B6A1CA',
    textAlign: 'center',
    fontSize: 10,
    marginTop: 16,
  },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.42)', },
  sheet: { width: '100%', maxHeight: '70%', backgroundColor: '#101419', borderTopLeftRadius: 24, borderTopRightRadius: 24, borderTopWidth: 1, borderColor: '#38554A', paddingTop: 10, paddingHorizontal: 16, paddingBottom: 12, overflow: 'hidden' },
  handle: { alignSelf: 'center', width: 30, height: 3, borderRadius: 2, backgroundColor: '#48534F', marginBottom: 12, },
  close: { position: 'absolute', top: 12, right: 10, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', zIndex: 2, },
  loading: {
    marginVertical: 65,
  },
  error: {
    color: '#B62752',
    textAlign: 'center',
    marginVertical: 42,
    fontSize: 14,
  },
  content: { paddingBottom: 4, },
  profileRow: { flexDirection: 'row', alignItems: 'center', paddingRight: 44, marginBottom: 12, },
  avatarRing: { width: 58, height: 58, borderRadius: 29, borderWidth: 2, borderColor: '#39BD87', backgroundColor: '#1C2926', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', },
  avatar: {
    width: '100%',
    height: '100%',
  },
  profileText: { flex: 1, paddingLeft: 12, },
  name: { color: '#F0F5F2', fontSize: 18, fontWeight: '700', },
  username: { color: '#98A8A0', fontSize: 12, marginTop: 3, },
  crystalLine: { height: StyleSheet.hairlineWidth, backgroundColor: '#34443D', marginBottom: 6, },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    minHeight: 77,
    borderRadius: 23,
    backgroundColor: '#21152F',
    borderWidth: 1.5,
    borderColor: '#61447D',
    marginBottom: 13,
    shadowColor: '#8D55BC',
    shadowOpacity: 0.15,
    shadowRadius: 9,
    elevation: 2,
  },
  iconCrystal: {
    width: 46,
    height: 46,
    borderRadius: 16,
    backgroundColor: '#E8C8F4',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  premiumGiftIcon: {
    backgroundColor: '#3C174E',
    borderColor: '#E8BA65',
    borderWidth: 1.5,
    shadowColor: '#D9A451',
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 5,
  },
  premiumDiamondIcon: {
    backgroundColor: '#241448',
    borderColor: '#B994F4',
    borderWidth: 1.5,
    shadowColor: '#A477FF',
    shadowOpacity: 0.5,
    shadowRadius: 10,
    elevation: 5,
  },
  premiumIconSparkle: {
    position: 'absolute',
    top: 5,
    right: 6,
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#FFF3C8',
  },
  cardTitle: { color: '#E4EDE8', fontSize: 12, fontWeight: '600', },
  cardSub: {
    color: '#BBA7D0',
    fontSize: 12,
    marginTop: 5,
  },
  levelChip: { marginLeft: 'auto', paddingHorizontal: 9, paddingVertical: 3, borderRadius: 10, backgroundColor: '#26352E', borderWidth: 1, borderColor: '#776A47', },
  levelText: { color: '#E5CD91', fontWeight: '700', fontSize: 11, },
  galleryToggle: {
    padding: 10,
  },
  gallery: {
    marginTop: -3,
    marginBottom: 15,
    padding: 13,
    borderRadius: 17,
    backgroundColor: '#F2E9F8',
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  empty: {
    color: '#918297',
    textAlign: 'center',
    padding: 12,
  },
  giftRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: '#D9C8E1',
  },
  giftName: {
    color: '#34283D',
    flex: 1,
    fontSize: 13,
  },
  giftQty: {
    color: '#A13DAD',
    marginLeft: 12,
    fontSize: 13,
    fontWeight: '700',
  },
  followArea: { alignItems: 'center', marginTop: 4, flexShrink: 0 },
  followButton: { width: 110, height: 32, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, borderRadius: 16, backgroundColor: '#19D768' },
  followStatus: { backgroundColor: '#202A26', borderWidth: 1, borderColor: '#3A5145' },
  followLabel: { color: '#E4EDE8', fontSize: 12, fontWeight: '700' },
});
