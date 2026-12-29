import { PK_RANK_HEIGHT, pkRankTop } from './LivexaPKLayout';
import { LivexaGiftBoundaryView } from './LivexaGiftBannerGeometry';
import React, { useEffect, useState } from 'react';
import { Image, View, Pressable, Dimensions } from 'react-native';
import LiveProfileBottomSheet from './LiveProfileBottomSheet';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../supabaseClient';
import type { ViewerPKState } from './LiveKitTokenClient';
import LivexaSpeedChallengeCenter from './LivexaSpeedChallengeCenter';

// VIEWER_PK_TOP3_REAL_V1


type Contributor = {
  sender_id: string;
  points: number;
  gifts: number;
};

export default function ViewerPKTop3({
  pk,
  primaryHostId,
  ended = false,
}: {
  pk: ViewerPKState;
  primaryHostId: string;
  ended?: boolean;
}) {
  const [mvpProfileUserId, setMvpProfileUserId] = useState<string | null>(null);
  const [avatars, setAvatars] = useState<Record<string, string>>({});

  const primaryIsHost = pk.hostId === primaryHostId;

  const left: Contributor[] = primaryIsHost
    ? pk.hostTop3 ?? []
    : pk.opponentTop3 ?? [];

  const right: Contributor[] = primaryIsHost
    ? pk.opponentTop3 ?? []
    : pk.hostTop3 ?? [];

  const contributorIds = Array.from(
    new Set(
      [...left, ...right]
        .map(item => item.sender_id)
        .filter(Boolean)
    )
  ).sort().join('|');

  useEffect(() => {
    let cancelled = false;

    const loadAvatars = async () => {
      const ids = contributorIds
        ? contributorIds.split('|')
        : [];

      if (!ids.length) {
        setAvatars({});
        return;
      }

      const { data, error } = await supabase
        .from('profiles')
        .select('id, avatar_url')
        .in('id', ids);

      if (cancelled) return;

      if (error) {
        console.warn('[ViewerPKTop3]', error.message);
        setAvatars({});
        return;
      }

      const result: Record<string, string> = {};

      for (const profile of data ?? []) {
        if (profile.id && profile.avatar_url) {
          result[profile.id] = profile.avatar_url;
        }
      }

      setAvatars(result);
    };

    void loadAvatars();

    return () => {
      cancelled = true;
    };
  }, [contributorIds]);

  const renderSide = (
    contributors: Contributor[],
    side: 'left' | 'right'
  ) => (
    <View pointerEvents="box-none" style={{
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: side === 'left'
        ? 'flex-start'
        : 'flex-end',
      minWidth: 50,
    }}>
      {(side === 'left' ? [2, 1, 0] : [0, 1, 2]).map((index, visualIndex) => {
        const supporter = contributors[index];
        const rank = index + 1;
        const avatar = supporter
          ? avatars[supporter.sender_id]
          : undefined;

        return (
          <Pressable
            key={`${side}-rank-${rank}`}
            disabled={!supporter?.sender_id}
            onPress={(event) => {
              event.stopPropagation();
              const id = supporter?.sender_id;
              if (id && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
                setMvpProfileUserId(id);
              }
            }}
            style={{
              width: 30,
              height: 34,
              marginLeft: visualIndex === 0 ? 0 : 3,
              zIndex: 3 - index,
              justifyContent: 'center',
            }}
          >
            <View style={{
              width: 30,
              height: 30,
              borderRadius: 15,
              borderWidth: 1.5,
              borderColor:
                rank === 1 ? '#F7C94B' :
                rank === 2 ? '#C9D8E4' : '#C88A52',
              backgroundColor: 'rgba(5,29,38,0.88)',
              overflow: 'hidden',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              {avatar ? (
                <Image
                  source={{ uri: avatar }}
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: 15,
                  }}
                />
              ) : (
                <Ionicons
                  name="person"
                  size={17}
                  color={supporter ? "#FFFFFF" : "rgba(255,255,255,0.32)"}
                />
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );



  return (
    <>
    <LivexaGiftBoundaryView boundary="rank"
      pointerEvents="box-none"
      style={{
        position: 'absolute',
        left: 12,
        right: 12,
        top: pkRankTop(Dimensions.get('window').width),
        height: PK_RANK_HEIGHT,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        zIndex: 54,
      }}
    >
      {renderSide(left, 'left')}
      {!ended && <LivexaSpeedChallengeCenter key={pk.matchId} matchId={pk.matchId} leftIsHost={primaryIsHost} />}
      {renderSide(right, 'right')}
    </LivexaGiftBoundaryView>

    <LiveProfileBottomSheet
      visible={mvpProfileUserId !== null}
      userId={mvpProfileUserId}
      onClose={() => setMvpProfileUserId(null)}
    />
    </>
  );
}
