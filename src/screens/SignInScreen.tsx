import React, { useState } from "react";
import { View, Text, Pressable, ActivityIndicator, Image } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "../navigation/RootNavigator";
import { useSettingsStore } from "../state/settingsStore";
import { useDumpStore } from "../state/dumpStore";
import * as Haptics from "expo-haptics";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

type SignInScreenNavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<SignInScreenNavigationProp>();
  const [showEmailComingSoon, setShowEmailComingSoon] = useState(false);
  const [showGoogleComingSoon, setShowGoogleComingSoon] = useState(false);

  const signIn = useSettingsStore((s) => s.signIn);
  const clearAllDumps = useDumpStore((s) => s.clearAllDumps);

  const handleGooglePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // Google auth requires configuration - show coming soon
    setShowGoogleComingSoon(true);
  };

  const handleEmailPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowEmailComingSoon(true);
  };

  const handleSkip = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Mark as signed in with guest account for now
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
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-1 px-6 justify-between" style={{ paddingBottom: insets.bottom + 20 }}>
        {/* Header & Branding */}
        <Animated.View
          entering={FadeIn.duration(600).delay(200)}
          className="items-center pt-16"
        >
          {/* Logo */}
          <View className="w-20 h-20 rounded-3xl bg-primary items-center justify-center mb-6">
            <View className="flex-row items-center justify-center" style={{ gap: 2 }}>
              {[10, 16, 12, 18, 14].map((height, index) => (
                <View
                  key={index}
                  style={{
                    width: 3,
                    height: height,
                    backgroundColor: "white",
                    borderRadius: 1.5,
                  }}
                />
              ))}
            </View>
          </View>

          <Text className="text-3xl font-bold text-darkText mb-2">
            Welcome to Mindora
          </Text>
          <Text className="text-base text-lightText text-center px-4">
            Sign in to sync your thoughts across devices
          </Text>
        </Animated.View>

        {/* Sign In Options */}
        <Animated.View
          entering={FadeInDown.duration(600).delay(400)}
          className="w-full"
        >
          {/* Google Sign In */}
          <Pressable
            onPress={handleGooglePress}
            className="bg-white border border-gray-200 rounded-2xl py-4 px-6 flex-row items-center justify-center mb-3"
            style={{
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.05,
              shadowRadius: 8,
              elevation: 2,
            }}
          >
            <Image
              source={{ uri: "https://www.google.com/favicon.ico" }}
              style={{ width: 20, height: 20, marginRight: 12 }}
            />
            <Text className="text-base font-semibold text-darkText">
              Continue with Google
            </Text>
          </Pressable>

          {/* Email Sign In (Placeholder) */}
          <Pressable
            onPress={handleEmailPress}
            className="bg-card border border-gray-200 rounded-2xl py-4 px-6 flex-row items-center justify-center mb-6"
          >
            <Ionicons name="mail-outline" size={20} color="#2C5F5F" />
            <Text className="text-base font-semibold text-darkText ml-3">
              Continue with Email
            </Text>
          </Pressable>

          {/* Divider */}
          <View className="flex-row items-center mb-6">
            <View className="flex-1 h-px bg-gray-200" />
            <Text className="text-sm text-lightText mx-4">or</Text>
            <View className="flex-1 h-px bg-gray-200" />
          </View>

          {/* Skip */}
          <Pressable
            onPress={handleSkip}
            className="py-4 items-center"
          >
            <Text className="text-base text-lightText">
              Skip for now
            </Text>
          </Pressable>

          {/* Terms */}
          <Text className="text-xs text-lightText text-center mt-4 px-4">
            By continuing, you agree to our Terms of Service and Privacy Policy
          </Text>
        </Animated.View>
      </View>

      {/* Google Coming Soon Modal */}
      {showGoogleComingSoon && (
        <Pressable
          onPress={() => setShowGoogleComingSoon(false)}
          className="absolute inset-0 bg-black/50 items-center justify-center"
        >
          <Animated.View
            entering={FadeIn.duration(200)}
            className="bg-white rounded-2xl mx-8 p-6 items-center"
            style={{ maxWidth: 320 }}
          >
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View className="w-16 h-16 rounded-full bg-primary/10 items-center justify-center mb-4">
                <Image
                  source={{ uri: "https://www.google.com/favicon.ico" }}
                  style={{ width: 32, height: 32 }}
                />
              </View>
              <Text className="text-xl font-bold text-darkText text-center mb-2">
                Coming Soon
              </Text>
              <Text className="text-base text-lightText text-center mb-6">
                Google sign-in is coming soon. For now, tap &quot;Skip for now&quot; to continue using the app.
              </Text>
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowGoogleComingSoon(false);
                }}
                className="bg-primary rounded-xl py-3 px-8"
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
          className="absolute inset-0 bg-black/50 items-center justify-center"
        >
          <Animated.View
            entering={FadeIn.duration(200)}
            className="bg-white rounded-2xl mx-8 p-6 items-center"
            style={{ maxWidth: 320 }}
          >
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View className="w-16 h-16 rounded-full bg-primary/10 items-center justify-center mb-4">
                <Ionicons name="mail-outline" size={32} color="#2C5F5F" />
              </View>
              <Text className="text-xl font-bold text-darkText text-center mb-2">
                Coming Soon
              </Text>
              <Text className="text-base text-lightText text-center mb-6">
                Email sign-in with OTP verification is coming soon. For now, tap &quot;Skip for now&quot; to continue.
              </Text>
              <Pressable
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowEmailComingSoon(false);
                }}
                className="bg-primary rounded-xl py-3 px-8"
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
