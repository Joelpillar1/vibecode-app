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

const { height: SCREEN_HEIGHT } = Dimensions.get("window");

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<SignInScreenNavigationProp>();
  const [showEmailComingSoon, setShowEmailComingSoon] = useState(false);
  const [showGoogleComingSoon, setShowGoogleComingSoon] = useState(false);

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
    <View className="flex-1">
      {/* Premium gradient background */}
      <LinearGradient
        colors={["#1a1a2e", "#16213e", "#0f3460", "#1a1a2e"]}
        locations={[0, 0.3, 0.7, 1]}
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
        }}
      />

      {/* Subtle accent glow */}
      <View
        style={{
          position: "absolute",
          top: SCREEN_HEIGHT * 0.15,
          left: "50%",
          marginLeft: -150,
          width: 300,
          height: 300,
          borderRadius: 150,
          backgroundColor: "#2C5F5F",
          opacity: 0.15,
        }}
      />

      <View
        className="flex-1"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <View className="flex-1 px-8 justify-between py-8">
          {/* Header & Branding */}
          <Animated.View
            entering={FadeIn.duration(800).delay(200)}
            className="items-center pt-8"
          >
            {/* Premium Logo */}
            <View
              className="w-24 h-24 rounded-3xl items-center justify-center mb-8"
              style={{
                backgroundColor: "rgba(44, 95, 95, 0.3)",
                borderWidth: 1,
                borderColor: "rgba(255, 255, 255, 0.1)",
              }}
            >
              <View className="flex-row items-center justify-center" style={{ gap: 3 }}>
                {[12, 20, 16, 24, 18].map((height, index) => (
                  <Animated.View
                    key={index}
                    entering={FadeInUp.duration(600).delay(400 + index * 100)}
                    style={{
                      width: 4,
                      height: height,
                      backgroundColor: "#4ECDC4",
                      borderRadius: 2,
                    }}
                  />
                ))}
              </View>
            </View>

            {/* Premium Typography */}
            <Animated.Text
              entering={FadeInDown.duration(600).delay(600)}
              className="text-4xl font-bold text-white mb-3 text-center"
              style={{ letterSpacing: -0.5 }}
            >
              Mindora
            </Animated.Text>

            <Animated.Text
              entering={FadeInDown.duration(600).delay(700)}
              className="text-lg text-white/60 text-center mb-6"
              style={{ letterSpacing: 2 }}
            >
              CLARITY AWAITS
            </Animated.Text>

            {/* Sales Copy */}
            <Animated.View
              entering={FadeInDown.duration(600).delay(800)}
              className="items-center"
            >
              <Text className="text-base text-white/80 text-center leading-6 px-4">
                Transform scattered thoughts into{"\n"}
                <Text className="text-[#4ECDC4] font-semibold">organized clarity</Text>
              </Text>
            </Animated.View>
          </Animated.View>

          {/* Features showcase */}
          <Animated.View
            entering={FadeIn.duration(600).delay(900)}
            className="py-8"
          >
            {[
              { icon: "mic-outline", text: "Voice-first journaling" },
              { icon: "bulb-outline", text: "AI-powered insights" },
              { icon: "shield-checkmark-outline", text: "Private & secure" },
            ].map((feature, index) => (
              <Animated.View
                key={index}
                entering={FadeInDown.duration(500).delay(1000 + index * 150)}
                className="flex-row items-center mb-4"
                style={{ opacity: 0.9 }}
              >
                <View
                  className="w-10 h-10 rounded-full items-center justify-center mr-4"
                  style={{ backgroundColor: "rgba(78, 205, 196, 0.15)" }}
                >
                  <Ionicons name={feature.icon as any} size={20} color="#4ECDC4" />
                </View>
                <Text className="text-white/80 text-base">{feature.text}</Text>
              </Animated.View>
            ))}
          </Animated.View>

          {/* Sign In Options */}
          <Animated.View
            entering={FadeInUp.duration(600).delay(1200)}
            className="w-full"
          >
            {/* Google Sign In - Premium Button */}
            <Pressable
              onPress={handleGooglePress}
              className="rounded-2xl py-4 px-6 flex-row items-center justify-center mb-3 overflow-hidden"
              style={{
                backgroundColor: "rgba(255, 255, 255, 0.95)",
              }}
            >
              <Image
                source={{ uri: "https://www.google.com/favicon.ico" }}
                style={{ width: 20, height: 20, marginRight: 12 }}
              />
              <Text className="text-base font-semibold text-gray-800">
                Continue with Google
              </Text>
            </Pressable>

            {/* Email Sign In - Glass Button */}
            <Pressable
              onPress={handleEmailPress}
              className="rounded-2xl py-4 px-6 flex-row items-center justify-center mb-6"
              style={{
                backgroundColor: "rgba(255, 255, 255, 0.1)",
                borderWidth: 1,
                borderColor: "rgba(255, 255, 255, 0.2)",
              }}
            >
              <Ionicons name="mail-outline" size={20} color="#fff" />
              <Text className="text-base font-semibold text-white ml-3">
                Continue with Email
              </Text>
            </Pressable>

            {/* Divider */}
            <View className="flex-row items-center mb-6">
              <View className="flex-1 h-px bg-white/20" />
              <Text className="text-sm text-white/40 mx-4">or</Text>
              <View className="flex-1 h-px bg-white/20" />
            </View>

            {/* Skip */}
            <Pressable onPress={handleSkip} className="py-3 items-center">
              <Text className="text-base text-white/50">
                Continue as guest
              </Text>
            </Pressable>

            {/* Terms */}
            <Text className="text-xs text-white/30 text-center mt-6 px-4">
              By continuing, you agree to our Terms of Service and Privacy Policy
            </Text>
          </Animated.View>
        </View>
      </View>

      {/* Google Coming Soon Modal */}
      {showGoogleComingSoon && (
        <Pressable
          onPress={() => setShowGoogleComingSoon(false)}
          className="absolute inset-0 items-center justify-center"
          style={{ backgroundColor: "rgba(0, 0, 0, 0.7)" }}
        >
          <Animated.View
            entering={FadeIn.duration(200)}
            className="mx-8 p-8 items-center rounded-3xl"
            style={{
              maxWidth: 340,
              backgroundColor: "#1a1a2e",
              borderWidth: 1,
              borderColor: "rgba(255, 255, 255, 0.1)",
            }}
          >
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View
                className="w-20 h-20 rounded-full items-center justify-center mb-5"
                style={{ backgroundColor: "rgba(78, 205, 196, 0.15)" }}
              >
                <Image
                  source={{ uri: "https://www.google.com/favicon.ico" }}
                  style={{ width: 36, height: 36 }}
                />
              </View>
              <Text className="text-2xl font-bold text-white text-center mb-3">
                Coming Soon
              </Text>
              <Text className="text-base text-white/60 text-center mb-8 leading-6">
                Google sign-in is launching soon.{"\n"}Tap below to start exploring.
              </Text>
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowGoogleComingSoon(false);
                }}
                className="rounded-xl py-4 px-10"
                style={{ backgroundColor: "#4ECDC4" }}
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
          style={{ backgroundColor: "rgba(0, 0, 0, 0.7)" }}
        >
          <Animated.View
            entering={FadeIn.duration(200)}
            className="mx-8 p-8 items-center rounded-3xl"
            style={{
              maxWidth: 340,
              backgroundColor: "#1a1a2e",
              borderWidth: 1,
              borderColor: "rgba(255, 255, 255, 0.1)",
            }}
          >
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View
                className="w-20 h-20 rounded-full items-center justify-center mb-5"
                style={{ backgroundColor: "rgba(78, 205, 196, 0.15)" }}
              >
                <Ionicons name="mail-outline" size={36} color="#4ECDC4" />
              </View>
              <Text className="text-2xl font-bold text-white text-center mb-3">
                Coming Soon
              </Text>
              <Text className="text-base text-white/60 text-center mb-8 leading-6">
                Email sign-in with OTP is{"\n"}launching soon. Stay tuned.
              </Text>
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowEmailComingSoon(false);
                }}
                className="rounded-xl py-4 px-10"
                style={{ backgroundColor: "#4ECDC4" }}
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
