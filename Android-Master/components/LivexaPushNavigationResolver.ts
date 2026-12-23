import { Alert } from 'react-native';
import { supabase } from '../supabaseClient';
import { getConnectedLiveHostIds } from './LiveKitTokenClient';

import {
  type LivexaAuthorizedPushTap,
  isLivexaPushTapSessionCurrent,
} from './LivexaPushTapSecurity';

import {
  getActiveLiveHosts,
  type ActiveLiveHost,
} from './LiveDiscoveryEngine';

import type {
  InboxItem,
} from '../LiveSocial-InboxScreen.image-voice-working';

export type LivexaPushNavigationTarget =
  | { screen: 'Chat'; contact: InboxItem }
  | { screen: 'Profile'; userId: string }
  | {
      screen: 'Post';
      postId: string;
      openComments: boolean;
    }
  | {
      screen: 'Activity';
      notificationId: string;
    }
  | {
      screen: 'Live';
      host: ActiveLiveHost;
    };

export async function resolveLivexaPushNavigation(
  event: LivexaAuthorizedPushTap
): Promise<LivexaPushNavigationTarget | null> {

  try {

    if (!(await isLivexaPushTapSessionCurrent(event))) {
      return null;
    }

    // LIVEXA_PUSH_TARGET_UNAVAILABLE_V1
    const unavailable = async (): Promise<null> => {
      if (!(await isLivexaPushTapSessionCurrent(event))) {
        return null;
      }

      switch (event.type) {
        case 'direct_message':
          Alert.alert(
            'Message unavailable',
            'This message or conversation is no longer available.'
          );
          break;

        case 'follow':
          Alert.alert(
            'Profile unavailable',
            'This profile is no longer available.'
          );
          break;

        case 'post_like':
        case 'post_comment':
        case 'following_post':
          Alert.alert(
            'Video unavailable',
            'This video could not be opened.'
          );
          break;

        case 'story_reaction':
          Alert.alert(
            'Activity unavailable',
            'This story activity is no longer available.'
          );
          break;

        case 'following_live':
          Alert.alert(
            'LIVE unavailable',
            'This LIVE is no longer available.'
          );
          break;
      }

      return null;
    };

    let target: LivexaPushNavigationTarget | null = null;

    switch (event.type) {

      case 'direct_message': {

        if (!event.conversationId || !event.messageId) {
          return await unavailable();
        }

        const [message, members, profile, unread] = await Promise.all([

          supabase.from('messages')
            .select('id,conversation_id,sender_id,body,message_type,created_at')
            .eq('id', event.messageId)
            .eq('conversation_id', event.conversationId)
            .eq('sender_id', event.actorId)
            .maybeSingle(),

          supabase.from('conversation_members')
            .select('user_id')
            .eq('conversation_id', event.conversationId),

          supabase.from('profiles')
            .select('id,username,display_name,avatar_url')
            .eq('id', event.actorId)
            .maybeSingle(),

          supabase.from('messages')
            .select('id', { count: 'exact', head: true })
            .eq('conversation_id', event.conversationId)
            .neq('sender_id', event.recipientId)
            .is('read_at', null),

        ]);

        if (
          message.error ||
          members.error ||
          profile.error ||
          !message.data ||
          !profile.data
        ) return await unavailable();

        const ids = new Set(
          (members.data ?? []).map(row => row.user_id)
        );

        if (
          !ids.has(event.recipientId) ||
          !ids.has(event.actorId)
        ) return await unavailable();

        const row = message.data;

        const preview =
          row.body?.trim() ||
          (row.message_type === 'image'
            ? 'Sent a photo'
            : row.message_type === 'voice'
              ? 'Sent a voice message'
              : row.message_type === 'gift'
                ? 'Sent a gift'
                : 'Message');


        if (unread.error || unread.count === null) {
          return await unavailable();
        }

        target = {
          screen: 'Chat',
          contact: {
            id: event.conversationId,
            kind: 'chat',
            category: 'Chats',
            name:
              profile.data.display_name?.trim() ||
              profile.data.username?.trim() ||
              'User',
            preview,
            time: new Date(row.created_at)
              .toLocaleTimeString([], {
                hour: 'numeric',
                minute: '2-digit',
              }),
            unread: unread.count,
            avatarUrl: profile.data.avatar_url ?? undefined,
            userId: event.actorId,
            conversationId: event.conversationId,
          },
        };

        break;
      }

      case 'follow': {

        const { data, error } = await supabase
          .from('profiles')
          .select('id')
          .eq('id', event.actorId)
          .maybeSingle();

        if (error || !data) return await unavailable();

        target = {
          screen: 'Profile',
          userId: data.id,
        };

        break;
      }

      case 'post_like':
      case 'post_comment':
      case 'following_post': {

        const { data, error } = await supabase
          .from('posts')
          .select('id,user_id,video_url')
          .eq('id', event.entityId)
          .maybeSingle();

        if (
          error ||
          !data ||
          !data.video_url?.trim()
        ) return await unavailable();

        const expectedOwner =
          event.type === 'following_post'
            ? event.actorId
            : event.recipientId;

        if (data.user_id !== expectedOwner) {
          return await unavailable();
        }

        target = {
          screen: 'Post',
          postId: data.id,
          openComments: event.type === 'post_comment',
        };

        break;
      }

      case 'story_reaction': {

        if (!event.notificationId) return await unavailable();

        const { data, error } = await supabase
          .from('livexa_notifications')
          .select('id')
          .eq('id', event.notificationId)
          .eq('recipient_id', event.recipientId)
          .eq('actor_id', event.actorId)
          .eq('event_type', 'story_reaction')
          .eq('entity_id', event.entityId)
          .maybeSingle();

        if (error || !data) return await unavailable();

        target = {
          screen: 'Activity',
          notificationId: data.id,
        };

        break;
      }

      case 'following_live': {

        const { data, error } = await supabase
          .from('live_rooms')
          .select('id,room_name,host_id')
          .eq('id', event.entityId)
          .eq('host_id', event.actorId)
          .eq('status', 'active')
          .is('ended_at', null)
          .maybeSingle();

        if (error || !data) return await unavailable();

        // LIVEXA_PARALLEL_LIVE_NAVIGATION_V1
        const [hosts, connectedHostIds] = await Promise.all([
          getActiveLiveHosts(data.room_name),
          getConnectedLiveHostIds(),
        ]);

        const host = hosts.find(item =>
          item.roomId === event.entityId &&
          item.hostId === event.actorId &&
          item.roomName === data.room_name
        );

        if (!host) return await unavailable();

        // LIVEXA_PUSH_LIVE_PRESENCE_V1

        if (!connectedHostIds.has(event.actorId)) {
          return await unavailable();
        }

        const { data: latestRoom, error: latestRoomError } =
          await supabase
            .from('live_rooms')
            .select('id,room_name,host_id,status,ended_at')
            .eq('id', event.entityId)
            .eq('host_id', event.actorId)
            .eq('room_name', host.roomName)
            .eq('status', 'active')
            .is('ended_at', null)
            .maybeSingle();

        if (latestRoomError || !latestRoom) {
          return await unavailable();
        }

        target = {
          screen: 'Live',
          host,
        };

        break;
      }

      default:
        return null;
    }

    if (!(await isLivexaPushTapSessionCurrent(event))) {
      return null;
    }

    return target;

  } catch {
    return null;
  }
}