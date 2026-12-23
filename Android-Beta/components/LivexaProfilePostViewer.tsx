import LivexaRepostSheet, { LivexaOwnRepostLabel, type LivexaRepostResult } from './LivexaRepostSheet';
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import {
  ActivityIndicator,
  Alert,
  Animated,
  AppState,
  Image,
  KeyboardAvoidingView,

  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Ionicons } from '@expo/vector-icons';
import { VideoView, useVideoPlayer } from 'expo-video';
import { supabase } from '../supabaseClient';

export type LivexaProfilePostViewerProps = {
  postId: string;
  uri: string;
  player: ReturnType<typeof useVideoPlayer>;
  thumbnailUri?: string | null;
  ownerId: string;
  ownerAvatar?: string | null;
  ownerName?: string;
  ownerUsername?: string;
  initialCaption?: string;
  visibility?: string;
  managing?: boolean;


  onRepostResult?: (result: LivexaRepostResult) => void;
  onManage?: () => void;
  onOpenProfile?: (id: string) => void;
  onClose: () => void;
  onFirstFrame: () => void;
};

type Comment = {
  id: string;
  user_id: string;
  comment_text: string;
  created_at: string;
  name: string;
  avatar: string | null;
};

type Counts = {
  likes_count: number | null;
  comments_count: number | null;
  views_count: number | null;
};

type IconName =
  React.ComponentProps<typeof Ionicons>['name'];

const GREEN = '#19F45B';

function Avatar({
  uri,
  size = 42,
}: {
  uri?: string | null;
  size?: number;
}) {
  return (
    <View style={[
      s.avatar,
      {
        width: size,
        height: size,
        borderRadius: size / 2,
      },
    ]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={{ width: '100%', height: '100%' }}
        />
      ) : (
        <Ionicons
          name="person-outline"
          size={size * 0.48}
          color="#FFFFFF"
        />
      )}
    </View>
  );
}

function RailButton({
  icon,
  count,
  color = '#FFFFFF',
  label,
  disabled,
  onPress,
}: {
  icon: IconName;
  count?: number | null;
  color?: string;
  label: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={s.railButton}
    >
      <View style={s.railCircle}>
        <Ionicons name={icon} size={28} color={color} />
      </View>

      {count !== undefined && (
        <Text style={s.count} numberOfLines={1}>
          {count ?? ''}
        </Text>
      )}
    </Pressable>
  );
}

