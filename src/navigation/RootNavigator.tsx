import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import OnboardingScreen from "../screens/OnboardingScreen";
import SignInScreen from "../screens/SignInScreen";
import DumpScreen from "../screens/DumpScreen";
import InsightsScreen from "../screens/InsightsScreen";
import SettingsScreen from "../screens/SettingsScreen";
import ClarityScreen from "../screens/ClarityScreen";
import { useDumpStore } from "../state/dumpStore";
import { useSettingsStore } from "../state/settingsStore";

export type RootStackParamList = {
  Onboarding: undefined;
  SignIn: undefined;
  Home: undefined;
  Insights: undefined;
  Settings: undefined;
  Clarity: { dumpId: string };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const hasSeenOnboarding = useDumpStore((s) => s.hasSeenOnboarding);
  const isSignedIn = useSettingsStore((s) => s.isSignedIn);

  // New users: Onboarding -> SignIn -> Home
  // Existing users who haven't signed in: Can sign in from Settings
  const showOnboarding = !hasSeenOnboarding;
  const showSignIn = hasSeenOnboarding && !isSignedIn;

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
      initialRouteName={showOnboarding ? "Onboarding" : showSignIn ? "SignIn" : "Home"}
    >
      {showOnboarding && <Stack.Screen name="Onboarding" component={OnboardingScreen} />}
      <Stack.Screen
        name="SignIn"
        component={SignInScreen}
        options={{
          presentation: "modal",
        }}
      />
      <Stack.Screen name="Home" component={DumpScreen} />
      <Stack.Screen
        name="Insights"
        component={InsightsScreen}
        options={{
          headerShown: true,
          headerTitle: "Insights",
          headerTintColor: "#2C5F5F",
          headerStyle: { backgroundColor: "#F5F1E8" },
        }}
      />
      <Stack.Screen
        name="Settings"
        component={SettingsScreen}
        options={{
          headerShown: true,
          headerTitle: "Settings",
          headerTintColor: "#2C5F5F",
          headerStyle: { backgroundColor: "#F5F1E8" },
        }}
      />
      <Stack.Screen
        name="Clarity"
        component={ClarityScreen}
        options={{
          headerShown: true,
          headerTitle: "Clarity",
          headerTintColor: "#2C5F5F",
          headerStyle: { backgroundColor: "#F5F1E8" },
        }}
      />
    </Stack.Navigator>
  );
}
