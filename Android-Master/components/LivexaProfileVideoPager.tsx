import {
  useSmartProfilePlayers,
  type ProfileVideoPlayer,
} from './LivexaProfilePlayerPool';
import React, { useEffect, useRef, useState } from 'react';

import {
  ActivityIndicator,
  Dimensions,
  Platform,
  StatusBar,
  FlatList,
  Image,
  StyleSheet,
  View,
  type ViewToken,
} from 'react-native';

type PagerPost = {
  id: string;
  thumbnail_url?: string | null;
  video_url?: string | null;
};

type Props = {
  posts: PagerPost[];
  selectedId: string;
  selectedUri: string;
  onSelect: (id: string) => Promise<boolean>;
  renderActive: (player: ProfileVideoPlayer) => React.ReactElement;
};

export default function LivexaProfileVideoPager({
  posts,
  selectedId,
  selectedUri,
  onSelect,
  renderActive,
}: Props) {
  // LIVEXA_PROFILE_VIDEO_SAFE_BOTTOM_V2
  const [pageHeight, setPageHeight] = useState(0);
  const [bottomInset, setBottomInset] = useState(0);

  const updateSafeHeight = (height: number) => {
    const screen = Dimensions.get('screen');
    const window = Dimensions.get('window');

    const safeHeight = Platform.OS === 'android'
      ? Math.min(
          height,
          window.height,
          screen.height - (StatusBar.currentHeight ?? 0)
        )
      : height;

    setBottomInset(Math.max(0, height - safeHeight));
    setPageHeight(Math.max(0, safeHeight));
  };
  const [visibleId, setVisibleId] = useState(selectedId);

  const activeIndex = Math.max(
    0,
    posts.findIndex(post => post.id === selectedId)
  );

  const preparedPlayer = useSmartProfilePlayers(
    posts,
    activeIndex,
    selectedUri,
    selectedId === visibleId
  );

  const [showPageLoading, setShowPageLoading] = useState(false);

  useEffect(() => {
    setShowPageLoading(false);

    if (preparedPlayer && selectedId === visibleId) return;

    const timer = setTimeout(() => {
      setShowPageLoading(true);
    }, 800);

    return () => clearTimeout(timer);
  }, [preparedPlayer, selectedId, visibleId]);

  const list = useRef<FlatList<PagerPost>>(null);
  const initialId = useRef(selectedId).current;

  const selectedRef = useRef(selectedId);
  const postsRef = useRef(posts);
  const selectRef = useRef(onSelect);

  selectedRef.current = selectedId;
  postsRef.current = posts;
  selectRef.current = onSelect;

  const alive = useRef(true);
  const interacted = useRef(false);
  const requestedId = useRef(selectedId);
  const requestNumber = useRef(0);

  useEffect(() => {
    alive.current = true;

    return () => {
      alive.current = false;
      requestNumber.current++;
    };
  }, []);

  const requestPage = useRef((id: string) => {
    if (!interacted.current || !alive.current) return;

    setVisibleId(id);

    if (requestedId.current === id) return;

    requestedId.current = id;
    const request = ++requestNumber.current;

    void selectRef.current(id).then(success => {
      if (!alive.current ||
          request !== requestNumber.current) return;

      if (!success) {
        const previousId = selectedRef.current;

        requestedId.current = previousId;
        setVisibleId(previousId);

        const index = postsRef.current.findIndex(
          post => post.id === previousId
        );

        if (index >= 0) {
          list.current?.scrollToIndex({
            index,
            animated: false,
          });
        }
      }
    }).catch(() => {
      if (!alive.current ||
          request !== requestNumber.current) return;

      const previousId = selectedRef.current;

      requestedId.current = previousId;
      setVisibleId(previousId);

      const index = postsRef.current.findIndex(
        post => post.id === previousId
      );

      if (index >= 0) {
        list.current?.scrollToIndex({
          index,
          animated: false,
        });
      }
    });
  }).current;

  const viewabilityConfig = useRef({
    itemVisiblePercentThreshold: 75,
    waitForInteraction: true,
  }).current;

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      const current = viewableItems.find(
        item => item.isViewable && !!item.item?.id
      );

      if (current?.item?.id) {
        requestPage(current.item.id);
      }
    }
  ).current;

  const initialIndex = Math.max(
    0,
    posts.findIndex(post => post.id === initialId)
  );

  return (
    <View
      style={s.root}
      onLayout={event => {
        const height = event.nativeEvent.layout.height;

        if (height > 0) {
          updateSafeHeight(height);
        }
      }}
    >
      {pageHeight > 0 && (
        <FlatList<PagerPost>
          ref={list}
          data={posts}
          extraData={{ selectedId, visibleId, preparedPlayer }}
          keyExtractor={item => item.id}
          style={[
            StyleSheet.absoluteFill,
            { bottom: bottomInset },
          ]}
          initialScrollIndex={initialIndex}
          pagingEnabled
          decelerationRate="fast"
          disableIntervalMomentum
          showsVerticalScrollIndicator={false}
          bounces={false}
          overScrollMode="never"
          initialNumToRender={1}
          maxToRenderPerBatch={2}
          windowSize={3}
          removeClippedSubviews={false}
          getItemLayout={(_, index) => ({
            length: pageHeight,
            offset: pageHeight * index,
            index,
          })}
          onScrollBeginDrag={() => {
            interacted.current = true;
          }}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          onMomentumScrollEnd={event => {
            const index = Math.round(
              event.nativeEvent.contentOffset.y / pageHeight
            );

            const target = posts[index];

            if (target) requestPage(target.id);
          }}
          onScrollToIndexFailed={info => {
            list.current?.scrollToOffset({
              offset: pageHeight * info.index,
              animated: false,
            });
          }}
          renderItem={({ item }) => {
            const active =
              item.id === selectedId &&
              item.id === visibleId;

            return (
              <View style={{ height: pageHeight, width: '100%', backgroundColor: '#000' }}>
                {active && preparedPlayer ? (
                  renderActive(preparedPlayer)
                ) : (
                  <>
                    {!!item.thumbnail_url && (
                      <Image
                        source={{ uri: item.thumbnail_url }}
                        style={StyleSheet.absoluteFill}
                        resizeMode="cover"
                      />
                    )}

                    {item.id === visibleId && showPageLoading && (
                      <View
                        pointerEvents="none"
                        style={s.loading}
                      >
                        <ActivityIndicator
                          size="large"
                          color="#19F45B"
                        />
                      </View>
                    )}
                  </>
                )}
              </View>
            );
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#000000',
  },
  loading: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});