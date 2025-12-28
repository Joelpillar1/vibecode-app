import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import OnboardingScreen from "../screens/OnboardingScreen";
import DumpScreen from "../screens/DumpScreen";
import InsightsScreen from "../screens/InsightsScreen";
import SettingsScreen from "../screens/SettingsScreen";
import ClarityScreen from "../screens/ClarityScreen";
import { useDumpStore } from "../state/dumpStore";

export type RootStackParamList = {
  Onboarding: undefined;
  Home: undefined;
  Insights: undefined;
  Settings: undefined;
  Clarity: { dumpId: string };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigator() {
  const hasSeenOnboarding = useDumpStore((s) => s.hasSeenOnboarding);

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
      }}
    >
      {!hasSeenOnboarding && <Stack.Screen name="Onboarding" component={OnboardingScreen} />}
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
