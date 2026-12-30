import { reveal } from "@/constants/motion";
import { FontSize, Motion, Palette, Spacing, Tints } from "@/constants/theme";
import { Post, Posts } from "@/service/posts";
import React, { memo, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, ListRenderItem, StyleSheet, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import S3Image from "./S3Image";
import { ThemedText } from "./themed-text";
import { AnimatedCount } from "./ui/AnimtedCount";
import { Header } from "./ui/Header";
import { TableTab } from "./ui/TableTab";

type LeaderboardProps = {
  mostLiked: Posts;
  leastLiked: Posts;
};

const LEADERBOARD_VIEWS = ["Most Liked", "Least Liked"] as const;
type LeaderboardView = (typeof LEADERBOARD_VIEWS)[number];

const MAX_ROWS = 10;
const PODIUM_ENTRANCES = [reveal(0), reveal(1), reveal(2)];

const formatRank = (rank: number): string => String(rank).padStart(2, "0");

/* ---------------- PODIUM BLOCK ---------------- */

interface PodiumBlockProps {
  item: Post;
  rank: 1 | 2 | 3;
  height: number;
}

const PodiumBlock = ({ item, rank, height }: PodiumBlockProps) => {
  const isFirst = rank === 1;
  return (
    <Animated.View
      entering={PODIUM_ENTRANCES[rank - 1]}
      style={styles.podiumColumn}
    >
      {item.user.avatar ? (
        <S3Image source={item.user.avatar} style={styles.avatar} />
      ) : (
        <View style={styles.avatarFallback}>
          <ThemedText type="mono" weight="bold" style={styles.accent}>
            {(item.user.name.trim()[0] ?? "?").toUpperCase()}
          </ThemedText>
        </View>
      )}

      <View
        style={[
          styles.podiumBlock,
          isFirst ? styles.podiumBlockFirst : null,
          { minHeight: height },
        ]}
      >
        <ThemedText
          type="label"
          weight="bold"
          style={isFirst ? styles.accent : null}
        >
          #{formatRank(rank)}
        </ThemedText>
        <View style={styles.podiumText}>
          <ThemedText
            type="defaultSemiBold"
            numberOfLines={1}
            style={styles.podiumUser}
          >
            {item.user.name.split(" ")[0]}
          </ThemedText>
          <ThemedText type="mono" numberOfLines={1} style={styles.podiumSong}>
            {item.title}
          </ThemedText>
        </View>
        <AnimatedCount value={item.likeCount} style={styles.podiumCount} />
      </View>
    </Animated.View>
  );
};

/* ---------------- PODIUM ---------------- */

const Podium = ({ data }: { data: Posts }) => {
  const first = data[0];
  const second = data[1];
  const third = data[2];

  if (!first) return null;

  return (
    <View style={styles.podiumContainer}>
      {second ? (
        <PodiumBlock item={second} rank={2} height={124} />
      ) : (
        <View style={styles.podiumColumn} />
      )}

      <PodiumBlock item={first} rank={1} height={148} />

      {third ? (
        <PodiumBlock item={third} rank={3} height={108} />
      ) : (
        <View style={styles.podiumColumn} />
      )}
    </View>
  );
};

/* ---------------- ROW ---------------- */

interface LeaderboardRowProps {
  rank: number;
  name: string;
  title: string;
  likeCount: number;
}

const LeaderboardRow = memo(function LeaderboardRow({
  rank,
  name,
  title,
  likeCount,
}: LeaderboardRowProps) {
  const flash = useSharedValue(0);
  const previousCount = useRef(likeCount);

  useEffect(() => {
    if (previousCount.current === likeCount) return;
    previousCount.current = likeCount;
    flash.set(1);
    flash.set(withTiming(0, { duration: Motion.flash }));
  }, [likeCount, flash]);

  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.get() }));

  return (
    <View style={styles.row}>
      <Animated.View pointerEvents="none" style={[styles.flash, flashStyle]} />
      <ThemedText
        type="mono"
        weight="bold"
        style={[
          styles.rankCell,
          rank === 1 ? styles.accent : rank > 3 ? styles.rankMuted : null,
        ]}
      >
        {formatRank(rank)}
      </ThemedText>
      <View style={styles.cell}>
        <ThemedText weight="medium" numberOfLines={1}>
          {name}
        </ThemedText>
        <ThemedText type="muted" numberOfLines={1} style={styles.cellTitle}>
          {title}
        </ThemedText>
      </View>
      <AnimatedCount value={likeCount} />
    </View>
  );
});

// TODO: open fullscreen AudioPost modal on row press (same pattern as Profile tables)
const renderRow: ListRenderItem<Post> = ({ item, index }) => (
  <LeaderboardRow
    rank={index + 1}
    name={item.user.name}
    title={item.title}
    likeCount={item.likeCount}
  />
);

const keyExtractor = (item: Post, index: number): string =>
  String(item.id ?? index);

export const Leaderboard: React.FC<LeaderboardProps> = ({
  mostLiked = [],
  leastLiked = [],
}) => {
  const [activeView, setActiveView] = useState<LeaderboardView>("Most Liked");

  const isMostLiked = activeView === "Most Liked";
  const rows = useMemo(
    () => (isMostLiked ? mostLiked : leastLiked).slice(0, MAX_ROWS),
    [isMostLiked, mostLiked, leastLiked],
  );

  return (
    <FlatList
      data={rows}
      keyExtractor={keyExtractor}
      renderItem={renderRow}
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        <View style={styles.listHeader}>
          <Header text="Climb the ladder" />

          <TableTab
            tabs={LEADERBOARD_VIEWS}
            activeTab={activeView}
            onChange={setActiveView}
            evenly
          />

          <ThemedText type="muted">
            {isMostLiked
              ? "The most popular songs on the internet!"
              : "The worst songs we've ever heard...."}
          </ThemedText>

          <Podium key={activeView} data={rows} />
        </View>
      }
    />
  );
};

const styles = StyleSheet.create({
  list: {
    paddingBottom: Spacing.xxl,
  },
  listHeader: {
    gap: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  accent: {
    color: Palette.acid,
  },

  /* PODIUM */
  podiumContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: Spacing.sm,
  },
  podiumColumn: {
    flex: 1,
    alignItems: "center",
    gap: Spacing.md,
  },
  podiumBlock: {
    width: "100%",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.xs,
    padding: Spacing.sm,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  podiumBlockFirst: {
    backgroundColor: Palette.elevated,
    borderColor: Tints.acidBorder,
  },
  podiumText: {
    width: "100%",
    alignItems: "center",
  },
  podiumUser: {
    fontSize: FontSize.sm,
    lineHeight: 18,
  },
  podiumSong: {
    fontSize: FontSize.xs,
    lineHeight: 16,
    color: Palette.muted,
  },
  podiumCount: {
    textAlign: "center",
  },
  avatar: {
    width: 48,
    height: 48,
  },
  avatarFallback: {
    width: 48,
    height: 48,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Palette.elevated,
    borderWidth: 1,
    borderColor: Tints.boneFaint,
  },

  /* TABLE */
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.hairline,
    marginTop: -1,
  },
  flash: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Tints.acidFlash,
  },
  rankCell: {
    width: 28,
  },
  rankMuted: {
    color: Palette.muted,
  },
  cell: {
    flex: 1,
  },
  cellTitle: {
    fontSize: FontSize.sm,
    lineHeight: 18,
  },
});