export default function LivexaProfilePostViewer({
  postId,
  player,
  thumbnailUri,
  ownerId,
  ownerAvatar,
  ownerName,
  ownerUsername,
  initialCaption,
  visibility,
  managing,


  onRepostResult,
  onManage,
  onOpenProfile,
  onClose,
  onFirstFrame,
}: LivexaProfilePostViewerProps) {
  const [uid, setUid] = useState<string | null>(null);
  const [caption, setCaption] = useState(initialCaption ?? '');
  const [counts, setCounts] = useState<Counts | null>(null);
  const [liked, setLiked] = useState<boolean | null>(null);
  const [favorite, setFavorite] = useState<boolean | null>(null);
  const [favoriteCount, setFavoriteCount] = useState<number | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [offset, setOffset] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [repostOpen,setRepostOpen]=useState(false);
  const [ownRepost,setOwnRepost]=useState<LivexaRepostResult|null>(null);
  useEffect(()=>{setOwnRepost(null);},[postId]);
  const ownReposted=ownRepost?.postId===postId && ownRepost.reposted;
  useEffect(()=>{setRepostOpen(false);},[postId]);


  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);

  const current = useRef(true);
  const mutation = useRef(false);
  const generation = useRef(0);
  const sessionId = useRef<string | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  const opacity = useRef(new Animated.Value(1)).current;

  const [firstFrameRendered, setFirstFrameRendered] = useState(false);
  const [showBuffering, setShowBuffering] = useState(false);

  useEffect(() => {
    setShowBuffering(false);

    if (firstFrameRendered) return;

    const timer = setTimeout(() => {
      setShowBuffering(true);
    }, 800);

    return () => clearTimeout(timer);
  }, [firstFrameRendered]);
  const [paused, setPaused] = useState(false);
  const manualPause = useRef(false);

  useEffect(() => {
    try {
      if (
        AppState.currentState === 'active' &&
        !manualPause.current
      ) {
        player.play();
      }
    } catch {}

    return () => {
      try { player.pause(); } catch {}
    };
  }, [player]);

  useEffect(() => {
    const subscription = AppState.addEventListener(
      'change',
      state => {
        try {
          if (state === 'active') {
            if (!manualPause.current) player.play();
          } else {
            player.pause();
          }
        } catch {}
      }
    );

    return () => subscription.remove();
  }, [player]);

  const togglePlayback = () => {
    if (!firstFrameRendered) return;

    if (player.playing) {
      manualPause.current = true;
      player.pause();
      setPaused(true);
    } else {
      manualPause.current = false;
      player.play();
      setPaused(false);
    }
  };

  const load = useCallback(async () => {
    const request = ++generation.current;

    try {
      const auth = await supabase.auth.getSession();
      const user = auth.data.session?.user.id;

      if (!current.current ||
          request !== generation.current) return;

      if (!user || (
        sessionId.current &&
        sessionId.current !== user
      )) {
        closeRef.current();
        return;
      }

      sessionId.current = user;
      setUid(user);

      const [post, like, saved, commentRows] =
        await Promise.all([
          supabase.from('posts')
            .select('id,user_id,caption,likes_count,comments_count,views_count')
            .eq('id', postId)
            .maybeSingle(),

          supabase.from('post_likes')
            .select('id')
            .eq('post_id', postId)
            .eq('user_id', user)
            .limit(1),

          supabase.rpc('livexa_get_video_favorite_state', {
            p_expected_user_id: user,
            p_post_id: postId,
          }),

          supabase.from('post_comments')
            .select('id,user_id,comment_text,created_at')
            .eq('post_id', postId)
            .order('created_at', { ascending: false })
            .limit(50),
        ]);

      if (!current.current ||
          request !== generation.current) return;

      if (post.error) throw post.error;

      if (!post.data || post.data.user_id !== ownerId) {
        setComments([]);
        closeRef.current();
        return;
      }

      setCaption(post.data.caption ?? '');

      setCounts({
        likes_count: post.data.likes_count,
        comments_count: post.data.comments_count,
        views_count: post.data.views_count,
      });

      if (!like.error) {
        setLiked((like.data ?? []).length > 0);
      }

      if (!saved.error && saved.data) {
        setFavorite(saved.data.favorite === true);
        setFavoriteCount(Number(saved.data.favorite_count));
      }

      if (!commentRows.error) {
        const rows = commentRows.data ?? [];
        const ids = [...new Set(rows.map(row => row.user_id))];

        const profiles = ids.length
          ? await supabase.from('profiles')
              .select('id,username,display_name,avatar_url')
              .in('id', ids)
          : { data: [], error: null };

        if (!current.current ||
            request !== generation.current) return;

        const names = new Map(
          (profiles.data ?? []).map(p => [p.id, p])
        );

        setComments(rows.map(row => {
          const profile = names.get(row.user_id);

          return {
            ...row,
            name: profile?.display_name ||
              profile?.username || 'LIVEXA user',
            avatar: profile?.avatar_url ?? null,
          };
        }));
      }

      setLoadFailed(Boolean(
        like.error || saved.error || commentRows.error
      ));
    } catch {
      if (current.current &&
          request === generation.current) {
        setLoadFailed(true);
      }
    }
  }, [postId, ownerId]);

  useEffect(() => {
    current.current = true;
    void load();

    const listener = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (!session ||
            (sessionId.current &&
             session.user.id !== sessionId.current)) {
          generation.current++;
          closeRef.current();
        }
      }
    );

    const timer = setInterval(() => {
      if (AppState.currentState === 'active' &&
          !mutation.current) {
        void load();
      }
    }, 30000);

    return () => {
      current.current = false;
      generation.current++;
      clearInterval(timer);
      listener.data.subscription.unsubscribe();
    };
  }, [load]);

  useEffect(() => {
    if (comments.length <= 2 || sheet) return;

    const timer = setInterval(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (!finished || !current.current) return;

        setOffset(previous =>
          (previous + 2) % comments.length
        );

        Animated.timing(opacity, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }).start();
      });
    }, 4500);

    return () => {
      clearInterval(timer);
      opacity.stopAnimation();
      opacity.setValue(1);
    };
  }, [comments.length, opacity, sheet]);

  const perform = async (action: () => Promise<void>) => {
    if (!uid || mutation.current) return;

    mutation.current = true;
    setBusy(true);

    try {
      const result = await supabase.auth.getUser();

      if (result.error || result.data.user?.id !== uid) {
        closeRef.current();
        return;
      }

      await action();
      await load();
    } catch {
      if (current.current) {
        Alert.alert('Unable to complete action', 'Please try again.');
      }
    } finally {
      mutation.current = false;

      if (current.current) setBusy(false);
    }
  };

  const toggleLike = () => {
    if (liked === null || !uid) return;

    void perform(async () => {
      const result = liked
        ? await supabase.from('post_likes')
            .delete()
            .eq('post_id', postId)
            .eq('user_id', uid)
        : await supabase.from('post_likes')
            .insert({ post_id: postId, user_id: uid });

      if (result.error) throw result.error;
    });
  };

  const toggleFavorite = () => {
    if (favorite === null || !uid) return;

    void perform(async () => {
      const result = await supabase.rpc(
        'livexa_set_video_favorite',
        {
          p_expected_user_id: uid,
          p_post_id: postId,
          p_enabled: !favorite,
        }
      );

      if (result.error) throw result.error;

      if (current.current && result.data) {
        setFavorite(result.data.favorite === true);
        setFavoriteCount(Number(result.data.favorite_count));
      }
    });
  };

  const sendComment = () => {
    const value = draft.trim();
    if (!uid || !value) return;

    void perform(async () => {
      const result = await supabase.from('post_comments')
        .insert({
          post_id: postId,
          user_id: uid,
          comment_text: value,
        });

      if (result.error) throw result.error;

      if (current.current) setDraft('');
    });
  };

  const floating = comments.length > 2
    ? [
        comments[offset % comments.length],
        comments[(offset + 1) % comments.length],
      ]
    : comments;

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" />

      <View
        pointerEvents="none"
        collapsable={false}
        style={StyleSheet.absoluteFill}
      >
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        surfaceType={
          Platform.OS === 'android'
            ? 'textureView'
            : undefined
        }
        onFirstFrameRender={() => {
          setFirstFrameRendered(true);
          onFirstFrame();
        }}
      />

      {!firstFrameRendered && !!thumbnailUri && (
        <Image
          source={{ uri: thumbnailUri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
        />
      )}

      {!firstFrameRendered && showBuffering && (
        <View style={s.playbackCenter}>
          <ActivityIndicator color="#19F45B" size="large" />
        </View>
      )}
      </View>



      <Pressable
        accessibilityRole="button"
        accessibilityLabel={paused ? 'Play video' : 'Pause video'}
        onPress={togglePlayback}
        style={StyleSheet.absoluteFill}
      >
        {paused && (
          <View
            pointerEvents="none"
            style={s.playbackCenter}
          >
            <View style={s.playbackButton}>
              <Ionicons
                name="play"
                color="#FFFFFF"
                size={34}
              />
            </View>
          </View>
        )}
      </Pressable>

      <SafeAreaView
        style={s.overlay}
        pointerEvents="box-none"
      >
        <View style={s.header}>
          <Pressable
            accessibilityLabel="Go back"
            onPress={onClose}
            style={s.back}
          >
            <Ionicons
              name="arrow-back"
              size={24}
              color="#FFFFFF"
            />
          </Pressable>

          {visibility === 'only_me' && (
            <View style={s.privateBadge}>
              <Ionicons
                name="lock-closed-outline"
                size={13}
                color={GREEN}
              />
              <Text style={s.privateText}>Only me</Text>
            </View>
          )}
        </View>

        <View style={s.lower} pointerEvents="box-none">
          <View style={s.main} pointerEvents="box-none">

            <Animated.View
              pointerEvents="none"
              style={[
                s.floating,
                {
                  opacity,
                  transform: [{
                    translateY: opacity.interpolate({
                      inputRange: [0, 1],
                      outputRange: [12, 0],
                    }),
                  }],
                },
              ]}
            >
              {!sheet && floating.map(comment => (
                <View key={comment.id} style={s.bubble}>
                  <Avatar uri={comment.avatar} size={30} />

                  <View style={s.bubbleText}>
                    <Text style={s.commentName} numberOfLines={1}>
                      {comment.name}
                    </Text>

                    <Text style={s.commentText} numberOfLines={2}>
                      {comment.comment_text}
                    </Text>
                  </View>
                </View>
              ))}
            </Animated.View>

            <View style={s.info}>
              {ownReposted && <LivexaOwnRepostLabel avatar={ownRepost?.avatar ?? null}/>}
              <Text style={s.owner}>
                {ownerUsername
                  ? '@' + ownerUsername
                  : ownerName || 'LIVEXA user'}
              </Text>

              {!!caption && (
                <Text style={s.caption} numberOfLines={5}>
                  {caption}
                </Text>
              )}

              {counts?.views_count != null && (
                <View style={s.views}>
                  <Ionicons
                    name="play-outline"
                    size={17}
                    color="#E3E8EB"
                  />
                  <Text style={s.viewsText}>
                    {counts.views_count} views
                  </Text>
                </View>
              )}

              {loadFailed && (
                <Pressable onPress={() => void load()}>
                  <Text style={s.retry}>
                    Refresh video details
                  </Text>
                </Pressable>
              )}
            </View>
          </View>

        </View>

        <View style={s.rail}>
            <Pressable
              accessibilityLabel="Open video owner profile"
              onPress={() =>
                onOpenProfile
                  ? onOpenProfile(ownerId)
                  : onClose()
              }
              style={s.ownerAvatar}
            >
              <Avatar uri={ownerAvatar} size={44} />
            </Pressable>

            <RailButton
              icon={liked ? 'heart' : 'heart-outline'}
              color={liked ? '#FF4D73' : '#FFFFFF'}
              count={counts?.likes_count ?? null}
              label="Like video"
              disabled={busy || liked === null}
              onPress={toggleLike}
            />

            <RailButton
              icon="chatbubble-ellipses-outline"
              count={counts?.comments_count ?? null}
              label="Open comments"
              onPress={() => {
                setSheet(true);
                void load();
              }}
            />

            <RailButton
              icon={favorite ? 'bookmark' : 'bookmark-outline'}
              color={favorite ? GREEN : '#FFFFFF'}
              count={favoriteCount}
              label="Favorite video"
              disabled={busy || favorite === null}
              onPress={toggleFavorite}
            />

            {uid && uid!==ownerId && visibility!=='only_me' && <RailButton icon="arrow-redo-outline" label="Share or repost video" onPress={()=>setRepostOpen(true)}/>}
            {onManage && (
              managing ? (
                <ActivityIndicator color={GREEN} />
              ) : (
                <RailButton
                  icon="ellipsis-horizontal"
                  label="Manage your video"
                  onPress={onManage}
                />
              )
            )}
          </View>
      </SafeAreaView>

      {repostOpen && <LivexaRepostSheet key={postId} postId={postId} ownerId={ownerId} onRepostChanged={result=>{setOwnRepost(result);onRepostResult?.(result);}} onClose={()=>setRepostOpen(false)}/>}
      {sheet && (
        <KeyboardAvoidingView
          style={s.sheetOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <Pressable
            style={s.scrim}
            onPress={() => setSheet(false)}
          />

          <View style={s.sheet}>
            <View style={s.handle} />

            <View style={s.sheetHeader}>
              <Text style={s.sheetTitle}>
                Comments
                {counts?.comments_count != null
                  ? ' (' + counts.comments_count + ')'
                  : ''}
              </Text>

              <Pressable
                accessibilityLabel="Close comments"
                onPress={() => setSheet(false)}
              >
                <Ionicons
                  name="close"
                  size={26}
                  color="#FFFFFF"
                />
              </Pressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={{ flex: 1 }}
            >
              {comments.length === 0 && (
                <Text style={s.empty}>
                  {loadFailed
                    ? 'Unable to load comments.'
                    : 'No comments yet.'}
                </Text>
              )}

              {comments.map(comment => (
                <View key={comment.id} style={s.commentRow}>
                  <Pressable
                    onPress={() => onOpenProfile?.(comment.user_id)}
                  >
                    <Avatar uri={comment.avatar} size={40} />
                  </Pressable>

                  <View style={{ flex: 1 }}>
                    <Text style={s.commentName}>
                      {comment.name}
                    </Text>

                    <Text style={s.commentText}>
                      {comment.comment_text}
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>

            <View style={s.composer}>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                placeholder="Add a comment..."
                placeholderTextColor="#87909F"
                maxLength={500}
                editable={!busy}
                style={s.input}
              />

              <Pressable
                accessibilityLabel="Send comment"
                disabled={busy || !uid || !draft.trim()}
                onPress={sendComment}
                style={s.send}
              >
                <Ionicons
                  name="send"
                  size={20}
                  color={draft.trim() && !busy ? GREEN : '#727B85'}
                />
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  overlay: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    justifyContent: 'space-between',
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 8 : 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: 'rgba(6,12,17,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lower: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 14,
    paddingRight: 82,
    paddingBottom: Platform.OS === 'android' ? 42 : 12,
    gap: 12,
  },
  main: {
    flex: 1,
    gap: 12,
  },
  rail: {
    position: 'absolute',
    right: 12,
    top: '48%',
    transform: [{ translateY: -106 }],
    width: 54,
    alignItems: 'center',
    gap: 9,
  },
  playbackCenter: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playbackButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(0,0,0,0.58)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ownerAvatar: {
    padding: 3,
    borderRadius: 30,
    borderColor: GREEN,
    borderWidth: 1.5,
  },
  avatar: {
    overflow: 'hidden',
    backgroundColor: '#283138',
    alignItems: 'center',
    justifyContent: 'center',
  },
  railButton: {
    alignItems: 'center',
    gap: 4,
  },
  railCircle: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: 'rgba(6,12,17,0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: {
    height: 17,
    minWidth: 24,
    lineHeight: 17,
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    textShadowColor: '#000000',
    textShadowRadius: 5,
    textShadowOffset: { width: 0, height: 1 },
  },
  floating: {
    alignItems: 'flex-start',
    gap: 8,
  },
  bubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: '100%',
    backgroundColor: 'rgba(6,12,17,0.45)',
    borderRadius: 18,
    padding: 7,
    paddingRight: 10,
  },
  bubbleText: {
    flexShrink: 1,
  },
  commentName: {
    color: '#C0CBD2',
    fontSize: 12,
    fontWeight: '700',
  },
  commentText: {
    color: '#FFFFFF',
    fontSize: 15,
    marginTop: 3,
  },
  info: {
    borderRadius: 16,
    padding: 12,
    backgroundColor: 'rgba(5,10,14,0.30)',
  },
  owner: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  caption: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 7,
  },
  views: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 6,
  },
  viewsText: {
    color: '#D6DFE5',
    fontSize: 12,
    fontWeight: '600',
  },
  privateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(6,12,17,0.85)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 6,
  },
  privateText: {
    color: GREEN,
    fontWeight: '700',
    fontSize: 12,
  },
  retry: {
    color: GREEN,
    marginTop: 8,
    fontSize: 12,
  },
  sheetOverlay: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    justifyContent: 'flex-end',
  },
  scrim: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  sheet: {
    height: '60%',
    backgroundColor: '#10151D',
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    paddingHorizontal: 18,
    paddingBottom: Platform.OS === 'android' ? 40 : 12,
  },
  handle: {
    width: 35,
    height: 4,
    borderRadius: 3,
    backgroundColor: '#59636E',
    alignSelf: 'center',
    marginTop: 9,
  },
  sheetHeader: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sheetTitle: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 17,
  },
  commentRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 13,
  },
  empty: {
    color: '#929BA9',
    textAlign: 'center',
    padding: 30,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#323A45',
  },
  input: {
    flex: 1,
    minHeight: 44,
    paddingHorizontal: 15,
    color: '#FFFFFF',
    backgroundColor: '#202731',
    borderRadius: 20,
    fontSize: 14,
  },
  send: {
    width: 42,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
});