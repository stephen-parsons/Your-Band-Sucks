import { AnimatedCount } from "@/components/ui/AnimtedCount";
import { Button, ButtonText } from "@/components/ui/Button";
import { Loader } from "@/components/ui/Loader";
import { modalStyles, surfaceStyle } from "@/components/ui/Surface";
import { reveal } from "@/constants/motion";
import { FontSize, Palette, Spacing, Tints } from "@/constants/theme";
import { Post, Posts, Tag as TagType } from "@/service/posts";
import { uploadToS3, UserProfile, UserService } from "@/service/user";
import { assertSafeFilename, UnsafeFilenameError } from "@/util/filename";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import React, {
  ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  Alert,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Vibration,
  View,
} from "react-native";
import Animated, {
  cancelAnimation,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";
import AudioProvider from "../audio/AudioManager";
import { AudioPost } from "./AudioPost";
import S3Image from "./S3Image";
import { ThemedText } from "./themed-text";
import { Header } from "./ui/Header";
import { TableTab } from "./ui/TableTab";
import Tag from "./ui/Tag";

const HEADER_ENTERING = reveal(0);
const INFO_ENTERING = reveal(1);

//in megabytes
const MAX_FILE_SIZE = 15;

//in bytes
const MAX_FILE_SIZE_BYTES = MAX_FILE_SIZE * 1024 * 1024;

const PROFILE_VIEWS = [
  "Favorite Songs",
  "Most Popular",
  "Recently uploaded",
  "Favorite Tags",
] as const;

type ProfileView = (typeof PROFILE_VIEWS)[number];

interface AccountProfileProps extends UserProfile {
  service: UserService;
  refreshData: () => void;
  mostPopularSongs: Posts | null;
  mostPopularLoading: boolean;
  recentlyLikedSongs: Posts | null;
  recentlyLikedLoading: boolean;
  highlightSongId?: number;
  onHighlightConsumed?: () => void;
}

class MaxFileSizeError extends Error {
  constructor() {
    super();
    this.message = `Max file size is ${MAX_FILE_SIZE} Mb`;
  }
}

const AccountProfile = ({
  name: username,
  avatar: avatarKey,
  email,
  songs: posts,
  tags,
  refreshData,
  service,
  mostPopularSongs,
  mostPopularLoading,
  recentlyLikedSongs,
  recentlyLikedLoading,
  highlightSongId,
  onHighlightConsumed,
}: AccountProfileProps) => {
  const [isModalVisible, setModalVisible] = useState(false);
  const [selectedPost, setSelectedPost] = useState<Post | null>(null);
  const [file, setFile] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [uploading, setUploading] = useState(false);
  const [activeView, setActiveView] =
    useState<ProfileView>("Recently uploaded");

  useEffect(() => {
    if (highlightSongId === undefined) {
      return;
    }
    setActiveView("Recently uploaded");
  }, [highlightSongId]);

  const assertMaxFileSize = useCallback(
    (file: ImagePicker.ImagePickerAsset) => {
      if ((file.fileSize ?? 0) > MAX_FILE_SIZE_BYTES)
        throw new MaxFileSizeError();
    },
    [MAX_FILE_SIZE_BYTES],
  );

  const uploadImageFile = useCallback(async () => {
    if (uploading) {
      console.info("Already uploading...");
      return;
    }

    if (!file) {
      Alert.alert("Please select a file");
      return;
    }

    assertMaxFileSize(file);

    try {
      setUploading(true);

      const filename = file.fileName || "avatar";
      assertSafeFilename(filename);

      const { url: presignedUrl, objectKey } = await service.getPresignedUrl({
        filename,
        contentType: file.mimeType,
      });

      let blob;

      if (Platform.OS === "web") {
        blob = file.file;
      } else {
        const response = await fetch(file.uri);
        blob = (await response.blob()) as Blob;
      }

      if (!blob) throw new Error("Error getting blob to upload");

      //Uploads file to s3 using pres-signed url
      const uploadResult = await uploadToS3({
        presignedUrl,
        mimeType: file.mimeType,
        blob,
      });

      if (uploadResult.ok) {
        await service.createNewAvatar({
          key: objectKey,
        });

        setFile(null);
        refreshData();

        console.info("Upload successful!");
        Alert.alert("Upload successful");
      } else
        throw new Error(`Upload failed with statu code ${uploadResult.status}`);
    } catch (err) {
      console.error(err);
      if (
        err instanceof MaxFileSizeError ||
        err instanceof UnsafeFilenameError
      ) {
        Alert.alert("Error:", err.message);
      } else Alert.alert("Upload failed");
    } finally {
      setUploading(false);
      setModalVisible(false);
    }
  }, [file]);

  const pickFile = useCallback(async () => {
    try {
      // No permission request is necessary for launching the image library
      let result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: "images", // Restrict to images only
        allowsEditing: true, // Allows user to crop the image
        aspect: [4, 3], // Optional: aspect ratio for editing
        quality: 1, // Optional: image quality (0 to 1)
      });

      const file = result.assets && result.assets[0];

      file && assertMaxFileSize(file);

      if (file?.fileName) {
        assertSafeFilename(file.fileName);
      }

      if (!result.canceled) {
        if (file?.type !== "image") throw new Error("Only images allowed!");
        setFile(result.assets[0]);
      }
    } catch (err) {
      if (
        err instanceof MaxFileSizeError ||
        err instanceof UnsafeFilenameError
      ) {
        Alert.alert("Error:", err.message);
      } else Alert.alert("Error picking file");
    }
  }, []);

  const viewMeta = useMemo(() => {
    switch (activeView) {
      case "Favorite Songs":
        return {
          header: "Songs you liked:",
          icon: "heart" as const,
          iconColor: Palette.acid,
        };
      case "Most Popular":
        return {
          header: "Your most popular:",
          icon: "fire" as const,
          iconColor: Palette.acid,
        };
      case "Favorite Tags":
        return {
          header: "We hear you like these tags:",
          icon: "pound" as const,
          iconColor: Palette.acid,
        };
      case "Recently uploaded":
      default:
        return {
          header: "Some cool stuff you just shared:",
          icon: "heart" as const,
          iconColor: Palette.acid,
        };
    }
  }, [activeView]);

  const isTableLoading =
    (activeView === "Most Popular" &&
      (mostPopularLoading || mostPopularSongs === null)) ||
    (activeView === "Favorite Songs" &&
      (recentlyLikedLoading || recentlyLikedSongs === null));

  const tableSongs: Posts = useMemo(() => {
    switch (activeView) {
      case "Favorite Songs":
        return recentlyLikedSongs ?? [];
      case "Most Popular":
        return mostPopularSongs ?? [];
      case "Recently uploaded":
        return posts;
      default:
        return [];
    }
  }, [activeView, recentlyLikedSongs, mostPopularSongs, posts]);

  const openAudioPost = useCallback((post: Post): void => {
    Vibration.vibrate(40);
    setSelectedPost(post);
  }, []);

  const closeAudioPost = useCallback((): void => {
    AudioProvider.clearActivePlayer();
    setSelectedPost(null);
  }, []);

  return (
    <SafeAreaView style={styles.container}>
      <Header text={"Looking good!"} signOut />
      {/* Profile Header */}
      <Animated.View entering={HEADER_ENTERING} style={styles.header}>
        <View>
          {avatarKey ? (
            <S3Image source={avatarKey} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Ionicons name="person-outline" color={Palette.muted} size={36} />
            </View>
          )}
          <Pressable
            style={styles.editButton}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Edit avatar"
            onPress={() => setModalVisible(true)}
          >
            <MaterialCommunityIcons
              name="pencil"
              size={11}
              color={Palette.obsidian}
            />
          </Pressable>
        </View>

        <Animated.View entering={INFO_ENTERING} style={styles.infoColumn}>
          <ThemedText
            type="subtitle"
            numberOfLines={2}
            style={styles.usernameText}
          >
            {username || "New User"}
          </ThemedText>
          <ThemedText type="mono" numberOfLines={2} style={styles.emailText}>
            {email || "No email provided"}
          </ThemedText>
        </Animated.View>
      </Animated.View>

      <TableTab
        tabs={PROFILE_VIEWS}
        activeTab={activeView}
        onChange={setActiveView}
      />

      <View style={styles.sectionHeader}>
        <ThemedText type="label" style={styles.uploadsHeader}>
          {viewMeta.header}
        </ThemedText>
        <MaterialCommunityIcons
          name={viewMeta.icon}
          size={16}
          color={viewMeta.iconColor}
        />
      </View>

      {isTableLoading ? (
        <Loader style={styles.loader} />
      ) : activeView === "Favorite Tags" ? (
        <Animated.FlatList
          data={tags ?? []}
          renderItem={({ index, item }: { index: number; item: TagType }) => (
            <ListItem
              index={index}
              item={
                <View style={styles.cell}>
                  <Tag
                    tag={item.description}
                    idx={index}
                    showCloseIcon={false}
                  />
                </View>
              }
              count={item.count || 0}
            />
          )}
          keyExtractor={(item, index) =>
            item.id?.toString() || index.toString()
          }
          contentContainerStyle={styles.listPadding}
          itemLayoutAnimation={LinearTransition.springify()}
          ListEmptyComponent={
            <View style={styles.empty}>
              <ThemedText type="label">No items found.</ThemedText>
            </View>
          }
        />
      ) : (
        <Animated.FlatList
          data={tableSongs}
          renderItem={({ index, item }: { index: number; item: Post }) => (
            <ListItem
              index={index}
              item={
                <ThemedText weight="medium" style={styles.cell}>
                  {item.title}
                </ThemedText>
              }
              count={item.likeCount}
              highlighted={
                highlightSongId !== undefined && item.id === highlightSongId
              }
              onHighlightComplete={onHighlightConsumed}
              onPress={() => openAudioPost(item)}
            />
          )}
          keyExtractor={(item, index) =>
            item.id?.toString() || index.toString()
          }
          contentContainerStyle={styles.listPadding}
          itemLayoutAnimation={LinearTransition.springify()}
          ListEmptyComponent={
            <View style={styles.empty}>
              <ThemedText type="label">No items found.</ThemedText>
            </View>
          }
        />
      )}

      {/* Audio post modal */}
      <Modal
        visible={selectedPost !== null}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={closeAudioPost}
      >
        <SafeAreaView
          edges={{ top: "additive", bottom: "additive" }}
          style={styles.audioModalContainer}
        >
          <View style={styles.audioModalHeader}>
            <ThemedText style={styles.audioModalTitle} numberOfLines={1}>
              {""}
            </ThemedText>
            <Pressable
              onPress={closeAudioPost}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityRole="button"
              accessibilityLabel="Dismiss audio post"
            >
              <MaterialCommunityIcons
                name="close"
                color={Palette.bone}
                size={24}
              />
            </Pressable>
          </View>
          {selectedPost ? (
            <View style={styles.audioModalBody}>
              <AudioPost {...selectedPost} likeDisabled />
            </View>
          ) : null}
        </SafeAreaView>
      </Modal>

      {/* Upload Modal */}
      <Modal
        visible={isModalVisible}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setModalVisible(false)}
      >
        <View style={modalStyles.overlay}>
          <Animated.View entering={HEADER_ENTERING} style={modalStyles.card}>
            <View style={modalStyles.header}>
              <ThemedText type="subtitle" style={modalStyles.title}>
                Express yourself
              </ThemedText>
              <Pressable
                onPress={() => setModalVisible(false)}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Close"
              >
                <MaterialCommunityIcons
                  name="close"
                  color={Palette.muted}
                  size={22}
                />
              </Pressable>
            </View>

            {file ? (
              <Image
                style={styles.previewImage}
                source={{ uri: file.uri }}
                contentFit="cover"
              />
            ) : null}

            <Button variant={file ? "secondary" : "primary"} onPress={pickFile}>
              <ButtonText>
                {!file ? "Select image" : "Choose new image"}
              </ButtonText>
            </Button>

            {file ? (
              <Button onPress={uploadImageFile} disabled={uploading}>
                <ButtonText>
                  {uploading ? "Uploading to the world..." : "Send it!"}
                </ButtonText>
              </Button>
            ) : null}
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

