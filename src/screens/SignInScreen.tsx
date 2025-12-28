import React, { useState } from "react";
import { View, Text, Pressable, Image, Dimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/RootNavigator";
import { useSettingsStore } from "../state/settingsStore";
import { useDumpStore } from "../state/dumpStore";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown, FadeInUp } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";

type SignInScreenNavigationProp = NativeStackNavigationProp<RootStackParamList>;

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<SignInScreenNavigationProp>();
  const [showEmailComingSoon, setShowEmailComingSoon] = useState(false);
  const [showGoogleComingSoon, setShowGoogleComingSoon] = useState(false);
  const [googlePressed, setGooglePressed] = useState(false);
  const [emailPressed, setEmailPressed] = useState(false);

  const signIn = useSettingsStore((s) => s.signIn);
  const clearAllDumps = useDumpStore((s) => s.clearAllDumps);

  const handleGooglePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowGoogleComingSoon(true);
  };

  const handleEmailPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowEmailComingSoon(true);
  };

  const handleSkip = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    signIn({
      id: `guest_${Date.now()}`,
      email: "",
      name: "Guest",
      provider: "none",
    });
    clearAllDumps();
    navigation.reset({
      index: 0,
      routes: [{ name: "Home" }],
    });
  };

  return (
    <View className="flex-1 bg-[#FAFAFA]">
      {/* Subtle gradient overlay at top */}
      <LinearGradient
        colors={["rgba(44, 95, 95, 0.03)", "transparent"]}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          height: 400,
        }}
      />

      <View
        className="flex-1"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <View className="flex-1 px-8">
          {/* Logo & Brand */}
          <Animated.View
            entering={FadeIn.duration(600).delay(100)}
            className="flex-row items-center justify-center pt-16 mb-4"
          >
            {/* App Logo - Squircle with waveform matching the app icon */}
            <View
              className="items-center justify-center mr-3"
              style={{
                width: 56,
                height: 56,
                backgroundColor: "#2C5F5F",
                borderRadius: 14,
              }}
            >
              {/* Waveform bars - matching the logo pattern */}
              <View className="flex-row items-center" style={{ gap: 2 }}>
                {[
                  { height: 10, offset: 0 },
                  { height: 18, offset: -2 },
                  { height: 14, offset: 0 },
                  { height: 24, offset: -1 },
                  { height: 20, offset: 1 },
                  { height: 14, offset: 0 },
                  { height: 10, offset: 2 },
                ].map((bar, index) => (
                  <View
                    key={index}
                    style={{
                      width: 4,
                      height: bar.height,
                      backgroundColor: "#F5F1E8",
                      borderRadius: 2,
                      marginTop: bar.offset,
                    }}
                  />
                ))}
              </View>
            </View>
            <Text
              className="text-2xl font-bold text-[#1a1a2e]"
              style={{ letterSpacing: -0.5 }}
            >
              Mindora
            </Text>
          </Animated.View>

          {/* Main Headline */}
          <Animated.View
            entering={FadeInDown.duration(700).delay(300)}
            className="items-center mt-12 mb-8"
          >
            <Text
              className="text-[42px] font-bold text-[#1a1a2e] text-center leading-[50px]"
              style={{ letterSpacing: -1 }}
            >
              Turn messy{"\n"}thoughts into{"\n"}
              <Text style={{ fontStyle: "italic", color: "#2C5F5F" }}>clarity.</Text>
            </Text>
          </Animated.View>

          {/* Subheadline */}
          <Animated.View
            entering={FadeInDown.duration(600).delay(500)}
            className="items-center mb-12"
          >
            <Text className="text-lg text-[#666] text-center leading-7 px-4">
              Mindora transforms your voice into{"\n"}organized thoughts you can actually use.
            </Text>
          </Animated.View>

          {/* Trust indicators */}
          <Animated.View
            entering={FadeIn.duration(600).delay(700)}
            className="flex-row justify-center items-center mb-16"
          >
            {["Private", "AI-Powered", "Effortless"].map((item, index) => (
              <React.Fragment key={item}>
                <Text className="text-sm text-[#999] font-medium">{item}</Text>
                {index < 2 && (
                  <View className="w-1 h-1 rounded-full bg-[#ccc] mx-3" />
                )}
              </React.Fragment>
            ))}
          </Animated.View>

          {/* Spacer */}
          <View className="flex-1" />

          {/* CTA Buttons */}
          <Animated.View
            entering={FadeInUp.duration(600).delay(800)}
            className="w-full pb-4"
          >
            {/* Primary CTA - Google */}
            <Pressable
              onPress={handleGooglePress}
              onPressIn={() => setGooglePressed(true)}
              onPressOut={() => setGooglePressed(false)}
              style={{
                backgroundColor: "#2C5F5F",
                borderRadius: 28,
                paddingVertical: 18,
                paddingHorizontal: 32,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 12,
                transform: [{ scale: googlePressed ? 0.98 : 1 }],
                shadowColor: "#2C5F5F",
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.3,
                shadowRadius: 16,
                elevation: 8,
              }}
            >
              <View
                className="w-6 h-6 rounded-full bg-white items-center justify-center mr-3"
              >
                <Image
                  source={{ uri: "https://www.google.com/favicon.ico" }}
                  style={{ width: 14, height: 14 }}
                />
              </View>
              <Text className="text-lg font-semibold text-white">
                Continue with Google
              </Text>
            </Pressable>

            {/* Secondary CTA - Email */}
            <Pressable
              onPress={handleEmailPress}
              onPressIn={() => setEmailPressed(true)}
              onPressOut={() => setEmailPressed(false)}
              style={{
                backgroundColor: "transparent",
                borderRadius: 28,
                paddingVertical: 18,
                paddingHorizontal: 32,
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                marginBottom: 20,
                borderWidth: 1.5,
                borderColor: "#E0E0E0",
                transform: [{ scale: emailPressed ? 0.98 : 1 }],
              }}
            >
              <Ionicons name="mail-outline" size={20} color="#1a1a2e" style={{ marginRight: 10 }} />
              <Text className="text-lg font-semibold text-[#1a1a2e]">
                Continue with Email
              </Text>
            </Pressable>

            {/* Skip link */}
            <Pressable onPress={handleSkip} className="py-3 items-center">
              <Text className="text-base text-[#999]">
                Continue as guest
              </Text>
            </Pressable>

            {/* Terms */}
            <Text className="text-xs text-[#bbb] text-center mt-6 mb-2 leading-5">
              By continuing, you agree to our{" "}
              <Text className="text-[#999] underline">Terms</Text> and{" "}
              <Text className="text-[#999] underline">Privacy Policy</Text>
            </Text>
          </Animated.View>
        </View>
      </View>

      {/* Google Coming Soon Modal */}
      {showGoogleComingSoon && (
        <Pressable
          onPress={() => setShowGoogleComingSoon(false)}
          className="absolute inset-0 items-center justify-center"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
        >
          <Animated.View
            entering={FadeIn.duration(200)}
            className="mx-8 p-8 items-center rounded-3xl bg-white"
            style={{
              maxWidth: 340,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 20 },
              shadowOpacity: 0.15,
              shadowRadius: 40,
              elevation: 20,
            }}
          >
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View
                className="w-16 h-16 rounded-full items-center justify-center mb-5"
                style={{ backgroundColor: "rgba(44, 95, 95, 0.1)" }}
              >
                <Image
                  source={{ uri: "https://www.google.com/favicon.ico" }}
                  style={{ width: 28, height: 28 }}
                />
              </View>
              <Text className="text-2xl font-bold text-[#1a1a2e] text-center mb-3">
                Coming Soon
              </Text>
              <Text className="text-base text-[#666] text-center mb-8 leading-6">
                Google sign-in is launching soon.{"\n"}Tap below to start exploring.
              </Text>
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowGoogleComingSoon(false);
                }}
                style={{
                  backgroundColor: "#2C5F5F",
                  borderRadius: 20,
                  paddingVertical: 14,
                  paddingHorizontal: 40,
                }}
              >
                <Text className="text-white font-semibold text-base">Got it</Text>
              </Pressable>
            </Pressable>
          </Animated.View>
        </Pressable>
      )}

      {/* Email Coming Soon Modal */}
      {showEmailComingSoon && (
        <Pressable
          onPress={() => setShowEmailComingSoon(false)}
          className="absolute inset-0 items-center justify-center"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.4)" }}
        >
          <Animated.View
            entering={FadeIn.duration(200)}
            className="mx-8 p-8 items-center rounded-3xl bg-white"
            style={{
              maxWidth: 340,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 20 },
              shadowOpacity: 0.15,
              shadowRadius: 40,
              elevation: 20,
            }}
          >
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View
                className="w-16 h-16 rounded-full items-center justify-center mb-5"
                style={{ backgroundColor: "rgba(44, 95, 95, 0.1)" }}
              >
                <Ionicons name="mail-outline" size={28} color="#2C5F5F" />
              </View>
              <Text className="text-2xl font-bold text-[#1a1a2e] text-center mb-3">
                Coming Soon
              </Text>
              <Text className="text-base text-[#666] text-center mb-8 leading-6">
                Email sign-in with OTP is{"\n"}launching soon. Stay tuned.
              </Text>
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowEmailComingSoon(false);
                }}
                style={{
                  backgroundColor: "#2C5F5F",
                  borderRadius: 20,
                  paddingVertical: 14,
                  paddingHorizontal: 40,
                }}
              >
                <Text className="text-white font-semibold text-base">Got it</Text>
              </Pressable>
            </Pressable>
          </Animated.View>
        </Pressable>
      )}
    </View>
  );
}
