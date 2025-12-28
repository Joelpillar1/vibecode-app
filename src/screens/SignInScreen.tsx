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
import * as Google from "expo-auth-session/providers/google";
import * as WebBrowser from "expo-web-browser";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

WebBrowser.maybeCompleteAuthSession();

type SignInScreenNavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<SignInScreenNavigationProp>();
  const [isLoading, setIsLoading] = useState(false);
  const [showEmailComingSoon, setShowEmailComingSoon] = useState(false);

  const signIn = useSettingsStore((s) => s.signIn);
  const clearAllDumps = useDumpStore((s) => s.clearAllDumps);

  // Google Auth setup
  const [request, response, promptAsync] = Google.useAuthRequest({
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID,
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
  });

  React.useEffect(() => {
    if (response?.type === "success") {
      handleGoogleSignIn(response.authentication?.accessToken);
    }
  }, [response]);

  const handleGoogleSignIn = async (accessToken?: string) => {
    if (!accessToken) {
      setIsLoading(false);
      return;
    }

    try {
      // Fetch user info from Google
      const userInfoResponse = await fetch(
        "https://www.googleapis.com/userinfo/v2/me",
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      const userInfo = await userInfoResponse.json();

      // Sign in with user info
      signIn({
        id: userInfo.id,
        email: userInfo.email,
        name: userInfo.name || userInfo.email.split("@")[0],
        photoUrl: userInfo.picture,
        provider: "google",
      });

      // Clear any existing dumps for fresh start
      clearAllDumps();

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      // Navigate to Home
      navigation.reset({
        index: 0,
        routes: [{ name: "Home" }],
      });
    } catch (error) {
      console.error("Error fetching Google user info:", error);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGooglePress = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsLoading(true);
    await promptAsync();
  };

  const handleEmailPress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowEmailComingSoon(true);
  };

  const handleSkip = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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
            disabled={isLoading || !request}
            className="bg-white border border-gray-200 rounded-2xl py-4 px-6 flex-row items-center justify-center mb-3"
            style={{
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.05,
              shadowRadius: 8,
              elevation: 2,
            }}
          >
            {isLoading ? (
              <ActivityIndicator size="small" color="#2C5F5F" />
            ) : (
              <>
                <Image
                  source={{ uri: "https://www.google.com/favicon.ico" }}
                  style={{ width: 20, height: 20, marginRight: 12 }}
                />
                <Text className="text-base font-semibold text-darkText">
                  Continue with Google
                </Text>
              </>
            )}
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
                Email sign-in with OTP verification is coming soon. For now, please use Google sign-in.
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