function ListItem({
  item,
  count,
  index,
  onPress,
  highlighted = false,
  onHighlightComplete,
}: {
  index: number;
  count: number;
  item: ReactNode;
  onPress?: () => void;
  highlighted?: boolean;
  onHighlightComplete?: () => void;
}) {
  const scale = useSharedValue(1);
  const highlight = useSharedValue(highlighted ? 1 : 0);

  useEffect(() => {
    if (!highlighted) {
      highlight.set(withTiming(0, { duration: 200 }));
      return;
    }

    highlight.set(
      withRepeat(
        withSequence(
          withTiming(1, { duration: 450 }),
          withTiming(0.35, { duration: 450 }),
        ),
        4,
        false,
      ),
    );

    const timeout = setTimeout(() => {
      cancelAnimation(highlight);
      highlight.set(withTiming(0, { duration: 400 }));
      onHighlightComplete?.();
    }, 2800);

    return () => {
      clearTimeout(timeout);
      cancelAnimation(highlight);
    };
  }, [highlighted, highlight, onHighlightComplete]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }],
  }));

  const highlightStyle = useAnimatedStyle(() => ({
    opacity: highlight.get(),
  }));

  const content = (
    <Animated.View style={[styles.row, animatedStyle]}>
      <Animated.View
        pointerEvents="none"
        style={[styles.highlight, highlightStyle]}
      />
      {item}
      <AnimatedCount value={count || 0} />
    </Animated.View>
  );

  if (!onPress) {
    return <View key={index}>{content}</View>;
  }

  return (
    <Pressable
      key={index}
      onPress={onPress}
      onPressIn={() => {
        scale.set(withSpring(0.97, { damping: 18, stiffness: 320 }));
      }}
      onPressOut={() => {
        scale.set(withSpring(1, { damping: 14, stiffness: 220 }));
      }}
      android_ripple={{ color: Tints.acidFaint }}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Palette.obsidian,
  },
  header: {
    ...surfaceStyle,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.lg,
    marginVertical: Spacing.lg,
  },
  avatar: {
    width: 80,
    height: 80,
  },
  avatarFallback: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: Palette.elevated,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  editButton: {
    position: "absolute",
    right: -4,
    bottom: -4,
    width: 20,
    height: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: Palette.acid,
  },
  infoColumn: {
    flex: 1,
    justifyContent: "center",
    gap: Spacing.xs,
  },
  usernameText: {
    textTransform: "uppercase",
  },
  emailText: {
    color: Palette.muted,
    fontSize: FontSize.xs,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    marginTop: Spacing.lg,
    padding: Spacing.md,
    backgroundColor: Palette.elevated,
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  uploadsHeader: {
    flex: 1,
  },
  loader: {
    minHeight: 160,
  },
  listPadding: {
    paddingBottom: Spacing.xxl,
  },
  empty: {
    ...surfaceStyle,
    borderTopWidth: 0,
    alignItems: "center",
    paddingVertical: Spacing.xxl,
  },
  cell: {
    flex: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.md,
    minHeight: 52,
    padding: Spacing.md,
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: Palette.hairline,
  },
  highlight: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: Tints.acidFlash,
    borderWidth: 1,
    borderColor: Tints.acidBorder,
  },
  previewImage: {
    height: 200,
    width: 200,
    alignSelf: "center",
    borderWidth: 1,
    borderColor: Palette.hairline,
  },
  audioModalContainer: {
    flex: 1,
    padding: Spacing.lg,
    backgroundColor: Palette.obsidian,
  },
  audioModalBody: {
    flex: 1,
  },
  audioModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: Spacing.md,
  },
  audioModalTitle: {
    flex: 1,
  },
});

export default AccountProfile;
