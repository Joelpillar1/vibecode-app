import React, { useState } from "react";
import { View, Text, TextInput, ScrollView, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { useDumpStore } from "../state/dumpStore";
import { useSettingsStore } from "../state/settingsStore";
import { FilterType } from "../types/dump";
import { format } from "date-fns";
import Animated, { FadeInDown } from "react-native-reanimated";
import type { RootStackParamList } from "../navigation/RootNavigator";

const FILTERS: FilterType[] = ["All", "Work", "Personal", "Emotional", "Ideas"];

type PastDumpsScreenNavigationProp = NativeStackNavigationProp<RootStackParamList>;

export default function PastDumpsScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<PastDumpsScreenNavigationProp>();
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterType>("All");
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);

  const dumps = useDumpStore((s) => s.dumps);
  const searchDumps = useDumpStore((s) => s.searchDumps);
  const filterDumps = useDumpStore((s) => s.filterDumps);
  const folders = useSettingsStore((s) => s.folders);

  let filteredDumps = searchQuery
    ? searchDumps(searchQuery)
    : filterDumps(activeFilter);

  // Apply folder filter
  if (selectedFolderId) {
    filteredDumps = filteredDumps.filter((dump) => dump.folderId === selectedFolderId);
  }

  const groupedDumps = filteredDumps.reduce((groups, dump) => {
    const date = format(new Date(dump.createdAt), "MMMM d, yyyy");
    if (!groups[date]) {
      groups[date] = [];
    }
    groups[date].push(dump);
    return groups;
  }, {} as Record<string, typeof filteredDumps>);

  const handleDumpPress = (dumpId: string) => {
    navigation.navigate("Clarity", { dumpId });
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="px-6 pt-6 pb-4">
        <Text className="text-3xl font-bold text-darkText mb-6">Past Dumps</Text>

        {/* Search Bar */}
        <View className="flex-row items-center bg-card rounded-full px-4 py-3 mb-4">
          <Ionicons name="search" size={20} color="#9CA3AF" />
          <TextInput
            className="flex-1 ml-3 text-base text-darkText"
            placeholder="Search thoughts..."
            placeholderTextColor="#9CA3AF"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <Pressable onPress={() => setSearchQuery("")}>
              <Ionicons name="close-circle" size={20} color="#9CA3AF" />
            </Pressable>
          )}
        </View>

        {/* Filter Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="flex-row mb-3"
        >
          {FILTERS.map((filter) => (
            <Pressable
              key={filter}
              onPress={() => {
                setActiveFilter(filter);
                setSelectedFolderId(null);
              }}
              className={`mr-2 px-4 py-2 rounded-full ${
                activeFilter === filter && !selectedFolderId ? "bg-primary" : "bg-card"
              }`}
            >
              <Text
                className={`font-semibold ${
                  activeFilter === filter && !selectedFolderId ? "text-white" : "text-darkText"
                }`}
              >
                {filter}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        {/* Folder Filters */}
        {folders.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="flex-row"
          >
            {folders.map((folder) => (
              <Pressable
                key={folder.id}
                onPress={() => setSelectedFolderId(selectedFolderId === folder.id ? null : folder.id)}
                className={`mr-2 px-4 py-2 rounded-full flex-row items-center ${
                  selectedFolderId === folder.id ? "border-2" : "border"
                }`}
                style={{
                  borderColor: folder.color,
                  backgroundColor: selectedFolderId === folder.id ? folder.color : "transparent",
                }}
              >
                <Ionicons
                  name="folder"
                  size={14}
                  color={selectedFolderId === folder.id ? "white" : folder.color}
                />
                <Text
                  className="font-semibold ml-1"
                  style={{ color: selectedFolderId === folder.id ? "white" : folder.color }}
                >
                  {folder.name}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>

      {/* Dumps List */}
      <ScrollView className="flex-1 px-6">
        {Object.keys(groupedDumps).length === 0 ? (
          <View className="items-center justify-center py-20">
            <Ionicons name="document-text-outline" size={64} color="#D1D5DB" />
            <Text className="text-lightText text-lg mt-4">No dumps found</Text>
            <Text className="text-lightText text-sm mt-2">
              {searchQuery ? "Try a different search" : "Start dumping your thoughts"}
            </Text>
          </View>
        ) : (
          Object.keys(groupedDumps).map((date, dateIndex) => (
            <View key={date} className="mb-6">
              <Text className="text-sm font-semibold text-lightText mb-3">{date}</Text>
              {groupedDumps[date].map((dump, index) => (
                <Animated.View
                  key={dump.id}
                  entering={FadeInDown.delay(index * 50).duration(400)}
                >
                  <Pressable
                    onPress={() => handleDumpPress(dump.id)}
                    className="bg-card rounded-2xl p-4 mb-3"
                  >
                    <View className="flex-row items-start">
                      <View className="flex-1">
                        {dump.heading && (
                          <Text className="text-lg font-semibold text-darkText mb-1">
                            {dump.heading}
                          </Text>
                        )}
                        <Text
                          className="text-base text-darkText mb-2"
                          numberOfLines={2}
                        >
                          {dump.text}
                        </Text>
                        <View className="flex-row items-center">
                          {dump.mood && (
                            <Text className="text-lg mr-2">{dump.mood}</Text>
                          )}
                          {dump.category && (
                            <View className="bg-card border border-primary px-3 py-1 rounded-full mr-2">
                              <Text className="text-xs font-semibold text-primary">
                                {dump.category}
                              </Text>
                            </View>
                          )}
                          {dump.resolved && (
                            <View className="bg-green-100 px-3 py-1 rounded-full">
                              <Text className="text-xs font-semibold text-green-700">
                                Resolved
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>
                      <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
                    </View>
                  </Pressable>
                </Animated.View>
              ))}
            </View>
          ))
        )}
      </ScrollView>

      {/* Floating Add Button */}
      <View
        className="absolute right-6"
        style={{ bottom: insets.bottom + 20 }}
      >
        <Pressable
          onPress={() => navigation.navigate("Dump" as never)}
          className="w-16 h-16 bg-primary rounded-full items-center justify-center"
        >
          <Ionicons name="add" size={32} color="white" />
        </Pressable>
      </View>
    </View>
  );
}
