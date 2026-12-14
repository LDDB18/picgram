import { Image } from "expo-image";
import { useState } from "react";
import {
  FlatList,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  Text,
  View,
} from "react-native";

import { Avatar } from "@/components/avatar";
import { InlineVideo } from "@/components/home/inline-video";
import { Icon } from "@/components/icon";
import { formatCount, formatDuration, formatTimeAgo } from "@/lib/format";
import type { MediaView, PostView } from "@/lib/post-view";
import { colors } from "@/theme/colors";

const CARD_RADIUS = 15;
const MEDIA_INSET = 2.5;
const MEDIA_ASPECT = 795 / 500;

type PostCardProps = {
  post: PostView;
  onLikePress: () => void;
  onSavePress: () => void;
  onCommentsPress: () => void;
  onAuthorPress: () => void;
  onOptionsPress: () => void;
  onMediaPress?: () => void;
  /** Hide the "View all comments" preview, e.g. on the post screen that lists them. */
  hideComments?: boolean;
  /** Play the visible video inline instead of showing its thumbnail. */
  playVideos?: boolean;
};

export function PostCard({
  post,
  onLikePress,
  onSavePress,
  onCommentsPress,
  onAuthorPress,
  onOptionsPress,
  onMediaPress,
  hideComments,
  playVideos,
}: PostCardProps) {
  const saved = post.savedByMe;
  const liked = post.likedByMe;
  const likeCount = post.likeCount;

  return (
    <View
      style={{
        marginHorizontal: 12,
        backgroundColor: colors.surface,
        borderRadius: CARD_RADIUS,
        borderWidth: 1,
        borderColor: colors.border,
        paddingBottom: 7,
      }}
    >
      {/* Author */}
      <View className="flex-row items-center" style={{ paddingLeft: 9.5, paddingRight: 8, paddingTop: 7, paddingBottom: 9.5 }}>
        <Pressable onPress={onAuthorPress} accessibilityRole="button" accessibilityLabel={`Open @${post.author.username}`} className="flex-1 flex-row items-center">
        <Avatar source={post.author.avatar} name={post.author.username} size={38} />
        <View className="flex-1" style={{ marginLeft: 9 }}>
          <Text style={{ fontSize: 13.5, fontWeight: "600", color: colors.text }}>
            {post.author.username}
          </Text>
          <Text style={{ fontSize: 10, color: colors.textMuted, marginTop: 1 }}>
            {formatTimeAgo(post.createdAt)}
          </Text>
        </View>
        </Pressable>
        <Pressable onPress={onOptionsPress} hitSlop={10} accessibilityRole="button" accessibilityLabel="Post options">
          <Icon name="more-vertical" size={22} />
        </Pressable>
      </View>

      <MediaCarousel media={post.media} onPress={onMediaPress} playVideos={playVideos} />

      {/* Actions */}
      <View
        className="flex-row items-center"
        style={{ paddingLeft: 13, paddingRight: 14, marginTop: 12 }}
      >
        <Pressable
          onPress={onLikePress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={liked ? "Unlike" : "Like"}
          className="flex-row items-center"
        >
          <Icon
            name={liked ? "heart-filled" : "heart"}
            size={21}
            color={liked ? colors.like : colors.text}
          />
          <Text style={styles.count}>{formatCount(likeCount)}</Text>
        </Pressable>

        <Pressable
          onPress={onCommentsPress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Comments"
          className="flex-row items-center"
          style={{ marginLeft: 17 }}
        >
          <Icon name="message-circle" size={18} />
          <Text style={styles.count}>{formatCount(post.commentCount)}</Text>
        </Pressable>

        <Pressable
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Share"
          style={{ marginLeft: 18 }}
        >
          <Icon name="send" size={18} />
        </Pressable>

        <View className="flex-1" />

        <Pressable
          onPress={onSavePress}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={saved ? "Remove from saved" : "Save post"}
        >
          <Icon name="bookmark" size={18} color={saved ? colors.primary : colors.text} />
        </Pressable>
      </View>

      {/* Caption and comments */}
      <View style={{ paddingHorizontal: 11, marginTop: 7 }}>
        {post.caption ? (
          <Text style={styles.line}>
            <Text style={styles.username}>{post.author.username}</Text> {post.caption}
          </Text>
        ) : null}
        {!hideComments && post.commentCount > post.previewComments.length ? (
          <Text onPress={onCommentsPress} style={[styles.line, { color: colors.textMuted }]}>
            View all {post.commentCount} comments
          </Text>
        ) : null}
        {(hideComments ? [] : post.previewComments).map((comment) => (
          <Text key={comment.id} style={styles.line}>
            <Text style={styles.username}>{comment.username}</Text>
            {"  "}
            {comment.text}
          </Text>
        ))}
        <Text style={{ fontSize: 9.75, color: colors.textMuted, marginTop: 2 }}>
          {formatTimeAgo(post.createdAt)}
        </Text>
      </View>
    </View>
  );
}

function MediaCarousel({
  media,
  onPress,
  playVideos,
}: {
  media: MediaView[];
  onPress?: () => void;
  playVideos?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const height = width / MEDIA_ASPECT;

  const onScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width > 0) setIndex(Math.round(event.nativeEvent.contentOffset.x / width));
  };

  const current = media[index];

  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={{
        marginHorizontal: MEDIA_INSET,
        borderRadius: 10,
        overflow: "hidden",
        aspectRatio: MEDIA_ASPECT,
        backgroundColor: colors.border,
      }}
    >
      {width > 0 ? (
        <FlatList
          data={media}
          keyExtractor={(item) => item.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={onScrollEnd}
          renderItem={({ item, index: itemIndex }) =>
            playVideos && item.videoUrl && itemIndex === index ? (
              <InlineVideo url={item.videoUrl} width={width} height={height} />
            ) : (
            <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? "button" : undefined}>
              <Image source={item.source} style={{ width, height, backgroundColor: colors.border }} contentFit="cover" cachePolicy="memory-disk" transition={150} />
            </Pressable>
            )
          }
          extraData={index}
        />
      ) : null}

      {media.length > 1 ? (
        <View
          pointerEvents="none"
          className="absolute items-center justify-center rounded-full"
          style={{
            top: 12.5,
            right: 11,
            height: 18,
            minWidth: 27,
            paddingHorizontal: 6,
            backgroundColor: "rgba(20,20,28,0.78)",
          }}
        >
          <Text style={{ color: "#FFFFFF", fontSize: 11.5, fontWeight: "500" }}>
            {index + 1}/{media.length}
          </Text>
        </View>
      ) : null}

      {current?.kind === "video" && !(playVideos && current.videoUrl) ? (
        <View
          pointerEvents="none"
          className="absolute flex-row items-center"
          style={{ left: 9.5, bottom: 9 }}
        >
          <View
            className="items-center justify-center rounded-full"
            style={{ width: 17, height: 17, backgroundColor: "rgba(10,12,20,0.85)" }}
          >
            <Icon name="play" size={11} color="#FFFFFF" />
          </View>
          <View
            className="items-center justify-center rounded-full"
            style={{
              marginLeft: 4,
              height: 15,
              paddingHorizontal: 5,
              backgroundColor: "rgba(20,20,30,0.5)",
            }}
          >
            <Text style={{ color: "#FFFFFF", fontSize: 11, fontWeight: "500" }}>
              {formatDuration(current.durationMs ?? 0)}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = {
  count: { marginLeft: 7, fontSize: 11, fontWeight: "500", color: colors.text },
  line: { fontSize: 11.15, lineHeight: 18.3, color: colors.text },
  username: { fontWeight: "600", color: colors.text },
} as const;
