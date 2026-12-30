import { cinematicCameraEnd } from './UniversalGiftFrame';
import { LivexaGiftBoundaryView } from './LivexaGiftBannerGeometry';
import React from 'react';
import {GuestRequestTile, type SeatRequest, type SeatAction} from './LivexaGuestSeatRequest';
import { Image, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import LiveViewerVideoStage from './LiveViewerVideoStage';
import MultiGuestVoiceIndicator from './MultiGuestVoiceIndicator';
import MultiGuestRecipientGiftIcon from './MultiGuestRecipientGiftIcon';
import { useMultiGuestFollow } from './useMultiGuestFollow';

export type ViewerAudioGuestSeat = {
  seatNumber: number;
  userId: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  points?: number;
};

type Props = {
  requests?: SeatRequest[];
  requestEnabled?: boolean;
  requestBusy?: boolean;
  requesterId?: string|null;
  onSeatAction?: (action:SeatAction,seat:number,request?:SeatRequest)=>void;
  hostId: string;
  avatarUrl?: string | null;
  guests: ViewerAudioGuestSeat[];
  localGuestUserId?: string | null;
  onToggleOwnMic?: () => void;
  onPrimaryVideoTap?: () => void;
  onLeaveOwnSeat?: () => void;
  ownMicBusy?: boolean;
  onSelectGiftGuest?: (guest: ViewerAudioGuestSeat) => void;
  onOpenGuestProfile?: (userId: string) => void;
  recipientGift?: { giftId: string; recipientId?: string; recipientType?: string } | null;
};

export default function MultiGuestViewerStage({
  requests=[], requestEnabled=false, requestBusy=false, requesterId, onSeatAction,
  hostId,
  avatarUrl,
  guests,
  localGuestUserId,
  onToggleOwnMic,
  onPrimaryVideoTap,
  onLeaveOwnSeat,
  ownMicBusy = false,
  onSelectGiftGuest,
  onOpenGuestProfile,
  recipientGift,
}: Props) {
  const { width } = useWindowDimensions();
  const guestFollow = useMultiGuestFollow(guests.map(g => g.userId));

  return (
    <View style={[styles.stage, {
      height: cinematicCameraEnd(width) + 50,
      paddingTop: width * 0.333 + 40,
    // MULTIGUEST_STAGE_MOVE_UP_V1
    transform: [{ translateY: -50 }],
    }]}>
      <LivexaGiftBoundaryView boundary="camera" style={styles.host}>
        <LiveViewerVideoStage hostId={hostId} avatarUrl={avatarUrl} />
        {onPrimaryVideoTap && <Pressable style={StyleSheet.absoluteFill} onPress={onPrimaryVideoTap} accessibilityLabel="Double tap to like LIVE" />}
        {recipientGift?.recipientType === 'host' ? (
          <MultiGuestRecipientGiftIcon giftId={recipientGift.giftId} />
        ) : null}
        <View style={styles.hostBadge}>
          <Text style={styles.hostLabel}>HOST</Text>
        </View>
      </LivexaGiftBoundaryView>

      <View style={styles.grid}>
        {Array.from({ length: 6 }, (_, index) => {
          const guest = guests.find(
            seat => seat.seatNumber === index + 1
          );

          const pending=requests.find(q=>q.seatNumber===index+1);
          const own=!!pending&&pending.userId===requesterId;
          const canRequest=requestEnabled&&!!onSeatAction&&!!requesterId&&!requests.some(q=>q.userId===requesterId)&&!guests.some(g=>g.userId===requesterId);
          // A joined request can retry after a lost response, only while the viewer has not yet changed role.
          if(pending&&(!guest||(own&&pending.state==='joined'&&requestEnabled)))return <View key={index} style={styles.slot}>
            <GuestRequestTile request={pending} host={false} own={own&&requestEnabled} busy={requestBusy}
              onAction={action=>onSeatAction?.(action,index+1,pending)}/>
          </View>;
          return (
            <View key={index} style={styles.slot}>
              {/* MULTIGUEST_OWN_SLOT_LEAVE_X_V1 */}
              {guest && localGuestUserId === guest.userId && onLeaveOwnSeat ? (
                <Pressable
                  onPress={onLeaveOwnSeat}
                  accessibilityRole="button"
                  accessibilityLabel="Leave guest seat"
                  hitSlop={8}
                  style={{
                    position: 'absolute',
                    top: 3,
                    right: 3,
                    width: 22,
                    height: 22,
                    borderRadius: 11,
                    backgroundColor: 'rgba(0,0,0,0.70)',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 10,
                  }}
                >
                  <Text style={{
                    color: '#FFFFFF',
                    fontSize: 16,
                    fontWeight: '800',
                    lineHeight: 20,
                  }}>×</Text>
                </Pressable>
              ) : null}
              {guest ? (
                <>
                  {recipientGift?.recipientType === 'guest' &&
                   recipientGift.recipientId === guest.userId ? (
                    <MultiGuestRecipientGiftIcon giftId={recipientGift.giftId} />
                  ) : null}
                  {/* MULTIGUEST_GUEST_FULL_SLOT_DP_V1 */}
                  {guest.avatarUrl ? (
                    <Image
                      source={{ uri: guest.avatarUrl }}
                      style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={[StyleSheet.absoluteFill, {
                      backgroundColor: '#123D3D',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }]}>
                      <Text style={styles.initial}>
                        {(guest.displayName || guest.username || 'G')
                          .charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}

                                     {/* MULTIGUEST_VIEWER_GUEST_GIFT_TAP_V1 */}
                   {onSelectGiftGuest && localGuestUserId !== guest.userId ? (
                     <Pressable
                       accessibilityRole="button"
                       accessibilityLabel="Select guest for gifting"
                       onPress={() => onSelectGiftGuest(guest)}
                       style={{
                         position: 'absolute',
                         top: 0,
                         bottom: 0,
                         left: 0,
                         right: 0,
                         zIndex: 1,
                       }}
                     />
                   ) : null}

                    {/* MULTIGUEST_VIEWER_FOLLOW_PLUS_V1 */}
                    {guestFollow.ready &&
                     guestFollow.myId !== null &&
                     guest.userId !== guestFollow.myId &&
                     !guestFollow.followingIds.includes(guest.userId) ? (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Follow guest"
                        disabled={guestFollow.busyId !== null}
                        onPress={() => void guestFollow.follow(guest.userId)}
                        hitSlop={3}
                        style={{
                          position: 'absolute',
                          top: 5,
                          right: 5,
                          width: 22,
                          height: 22,
                          borderRadius: 11,
                          backgroundColor: '#FE2C55',
                          alignItems: 'center',
                          justifyContent: 'center',
                          zIndex: 12,
                        }}
                      >
                        <Text style={{
                          color: '#FFFFFF',
                          fontSize: 18,
                          fontWeight: '900',
                          lineHeight: 21,
                        }}>+</Text>
                      </Pressable>
                    ) : null}
{/* MULTIGUEST_VIEWER_POINTS_BADGE_V1 */}
                  <View style={{
                    position: 'absolute',
                    top: 5,
                    left: 5,
                    zIndex: 6,
                    backgroundColor: 'rgba(0,0,0,0.72)',
                    borderRadius: 10,
                    paddingHorizontal: 6,
                    paddingVertical: 3,
                  }}>
                    <Text style={{
                      color: '#FFFFFF',
                      fontSize: 10,
                      fontWeight: '800',
                    }}>
                      {(() => {
                        const value = Math.max(0, Number(guest.points ?? 0));
                        if (value >= 1000000) {
                          return `${Number((value / 1000000).toFixed(1))}M`;
                        }
                        if (value >= 1000) {
                          return `${Number((value / 1000).toFixed(1))}K`;
                        }
                        return String(Math.floor(value));
                      })()}
                    </Text>
                  </View>
                  <View style={{
                    position: 'absolute',
                    bottom: 27,
                      right: 5,
                      zIndex: 5,
                  }}>
                    <MultiGuestVoiceIndicator
                      userId={guest.userId}
                      onToggleMic={
                        localGuestUserId === guest.userId
                          ? onToggleOwnMic
                          : undefined
                      }
                      micBusy={ownMicBusy}
                    />
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Open guest profile"
                    disabled={!onOpenGuestProfile}
                    onPress={() => onOpenGuestProfile?.(guest.userId)}
                    style={{ position: 'absolute', bottom: 0, left: 0, right: 0, zIndex: 15 }}
                  >
                    <Text style={styles.name} numberOfLines={1}>
                      {guest.displayName?.trim() ||
                        guest.username ||
                        'Guest'}
                    </Text>
                  </Pressable>
                </>
              ) : (
                <>
                  {canRequest?<Pressable accessibilityRole="button" accessibilityLabel={`Request guest seat ${index+1}`}
                    disabled={requestBusy} onPress={()=>onSeatAction?.('request',index+1)}
                    style={{alignItems:'center',justifyContent:'center',width:'100%',height:'100%'}}>
                    <View style={styles.emptyAvatar}><Text style={styles.plus}>+</Text></View>
                    <Text style={styles.emptyLabel}>Request seat</Text>
                  </Pressable>:<><View style={styles.emptyAvatar}><Text style={styles.plus}>+</Text></View>
                    <Text style={styles.emptyLabel}>Guest seat</Text></>}
                </>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    width: '100%',
    paddingBottom: 0,
    paddingHorizontal: 0, // MULTIGUEST_FULL_WIDTH_V2
    flexDirection: 'row',
    gap: 6,
    backgroundColor: 'transparent',
  },
  host: {
    width: '55%',
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#081D22',
    borderWidth: 1,
    borderColor: 'rgba(65,191,165,0.55)',
    position: 'relative',
  },
  hostBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 12,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  hostLabel: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  grid: {
    flex: 1,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignContent: 'space-between',
    gap: 0,
  },
  slot: {
    width: '48.5%',
    height: '31.8%',
    borderRadius: 13,
    backgroundColor: 'rgba(8,37,39,0.94)',
    borderWidth: 1,
    borderColor: 'rgba(65,191,165,0.48)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    paddingHorizontal: 3,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: '#19F45B',
  },
  emptyAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#123D3D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initial: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
  },
  plus: {
    color: '#8C9CA6',
    fontSize: 26,
  },
  name: {
    position: 'absolute',
    bottom: 3,
    alignSelf: 'center',
    zIndex: 5,
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    marginTop: 5,
    textAlign: 'center',
  },
  emptyLabel: {
    color: '#8999A3',
    fontSize: 10,
    marginTop: 5,
  },
});
