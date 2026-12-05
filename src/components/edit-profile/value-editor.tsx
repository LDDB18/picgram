import { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";

import { colors } from "@/theme/colors";

import { formColors } from "./fields";

type ValueEditorProps = {
  title: string;
  initialValue: string;
  placeholder: string;
  keyboardType?: TextInputProps["keyboardType"];
  onCancel: () => void;
  onDone: (value: string) => void;
};

/** Small bottom sheet with one text field, for the website and location rows. Mount it only while editing. */
export function ValueEditor({
  title,
  initialValue,
  placeholder,
  keyboardType,
  onCancel,
  onDone,
}: ValueEditorProps) {
  const [value, setValue] = useState(initialValue);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <KeyboardAvoidingView behavior="padding" className="flex-1 justify-end">
        <Pressable
          onPress={onCancel}
          accessibilityLabel="Close"
          className="absolute inset-0"
          style={{ backgroundColor: colors.overlay }}
        />
        <View
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
            padding: 20,
            paddingBottom: 28,
          }}
        >
          <Text style={{ fontSize: 17, fontWeight: "700", color: colors.text }}>{title}</Text>
          <TextInput
            value={value}
            onChangeText={setValue}
            placeholder={placeholder}
            placeholderTextColor={colors.textMuted}
            keyboardType={keyboardType}
            autoCapitalize={keyboardType === "url" ? "none" : "words"}
            autoCorrect={false}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={() => onDone(value.trim())}
            style={{
              marginTop: 14,
              height: 44,
              borderRadius: 11,
              borderWidth: 1,
              borderColor: formColors.inputBorder,
              backgroundColor: formColors.inputBackground,
              paddingHorizontal: 13,
              fontSize: 16,
              color: colors.text,
            }}
          />
          <View className="flex-row justify-end" style={{ marginTop: 16, gap: 10 }}>
            <Pressable
              onPress={onCancel}
              accessibilityRole="button"
              className="items-center justify-center rounded-full active:opacity-70"
              style={{ height: 38, paddingHorizontal: 18 }}
            >
              <Text style={{ fontSize: 15, fontWeight: "600", color: formColors.value }}>
                Cancel
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onDone(value.trim())}
              accessibilityRole="button"
              className="items-center justify-center rounded-full active:opacity-80"
              style={{ height: 38, paddingHorizontal: 22, backgroundColor: colors.primary }}
            >
              <Text style={{ fontSize: 15, fontWeight: "600", color: "#FFFFFF" }}>Done</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
