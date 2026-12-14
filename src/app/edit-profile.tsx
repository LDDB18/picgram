import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import * as ImagePicker from "expo-image-picker";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { api } from "@convex/_generated/api";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icon";
import {
  Divider,
  FieldLabel,
  formColors,
  InputBox,
  StatusPill,
  ValueRow,
} from "@/components/edit-profile/fields";
import { ValueEditor } from "@/components/edit-profile/value-editor";
import { errorMessage } from "@/lib/errors";
import { prepareMedia, uploadFile } from "@/lib/media";
import { colors } from "@/theme/colors";

const AVATAR = 156;
const BADGE = 43;
const SIDE = 19;

// Same limits as convex/lib/validation.ts.
const BIO_MAX_LENGTH = 150;
const USERNAME_PATTERN = /^[a-z0-9._]{3,30}$/;

type EditingField = "website" | "location" | null;
type Me = NonNullable<FunctionReturnType<typeof api.users.me>>;
type PickedPhoto = { uri: string; width: number; height: number };

type Draft = {
  name: string;
  username: string;
  bio: string;
  website: string;
  location: string;
};

/** Loads the signed-in user's profile, then shows the form filled in with it. */
export default function EditProfileScreen() {
  const me = useQuery(api.users.me);
  if (!me) {
    return (
      <View className="flex-1 items-center justify-center" style={{ backgroundColor: colors.surface }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  return <EditProfileForm me={me} />;
}

function EditProfileForm({ me }: { me: Me }) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<Draft>({
    name: me.name,
    username: me.username,
    bio: me.bio,
    website: me.website,
    location: me.location,
  });
  const [photo, setPhoto] = useState<PickedPhoto | null>(null);
  const [editing, setEditing] = useState<EditingField>(null);
  const [saving, setSaving] = useState(false);

  const updateProfile = useMutation(api.users.updateProfile);
  const generateUploadUrl = useMutation(api.uploads.generateUploadUrl);

  const update = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  const usernameValid = USERNAME_PATTERN.test(draft.username);
  const usernameChanged = draft.username !== me.username;
  const usernameOwner = useQuery(
    api.users.getByUsername,
    usernameValid && usernameChanged ? { username: draft.username } : "skip",
  );
  const usernameTaken = usernameChanged && usernameOwner != null && !usernameOwner.isMe;
  const usernameAvailable = usernameChanged && usernameValid && usernameOwner === null;
  const canSave = draft.name.trim().length > 0 && usernameValid && !usernameTaken && !saving;

  const pickPhoto = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });
    if (!result.canceled) {
      const asset = result.assets[0];
      setPhoto({ uri: asset.uri, width: asset.width, height: asset.height });
    }
  };

  const save = async () => {
    if (!canSave) {
      if (saving) return;
      Alert.alert(
        "Check your details",
        !draft.name.trim()
          ? "Your name can't be empty."
          : usernameTaken
            ? "That username is taken."
            : "Usernames use 3–30 lowercase letters, numbers, dots or underscores.",
      );
      return;
    }
    setSaving(true);
    try {
      let avatarStorageId;
      if (photo) {
        const prepared = await prepareMedia({ key: photo.uri, kind: "image", ...photo });
        avatarStorageId = await uploadFile(await generateUploadUrl(), prepared.uri, prepared.mime);
      }
      await updateProfile({ ...draft, avatarStorageId });
      router.back();
    } catch (error) {
      setSaving(false);
      Alert.alert("Couldn't save your profile", errorMessage(error));
    }
  };

  return (
    <View className="flex-1" style={{ backgroundColor: colors.surface, paddingTop: insets.top }}>
      <StatusBar style="dark" />

      {/* Header */}
      <View
        className="flex-row items-center"
        style={{ marginTop: 21, height: 52, paddingLeft: 21, paddingRight: 14 }}
      >
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
          hitSlop={10}
          className="active:opacity-60"
        >
          <Icon name="arrow-left" size={23} />
        </Pressable>
        <Text
          className="flex-1"
          style={{ marginLeft: 22, fontSize: 22, fontWeight: "700", color: colors.text }}
        >
          Edit Profile
        </Text>
        <Pressable
          onPress={save}
          accessibilityRole="button"
          accessibilityState={{ disabled: !canSave }}
          className="items-center justify-center rounded-full active:opacity-85"
          style={{
            width: 78,
            height: 36,
            opacity: canSave ? 1 : 0.5,
            backgroundImage: "linear-gradient(180deg, #B262FC 0%, #8A2BF0 100%)",
            boxShadow: "0 4px 12px rgba(140,44,241,0.32)",
          }}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={{ fontSize: 16, fontWeight: "600", color: "#FFFFFF" }}>Save</Text>
          )}
        </Pressable>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: SIDE, paddingBottom: insets.bottom + 32 }}
      >
        {/* Photo */}
        <View className="items-center" style={{ marginTop: 20 }}>
          <Pressable
            onPress={pickPhoto}
            accessibilityRole="button"
            accessibilityLabel="Change photo"
            style={{ width: AVATAR, height: AVATAR }}
          >
            <Avatar
              source={photo ? { uri: photo.uri } : me.avatarUrl ? { uri: me.avatarUrl } : null}
              name={draft.name || draft.username}
              size={AVATAR}
            />
            <View
              className="absolute items-center justify-center rounded-full"
              style={{
                left: 107,
                top: 109.5,
                width: BADGE,
                height: BADGE,
                backgroundColor: "#F1E7FE",
                boxShadow: "0 2px 6px rgba(10,16,45,0.08)",
              }}
            >
              <Icon name="camera" size={21} color={formColors.accent} />
            </View>
          </Pressable>
          <Pressable onPress={pickPhoto} accessibilityRole="button" hitSlop={6}>
            <Text
              style={{
                marginTop: 9,
                fontSize: 15,
                lineHeight: 20,
                fontWeight: "500",
                color: formColors.accent,
              }}
            >
              Change photo
            </Text>
          </Pressable>
        </View>

        {/* Name */}
        <FieldLabel style={{ marginTop: 17.5 }}>Full name</FieldLabel>
        <InputBox icon="user">
          <TextInput
            value={draft.name}
            onChangeText={(text) => update("name", text)}
            placeholder="Your name"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="words"
            maxLength={50}
            style={inputStyle}
          />
        </InputBox>

        {/* Username */}
        <FieldLabel style={{ marginTop: 15.5 }}>Username</FieldLabel>
        <InputBox
          icon="at-sign"
          invalid={!usernameValid || usernameTaken}
          trailing={usernameAvailable ? <StatusPill label="Available" /> : null}
        >
          <TextInput
            value={draft.username}
            onChangeText={(text) => update("username", text.toLowerCase())}
            placeholder="username"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={30}
            style={inputStyle}
          />
        </InputBox>
        <Text
          style={{
            marginTop: 3.5,
            fontSize: 14,
            lineHeight: 19,
            color: usernameValid && !usernameTaken ? formColors.label : formColors.danger,
          }}
        >
          {!usernameValid
            ? "3–30 lowercase letters, numbers, dots or underscores"
            : usernameTaken
              ? "That username is taken"
              : `@${draft.username}`}
        </Text>

        {/* Bio */}
        <FieldLabel style={{ marginTop: 14 }}>Bio</FieldLabel>
        <TextInput
          value={draft.bio}
          onChangeText={(text) => update("bio", text)}
          placeholder="Tell people about yourself"
          placeholderTextColor={colors.textMuted}
          multiline
          maxLength={BIO_MAX_LENGTH}
          textAlignVertical="top"
          style={{
            marginTop: 3.5,
            height: 99,
            borderRadius: 11,
            borderWidth: 1,
            borderColor: formColors.inputBorder,
            backgroundColor: formColors.inputBackground,
            paddingHorizontal: 13,
            paddingTop: 7,
            paddingBottom: 6,
            fontSize: 15.5,
            lineHeight: 20.7,
            color: colors.text,
          }}
        />
        <Text
          className="text-right"
          style={{ marginTop: 3.5, fontSize: 12.5, lineHeight: 17, color: formColors.value }}
        >
          {draft.bio.length} / {BIO_MAX_LENGTH}
        </Text>

        {/* Links */}
        <View style={{ marginTop: 14 }}>
          <Divider />
          <ValueRow
            icon="link"
            label="Website"
            value={draft.website}
            placeholder="Add website"
            onPress={() => setEditing("website")}
          />
          <Divider inset={39} />
          <ValueRow
            icon="map-pin"
            label="Location"
            value={draft.location}
            placeholder="Add location"
            style={{ height: 45, paddingBottom: 7 }}
            onPress={() => setEditing("location")}
          />
          <Divider />
        </View>

      </ScrollView>

      {editing ? (
        <ValueEditor
          key={editing}
          title={editing === "website" ? "Website" : "Location"}
          initialValue={draft[editing]}
          placeholder={editing === "website" ? "https://example.com" : "City, Country"}
          keyboardType={editing === "website" ? "url" : "default"}
          onCancel={() => setEditing(null)}
          onDone={(value) => {
            update(editing, value);
            setEditing(null);
          }}
        />
      ) : null}
    </View>
  );
}

const inputStyle = {
  height: 39,
  padding: 0,
  fontSize: 16.5,
  color: colors.text,
} as const;
