import React, { useState, useRef, useEffect, useCallback } from "react";
import { View, Text, Pressable, ScrollView, FlatList, TextInput, ActivityIndicator, Dimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { useDumpStore } from "../state/dumpStore";
import { useSettingsStore, FREE_RECORDING_LIMIT_SECONDS, PRO_RECORDING_LIMIT_SECONDS, MAX_AUDIO_DURATION_SECONDS } from "../state/settingsStore";
import { useStreakStore, MILESTONES } from "../state/streakStore";
import { MoodEmoji } from "../types/dump";
import Animated, { FadeIn, FadeOut, useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing, withSpring, SlideInDown, SlideOutDown, withSequence, interpolate, cancelAnimation, runOnJS } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Audio } from "expo-av";
import { transcribeAudio } from "../api/transcribe-audio";
import type { RootStackParamList } from "../navigation/RootNavigator";
import * as FileSystem from "expo-file-system";
import * as DocumentPicker from "expo-document-picker";
import { Dump } from "../types/dump";
import { format } from "date-fns";
import { LinearGradient } from "expo-linear-gradient";
import DailyPromptCard from "../components/DailyPromptCard";
import MilestoneCelebration from "../components/MilestoneCelebration";
import PaywallScreen from "./PaywallScreen";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const NUM_BARS = 40;
const BAR_WIDTH = 4;
const BAR_GAP = 3;
const NUM_WAVEFORM_BARS = 50;

const MOOD_EMOJIS: MoodEmoji[] = ["😊", "😢", "😠", "😰", "🤔", "😴", "😌", "🥳", "😔", "😤", "🙂", "😐"];

type DumpScreenNavigationProp = NativeStackNavigationProp<RootStackParamList>;

// Animated waveform bar component for bottom sheet - responds to audio level
function RecordingWaveformBarComponent({ index, audioLevel }: { index: number; audioLevel: number }) {
  const height = useSharedValue(6);

  // Use index-based deterministic variation instead of random
  const barVariation = 0.8 + (((index * 7) % 10) / 25);
  const barDelay = (index * 3) % 50;

  useEffect(() => {
    // Convert audio level (0-1) to height (6-50)
    const targetHeight = 6 + (audioLevel * 44 * barVariation);
    height.value = withTiming(targetHeight, {
      duration: 80 + barDelay,
      easing: Easing.out(Easing.ease)
    });
  }, [audioLevel, barVariation, barDelay, height]);

  const animatedStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      height: height.value,
      width: 3,
      borderRadius: 1.5,
      marginHorizontal: 1.5,
    };
  });

  return (
    <Animated.View
      style={[
        animatedStyle,
        { backgroundColor: "rgba(255, 255, 255, 0.6)" },
      ]}
    />
  );
}

const RecordingWaveformBar = React.memo(RecordingWaveformBarComponent);

// Animated waveform bar component
const WaveformBar = ({ index, isRecording }: { index: number; isRecording: boolean }) => {
  const height = useSharedValue(8);

  useEffect(() => {
    if (isRecording) {
      // Random duration for organic feel
      const duration = 200 + Math.random() * 300;
      const minHeight = 8 + Math.random() * 12;
      const maxHeight = 30 + Math.random() * 40;

      height.value = withRepeat(
        withSequence(
          withTiming(maxHeight, { duration, easing: Easing.inOut(Easing.ease) }),
          withTiming(minHeight, { duration: duration * 0.8, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        true
      );
    } else {
      cancelAnimation(height);
      height.value = withTiming(8, { duration: 300 });
    }

    return () => {
      cancelAnimation(height);
    };
  }, [isRecording, height]);

  const animatedStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      height: height.value,
      width: BAR_WIDTH,
      borderRadius: BAR_WIDTH / 2,
      marginHorizontal: BAR_GAP / 2,
    };
  });

  return (
    <Animated.View
      style={[
        animatedStyle,
        { backgroundColor: "#2C5F5F" },
      ]}
    />
  );
};

export default function DumpScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DumpScreenNavigationProp>();
  const [selectedMood, setSelectedMood] = useState<MoodEmoji | undefined>();
  const [showMoodPicker, setShowMoodPicker] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingDuration, setRecordingDuration] = useState(0);
  const [voiceRecordingUri, setVoiceRecordingUri] = useState<string | undefined>();
  const [showFolderPicker, setShowFolderPicker] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState<string | undefined>();
  const [transcribedText, setTranscribedText] = useState("");
  const [showRecordingInterface, setShowRecordingInterface] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [processingStep, setProcessingStep] = useState<"transcribing" | "structuring" | null>(null);
  const [processingError, setProcessingError] = useState<string | null>(null);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedDumpIds, setSelectedDumpIds] = useState<Set<string>>(new Set());
  const [showBulkFolderPicker, setShowBulkFolderPicker] = useState(false);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  const [showMilestone, setShowMilestone] = useState<typeof MILESTONES[0] | null>(null);
  const [showDailyPrompt, setShowDailyPrompt] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [showPaywall, setShowPaywall] = useState(false);
  const [paywallTrigger, setPaywallTrigger] = useState<"transform" | "rewrite" | "recording" | "insights" | "general" | "dumps">("general");
  const [showDurationError, setShowDurationError] = useState(false);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const meteringRef = useRef<NodeJS.Timeout | null>(null);

  const addDump = useDumpStore((s) => s.addDump);
  const dumps = useDumpStore((s) => s.dumps);
  const searchDumps = useDumpStore((s) => s.searchDumps);
  const deleteDumps = useDumpStore((s) => s.deleteDumps);
  const updateDumpsFolder = useDumpStore((s) => s.updateDumpsFolder);
  const userTier = useSettingsStore((s) => s.userTier);
  const folders = useSettingsStore((s) => s.folders);
  const userName = useSettingsStore((s) => s.userName);
  const canCreateDump = useSettingsStore((s) => s.canCreateDump);
  const incrementDumpUsage = useSettingsStore((s) => s.incrementDumpUsage);
  const getDumpsRemaining = useSettingsStore((s) => s.getDumpsRemaining);

  // Streak store
  const recordDump = useStreakStore((s) => s.recordDump);
  const currentStreak = useStreakStore((s) => s.currentStreak);
  const checkAndUpdateStreak = useStreakStore((s) => s.checkAndUpdateStreak);

  // Check streak on mount
  useEffect(() => {
    checkAndUpdateStreak();
  }, []);

  // Filter dumps based on search
  const displayedDumps = searchQuery ? searchDumps(searchQuery) : dumps;

  // Recording limits: 2 mins for free, 20 mins for pro
  const MAX_RECORDING_TIME = userTier === "pro" ? PRO_RECORDING_LIMIT_SECONDS : FREE_RECORDING_LIMIT_SECONDS;

  // Recording animation
  const scale = useSharedValue(1);
  const ringScale = useSharedValue(1);
  const ringOpacity = useSharedValue(0);
  const recordingDotOpacity = useSharedValue(1);

  useEffect(() => {
    if (isRecording) {
      scale.value = withRepeat(
        withTiming(1.05, { duration: 1000, easing: Easing.inOut(Easing.ease) }),
        -1,
        true
      );
      ringScale.value = withRepeat(
        withTiming(1.3, { duration: 2000, easing: Easing.out(Easing.ease) }),
        -1,
        false
      );
      ringOpacity.value = withRepeat(
        withTiming(0, { duration: 2000, easing: Easing.out(Easing.ease) }),
        -1,
        false
      );
      // Pulsing recording dot
      recordingDotOpacity.value = withRepeat(
        withSequence(
          withTiming(0.3, { duration: 500, easing: Easing.inOut(Easing.ease) }),
          withTiming(1, { duration: 500, easing: Easing.inOut(Easing.ease) })
        ),
        -1,
        false
      );
    } else {
      scale.value = withSpring(1);
      ringScale.value = 1;
      ringOpacity.value = 0;
      recordingDotOpacity.value = 1;
    }
  }, [isRecording]);

  const animatedButtonStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      transform: [{ scale: scale.value }],
    };
  });

  const animatedRingStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      transform: [{ scale: ringScale.value }],
      opacity: ringOpacity.value,
    };
  });

  const animatedDotStyle = useAnimatedStyle(() => {
    'worklet';
    return {
      opacity: recordingDotOpacity.value,
    };
  });

  // Format time as MM:SS
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  // Format date
  const formatDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInDays = Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));

    if (diffInDays === 0) return "Today";
    if (diffInDays === 1) return "Yesterday";
    if (diffInDays < 7) return `${diffInDays} days ago`;

    return format(date, "MMM d, yyyy");
  };

  const handleSave = async () => {
    if (!transcribedText.trim() || isSaving) return;

    // Check if user can create more dumps (free tier limit)
    if (!canCreateDump()) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setPaywallTrigger("dumps");
      setShowPaywall(true);
      return;
    }

    // Increment usage before saving
    if (!incrementDumpUsage()) {
      setPaywallTrigger("dumps");
      setShowPaywall(true);
      return;
    }

    try {
      setIsSaving(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      const dumpId = await addDump({
        text: transcribedText.trim(),
        mood: selectedMood,
        voiceUrl: voiceRecordingUri,
        folderId: selectedFolder,
      });

      // Record the dump for streak tracking
      const { milestone, isNewMilestone } = recordDump();

      // Show milestone celebration if achieved
      if (isNewMilestone && milestone) {
        setShowMilestone(milestone);
      }

      // Navigate to Clarity screen
      navigation.navigate("Clarity", { dumpId });

      // Reset form
      setTranscribedText("");
      setSelectedMood(undefined);
      setShowMoodPicker(false);
      setVoiceRecordingUri(undefined);
      setSelectedFolder(undefined);
      setShowRecordingInterface(false);
      setIsPaused(false);
    } catch (error) {
      console.error("Error saving dump:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const handleVoiceDump = async () => {
    try {
      if (isRecording) {
        // Stop recording
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setIsRecording(false);
        setIsPaused(false);
        setRecordingDuration(0);
        setAudioLevel(0);
        const recording = recordingRef.current;
        if (!recording) return;

        await recording.stopAndUnloadAsync();
        const uri = recording.getURI();
        recordingRef.current = null;

        // Reset audio mode after stopping
        await Audio.setAudioModeAsync({
          allowsRecordingIOS: false,
          playsInSilentModeIOS: true,
        });

        if (uri) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          setProcessingStep("transcribing");
          setProcessingError(null);

          try {
            // Save recording to permanent location
            const timestamp = Date.now();
            const fileName = `voice_dump_${timestamp}.m4a`;
            const permanentUri = `${FileSystem.documentDirectory}${fileName}`;

            await FileSystem.copyAsync({
              from: uri,
              to: permanentUri,
            });

            // Store the permanent URI
            setVoiceRecordingUri(permanentUri);

            setProcessingStep("structuring");
            const transcribed = await transcribeAudio(uri);
            setTranscribedText(transcribed);
            setProcessingStep(null);
          } catch (error) {
            console.error("Transcription error:", error);
            const errorMessage = error instanceof Error ? error.message : "Failed to transcribe audio";
            setProcessingError(errorMessage);
            setProcessingStep(null);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          }
        }
      } else {
        // Start recording
        const { status } = await Audio.requestPermissionsAsync();
        if (status !== "granted") {
          return;
        }

        // Clean up any existing recording first
        if (recordingRef.current) {
          try {
            await recordingRef.current.stopAndUnloadAsync();
          } catch (e) {
            // Ignore errors from cleaning up old recording
          }
          recordingRef.current = null;
        }

        await Audio.setAudioModeAsync({
          allowsRecordingIOS: true,
          playsInSilentModeIOS: true,
        });

        const { recording } = await Audio.Recording.createAsync(
          Audio.RecordingOptionsPresets.HIGH_QUALITY,
          (status) => {
            // Audio metering callback
            if (status.isRecording && status.metering !== undefined) {
              // Convert dB to 0-1 scale (metering is typically -160 to 0 dB)
              // -60dB is very quiet, -10dB is loud
              const db = status.metering;
              const minDb = -60;
              const maxDb = -10;
              const normalized = Math.max(0, Math.min(1, (db - minDb) / (maxDb - minDb)));
              setAudioLevel(normalized);
            }
          },
          100 // Update every 100ms
        );

        recordingRef.current = recording;
        setIsRecording(true);
        setRecordingDuration(0);
        setShowRecordingInterface(true);
        setAudioLevel(0);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

        // Start timer
        timerRef.current = setInterval(() => {
          setRecordingDuration((prev) => {
            const newDuration = prev + 1;
            // Auto-stop when reaching max time
            if (newDuration >= MAX_RECORDING_TIME) {
              // Stop the timer and trigger stop recording
              if (timerRef.current) {
                clearInterval(timerRef.current);
                timerRef.current = null;
              }
              setTimeout(async () => {
                setIsRecording(false);
                setRecordingDuration(0);
                setAudioLevel(0);
                const recording = recordingRef.current;
                if (!recording) return;

                try {
                  await recording.stopAndUnloadAsync();
                  const uri = recording.getURI();
                  recordingRef.current = null;

                  await Audio.setAudioModeAsync({
                    allowsRecordingIOS: false,
                    playsInSilentModeIOS: true,
                  });

                  if (uri) {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    setProcessingStep("transcribing");
                    setProcessingError(null);

                    try {
                      const timestamp = Date.now();
                      const fileName = `voice_dump_${timestamp}.m4a`;
                      const permanentUri = `${FileSystem.documentDirectory}${fileName}`;

                      await FileSystem.copyAsync({
                        from: uri,
                        to: permanentUri,
                      });

                      setVoiceRecordingUri(permanentUri);

                      setProcessingStep("structuring");
                      const transcribed = await transcribeAudio(uri);
                      setTranscribedText(transcribed);
                      setProcessingStep(null);
                    } catch (error) {
                      console.error("Transcription error:", error);
                      const errorMessage = error instanceof Error ? error.message : "Failed to transcribe audio";
                      setProcessingError(errorMessage);
                      setProcessingStep(null);
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
                    }
                  }
                } catch (error) {
                  console.error("Error stopping recording:", error);
                }
              }, 0);
              return newDuration;
            }
            return newDuration;
          });
        }, 1000);
      }
    } catch (error) {
      console.error("Voice recording error:", error);
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      if (recordingRef.current) {
        try {
          await recordingRef.current.stopAndUnloadAsync();
        } catch (e) {
          // Ignore cleanup errors
        }
        recordingRef.current = null;
      }
      setIsRecording(false);
      setRecordingDuration(0);
    }
  };

  const handleMoodSelect = (mood: MoodEmoji) => {
    setSelectedMood(mood);
    setShowMoodPicker(false);
    Haptics.selectionAsync();
  };

  const handlePauseResume = async () => {
    const recording = recordingRef.current;
    if (!recording) return;

    try {
      if (isPaused) {
        // Resume recording
        await recording.startAsync();
        setIsPaused(false);
        // Restart timer
        timerRef.current = setInterval(() => {
          setRecordingDuration((prev) => {
            const newDuration = prev + 1;
            if (newDuration >= MAX_RECORDING_TIME) {
              handleVoiceDump();
              return newDuration;
            }
            return newDuration;
          });
        }, 1000);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } else {
        // Pause recording
        await recording.pauseAsync();
        setIsPaused(true);
        // Stop timer
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    } catch (error) {
      console.error("Error pausing/resuming recording:", error);
    }
  };

  const handleRestartRecording = async () => {
    // Stop current recording
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (recordingRef.current) {
      try {
        await recordingRef.current.stopAndUnloadAsync();
      } catch (e) {
        // Ignore cleanup errors
      }
      recordingRef.current = null;
    }

    // Reset states
    setIsRecording(false);
    setIsPaused(false);
    setRecordingDuration(0);

    // Start new recording immediately
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") return;

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
        (status) => {
          // Audio metering callback
          if (status.isRecording && status.metering !== undefined) {
            const db = status.metering;
            const minDb = -60;
            const maxDb = -10;
            const normalized = Math.max(0, Math.min(1, (db - minDb) / (maxDb - minDb)));
            setAudioLevel(normalized);
          }
        },
        100
      );

      recordingRef.current = recording;
      setIsRecording(true);
      setRecordingDuration(0);
      setAudioLevel(0);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      // Start timer
      timerRef.current = setInterval(() => {
        setRecordingDuration((prev) => {
          const newDuration = prev + 1;
          if (newDuration >= MAX_RECORDING_TIME) {
            handleVoiceDump();
            return newDuration;
          }
          return newDuration;
        });
      }, 1000);
    } catch (error) {
      console.error("Error restarting recording:", error);
    }
  };

  const handleCancelRecording = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowCancelConfirm(true);
  };

  const confirmCancelRecording = async () => {
    setShowCancelConfirm(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

    // Stop timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    // Stop and discard recording
    if (recordingRef.current) {
      try {
        await recordingRef.current.stopAndUnloadAsync();
      } catch (e) {
        // Ignore cleanup errors
      }
      recordingRef.current = null;
    }

    // Reset audio mode
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
      });
    } catch (e) {
      // Ignore errors
    }

    // Reset all states
    setIsRecording(false);
    setIsPaused(false);
    setRecordingDuration(0);
    setShowRecordingInterface(false);
    setVoiceRecordingUri(undefined);
    setProcessingStep(null);
    setProcessingError(null);
    setAudioLevel(0);
  };

  const handleDumpPress = (dump: Dump) => {
    if (isSelectionMode) {
      toggleDumpSelection(dump.id);
    } else {
      Haptics.selectionAsync();
      navigation.navigate("Clarity", { dumpId: dump.id });
    }
  };

  const handleDumpLongPress = (dump: Dump) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!isSelectionMode) {
      setIsSelectionMode(true);
      setSelectedDumpIds(new Set([dump.id]));
    } else {
      toggleDumpSelection(dump.id);
    }
  };

  const toggleDumpSelection = (id: string) => {
    Haptics.selectionAsync();
    setSelectedDumpIds((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      // Exit selection mode if no items selected
      if (newSet.size === 0) {
        setIsSelectionMode(false);
      }
      return newSet;
    });
  };

  const handleSelectAll = () => {
    Haptics.selectionAsync();
    if (selectedDumpIds.size === displayedDumps.length) {
      // Deselect all
      setSelectedDumpIds(new Set());
      setIsSelectionMode(false);
    } else {
      // Select all
      setSelectedDumpIds(new Set(displayedDumps.map((d) => d.id)));
    }
  };

  const handleCancelSelection = () => {
    Haptics.selectionAsync();
    setIsSelectionMode(false);
    setSelectedDumpIds(new Set());
    setShowBulkFolderPicker(false);
  };

  const handleDeleteSelected = () => {
    const count = selectedDumpIds.size;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);

    // Delete the dumps
    deleteDumps(Array.from(selectedDumpIds));
    setSelectedDumpIds(new Set());
    setIsSelectionMode(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleMoveToFolder = (folderId: string | undefined) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    updateDumpsFolder(Array.from(selectedDumpIds), folderId);
    setShowBulkFolderPicker(false);
    setSelectedDumpIds(new Set());
    setIsSelectionMode(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleUploadAudio = async () => {
    // Audio upload is Pro only feature
    if (userTier !== "pro") {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setPaywallTrigger("recording");
      setShowPaywall(true);
      return;
    }

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["audio/*"],
        copyToCacheDirectory: true,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const file = result.assets[0];
      if (!file.uri) return;

      // Check audio duration before processing
      try {
        const { sound, status } = await Audio.Sound.createAsync(
          { uri: file.uri },
          { shouldPlay: false }
        );

        if (status.isLoaded && status.durationMillis) {
          const durationSeconds = status.durationMillis / 1000;
          await sound.unloadAsync();

          if (durationSeconds > MAX_AUDIO_DURATION_SECONDS) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            setShowDurationError(true);
            return;
          }
        }

        await sound.unloadAsync();
      } catch (durationError) {
        console.log("Could not check duration, proceeding with upload:", durationError);
        // If we can't check duration, proceed anyway but log it
      }

      setIsUploading(true);
      setShowRecordingInterface(true);
      setProcessingStep("transcribing");
      setProcessingError(null);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      try {
        // Save to permanent location
        const timestamp = Date.now();
        const extension = file.name?.split(".").pop() || "m4a";
        const fileName = `voice_upload_${timestamp}.${extension}`;
        const permanentUri = `${FileSystem.documentDirectory}${fileName}`;

        await FileSystem.copyAsync({
          from: file.uri,
          to: permanentUri,
        });

        setVoiceRecordingUri(permanentUri);

        setProcessingStep("structuring");
        const transcribed = await transcribeAudio(file.uri);
        setTranscribedText(transcribed);
        setProcessingStep(null);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } catch (error) {
        console.error("Upload transcription error:", error);
        const errorMessage = error instanceof Error ? error.message : "Failed to transcribe audio";
        setProcessingError(errorMessage);
        setProcessingStep(null);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      } finally {
        setIsUploading(false);
      }
    } catch (error) {
      console.error("Audio upload error:", error);
      setIsUploading(false);
      setProcessingStep(null);
    }
  };

  const renderDumpItem = ({ item }: { item: Dump }) => {
    const folder = folders.find((f) => f.id === item.folderId);
    const isSelected = selectedDumpIds.has(item.id);

    return (
      <Pressable
        onPress={() => handleDumpPress(item)}
        onLongPress={() => handleDumpLongPress(item)}
        delayLongPress={300}
        className={`mb-3 rounded-2xl p-4 ${isSelected ? "bg-primary/15 border-2 border-primary" : "bg-card"}`}
      >
        <View className="flex-row items-start">
          {/* Selection Checkbox */}
          {isSelectionMode && (
            <View className="mr-3 pt-1">
              <View
                className={`w-6 h-6 rounded-full items-center justify-center ${
                  isSelected ? "bg-primary" : "border-2 border-gray-300"
                }`}
              >
                {isSelected && (
                  <Ionicons name="checkmark" size={16} color="white" />
                )}
              </View>
            </View>
          )}
          <View className="flex-1">
            {item.heading && (
              <Text className="text-lg font-semibold text-darkText mb-1">
                {item.heading}
              </Text>
            )}
            <Text className="text-base text-darkText mb-2" numberOfLines={2}>
              {item.text}
            </Text>
            <View className="flex-row items-center flex-wrap">
              <Text className="text-xs text-lightText mr-3">{formatDate(item.createdAt)}</Text>
              {item.mood && (
                <Text className="text-lg mr-2">{item.mood}</Text>
              )}
              {item.category && (
                <View className="bg-card border border-primary px-3 py-1 rounded-full mr-2">
                  <Text className="text-xs font-semibold text-primary">
                    {item.category}
                  </Text>
                </View>
              )}
              {folder && (
                <View className="flex-row items-center px-2 py-1 rounded-full mr-2" style={{ backgroundColor: `${folder.color}15` }}>
                  <Ionicons name="folder" size={12} color={folder.color} />
                  <Text className="text-xs font-semibold ml-1" style={{ color: folder.color }}>
                    {folder.name}
                  </Text>
                </View>
              )}
              {item.voiceUrl && (
                <View className="bg-primary/10 px-2 py-1 rounded-full flex-row items-center">
                  <Ionicons name="mic" size={12} color="#2C5F5F" />
                </View>
              )}
            </View>
          </View>
          {!isSelectionMode && (
            <Ionicons name="chevron-forward" size={20} color="#D1D5DB" />
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {/* Header */}
      <View className="px-6 pt-6 pb-4">
        {isSelectionMode ? (
          /* Selection Mode Header */
          <View className="flex-row items-center justify-between mb-4">
            <View className="flex-row items-center">
              <Pressable
                onPress={handleCancelSelection}
                className="mr-4"
              >
                <Text className="text-base text-primary font-medium">Cancel</Text>
              </Pressable>
              <Text className="text-xl font-bold text-darkText">
                {selectedDumpIds.size} selected
              </Text>
            </View>
            <Pressable onPress={handleSelectAll}>
              <Text className="text-base text-primary font-medium">
                {selectedDumpIds.size === displayedDumps.length ? "Deselect All" : "Select All"}
              </Text>
            </Pressable>
          </View>
        ) : (
          /* Normal Header */
          <View className="flex-row items-center justify-between mb-4">
            <View className="flex-1">
              <Text className="text-3xl font-bold text-darkText tracking-tight">
                Mindora
              </Text>
              <Text className="text-base text-lightText mt-1">
                {userName ? `Hey ${userName.split(" ")[0]}` : "Free your mind"}
              </Text>
            </View>

            {/* Quick Actions */}
            <View className="flex-row items-center space-x-2">
              <Pressable
                onPress={handleUploadAudio}
                disabled={isUploading || isRecording}
                className="w-11 h-11 rounded-full bg-white items-center justify-center"
              >
                <Ionicons name="cloud-upload-outline" size={20} color="#2C5F5F" />
              </Pressable>
              <Pressable
                onPress={() => navigation.navigate("Insights")}
                className="w-11 h-11 rounded-full bg-white items-center justify-center"
              >
                <Ionicons name="bar-chart-outline" size={20} color="#2C5F5F" />
              </Pressable>
              <Pressable
                onPress={() => navigation.navigate("Settings")}
                className="w-11 h-11 rounded-full bg-white items-center justify-center"
              >
                <Ionicons name="settings-outline" size={20} color="#2C5F5F" />
              </Pressable>
            </View>
          </View>
        )}

        {/* Search Bar */}
        <View className="flex-row items-center bg-card rounded-full px-4 py-3">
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
      </View>

      {/* Past Dumps List */}
      <View className="flex-1 px-6">
        {displayedDumps.length === 0 ? (
          <View className="flex-1 pb-32">
            {/* Show Daily Prompt even with no dumps */}
            {showDailyPrompt && !searchQuery && (
              <DailyPromptCard
                onUsePrompt={(promptText) => {
                  setShowRecordingInterface(true);
                  handleVoiceDump();
                }}
                onDismiss={() => setShowDailyPrompt(false)}
              />
            )}

            {/* Empty State */}
            <View className="flex-1 items-center justify-center">
              <Ionicons name="mic-outline" size={64} color="#CBD5E0" />
              <Text className="text-lg text-lightText mt-4 text-center px-8">
                {searchQuery ? "No thoughts found" : "No thoughts captured yet."}
              </Text>
              <Text className="text-sm text-lightText mt-2 text-center px-8">
                {searchQuery ? "Try a different search" : "Tap the mic to start."}
              </Text>
            </View>
          </View>
        ) : (
          <FlatList
            data={displayedDumps}
            renderItem={renderDumpItem}
            keyExtractor={(item) => item.id}
            contentContainerStyle={{ paddingBottom: 120 }}
            showsVerticalScrollIndicator={false}
            ListHeaderComponent={
              showDailyPrompt && !searchQuery ? (
                <DailyPromptCard
                  onUsePrompt={(promptText) => {
                    // Start recording with the prompt in mind
                    setShowRecordingInterface(true);
                    handleVoiceDump();
                  }}
                  onDismiss={() => setShowDailyPrompt(false)}
                />
              ) : null
            }
          />
        )}
      </View>

      {/* Floating Recording Button - Green pill with waveform icon */}
      {!showRecordingInterface && !isRecording && !processingStep && (
        <View className="absolute bottom-8 left-0 right-0 items-center" style={{ paddingBottom: insets.bottom }}>
          <Pressable
            onPress={() => {
              setShowRecordingInterface(true);
              handleVoiceDump();
            }}
            className="px-6 py-4 rounded-full bg-primary items-center justify-center shadow-2xl"
            style={{
              shadowColor: "#2C5F5F",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: 0.3,
              shadowRadius: 8,
              elevation: 8,
            }}
          >
            {/* 6-bar waveform icon */}
            <View className="flex-row items-center justify-center" style={{ gap: 2.5 }}>
              {[
                { height: 12, offset: 0 },
                { height: 20, offset: -2 },
                { height: 16, offset: 0 },
                { height: 24, offset: -1 },
                { height: 18, offset: 1 },
                { height: 12, offset: 2 },
              ].map((bar, index) => (
                <View
                  key={index}
                  style={{
                    width: 4,
                    height: bar.height,
                    backgroundColor: "white",
                    borderRadius: 2,
                    marginTop: bar.offset,
                  }}
                />
              ))}
            </View>
          </Pressable>
        </View>
      )}

      {/* Recording Interface - Smooth & Aesthetic */}
      {showRecordingInterface && (isRecording || processingStep || processingError) && !transcribedText && (
        <Animated.View
          entering={SlideInDown.duration(350).easing(Easing.out(Easing.cubic))}
          exiting={SlideOutDown.duration(300).easing(Easing.in(Easing.cubic))}
          className="absolute bottom-0 left-0 right-0"
        >
          <View
            className="rounded-t-[32px] items-center"
            style={{
              backgroundColor: "#2C5F5F",
              paddingTop: 20,
              paddingHorizontal: 24,
              paddingBottom: insets.bottom + 32,
            }}
          >
            {/* Handle Bar */}
            <View
              className="w-10 h-1 rounded-full mb-6"
              style={{ backgroundColor: "rgba(255, 255, 255, 0.3)" }}
            />

            {isRecording ? (
              <>
                {/* Recording Status Badge */}
                <View
                  className="flex-row items-center px-4 py-2 rounded-full mb-6"
                  style={{ backgroundColor: "rgba(255, 255, 255, 0.15)" }}
                >
                  <View
                    className="w-2.5 h-2.5 rounded-full mr-2"
                    style={{ backgroundColor: isPaused ? "#FFA500" : "#FF6B6B" }}
                  />
                  <Text className="text-white text-sm font-medium">
                    {isPaused ? "Paused" : "Recording"}
                  </Text>
                </View>

                {/* Timer Display */}
                <Text
                  className="text-5xl font-light tracking-tight mb-8"
                  style={{ color: "#FFFFFF" }}
                >
                  {formatTime(recordingDuration)}
                </Text>

                {/* Animated Waveform */}
                <View
                  className="flex-row items-center justify-center h-16 mb-8 px-4 py-3 rounded-2xl"
                  style={{ backgroundColor: "rgba(255, 255, 255, 0.1)" }}
                >
                  {Array.from({ length: NUM_WAVEFORM_BARS }).map((_, index) => (
                    <RecordingWaveformBar key={index} index={index} audioLevel={isPaused ? 0 : audioLevel} />
                  ))}
                </View>

                {/* Control Buttons Row */}
                <View className="flex-row items-center justify-center w-full" style={{ gap: 24 }}>
                  {/* Cancel Button */}
                  <Pressable
                    onPress={handleCancelRecording}
                    className="w-14 h-14 rounded-full items-center justify-center"
                    style={{ backgroundColor: "rgba(255, 255, 255, 0.15)" }}
                  >
                    <Ionicons name="close" size={24} color="white" />
                  </Pressable>

                  {/* Restart Button */}
                  <Pressable
                    onPress={handleRestartRecording}
                    className="w-14 h-14 rounded-full items-center justify-center"
                    style={{ backgroundColor: "rgba(255, 255, 255, 0.15)" }}
                  >
                    <Ionicons name="refresh" size={22} color="white" />
                  </Pressable>

                  {/* Pause/Resume Button - Main button */}
                  <Pressable
                    onPress={handlePauseResume}
                    className="w-20 h-20 rounded-full items-center justify-center"
                    style={{ backgroundColor: "#F5F1E8" }}
                  >
                    <Ionicons
                      name={isPaused ? "play" : "pause"}
                      size={36}
                      color="#2C5F5F"
                    />
                  </Pressable>

                  {/* Stop/Done Button */}
                  <Pressable
                    onPress={handleVoiceDump}
                    className="w-14 h-14 rounded-full items-center justify-center"
                    style={{ backgroundColor: "#F5F1E8" }}
                  >
                    <Ionicons name="checkmark" size={26} color="#2C5F5F" />
                  </Pressable>

                  {/* Placeholder for symmetry */}
                  <View className="w-14 h-14" />
                </View>

                {/* Hint Text */}
                <Text
                  className="text-center mt-6 text-sm"
                  style={{ color: "rgba(255, 255, 255, 0.5)" }}
                >
                  Tap the checkmark when done
                </Text>
              </>
            ) : processingStep ? (
              <>
                {/* Processing State */}
                <View className="items-center py-6">
                  {/* Animated Processing Icon */}
                  <View
                    className="w-20 h-20 rounded-full items-center justify-center mb-6"
                    style={{ backgroundColor: "rgba(255, 255, 255, 0.15)" }}
                  >
                    <ActivityIndicator size="large" color="#F5F1E8" />
                  </View>
                  <Text
                    className="text-2xl font-semibold mb-2"
                    style={{ color: "#FFFFFF" }}
                  >
                    {processingStep === "transcribing" ? "Transcribing..." : "Structuring..."}
                  </Text>
                  <Text
                    className="text-base text-center"
                    style={{ color: "rgba(255, 255, 255, 0.6)" }}
                  >
                    {processingStep === "transcribing"
                      ? "Converting your voice to text"
                      : "Organizing your thoughts"}
                  </Text>
                </View>
              </>
            ) : processingError ? (
              <>
                {/* Error State */}
                <View className="items-center py-6 px-4">
                  <View
                    className="w-20 h-20 rounded-full items-center justify-center mb-5"
                    style={{ backgroundColor: "rgba(255, 107, 107, 0.2)" }}
                  >
                    <Ionicons name="alert-circle" size={40} color="#FF6B6B" />
                  </View>
                  <Text
                    className="text-xl font-semibold mb-2 text-center"
                    style={{ color: "#FFFFFF" }}
                  >
                    Could not transcribe
                  </Text>
                  <Text
                    className="text-sm text-center mb-8"
                    style={{ color: "rgba(255, 255, 255, 0.6)", maxWidth: 280 }}
                  >
                    {processingError}
                  </Text>
                  <View className="flex-row" style={{ gap: 16 }}>
                    <Pressable
                      onPress={() => {
                        setProcessingError(null);
                        setShowRecordingInterface(false);
                        setVoiceRecordingUri(undefined);
                      }}
                      className="px-8 py-4 rounded-2xl"
                      style={{ backgroundColor: "rgba(255, 255, 255, 0.15)" }}
                    >
                      <Text style={{ color: "white" }} className="font-semibold text-base">Cancel</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => {
                        setProcessingError(null);
                        handleVoiceDump();
                      }}
                      className="px-8 py-4 rounded-2xl"
                      style={{ backgroundColor: "#F5F1E8" }}
                    >
                      <Text style={{ color: "#2C5F5F" }} className="font-semibold text-base">Try Again</Text>
                    </Pressable>
                  </View>
                </View>
              </>
            ) : null}
          </View>
        </Animated.View>
      )}

      {/* Recording Interface Modal */}
      {(showRecordingInterface && transcribedText) && (
        <Animated.View
          entering={SlideInDown.duration(350).easing(Easing.out(Easing.cubic))}
          exiting={SlideOutDown.duration(300).easing(Easing.in(Easing.cubic))}
          className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl shadow-2xl"
          style={{ paddingBottom: insets.bottom + 20 }}
        >
          <View className="px-6 pt-6 pb-4">
            {/* Handle Bar */}
            <View className="w-10 h-1 bg-gray-300 rounded-full self-center mb-4" />

            {/* Close Button */}
            <Pressable
              onPress={() => {
                setShowRecordingInterface(false);
                setTranscribedText("");
                setSelectedMood(undefined);
                setSelectedFolder(undefined);
                setVoiceRecordingUri(undefined);
                setIsPaused(false);
              }}
              className="absolute top-6 right-6 w-8 h-8 rounded-full bg-gray-100 items-center justify-center"
            >
              <Ionicons name="close" size={20} color="#6B6B6B" />
            </Pressable>

            <Text className="text-xl font-bold text-darkText mb-4">Your Thought</Text>

            <ScrollView
              className="max-h-40 mb-4"
              showsVerticalScrollIndicator={false}
            >
              <Text className="text-base text-darkText leading-6">
                {transcribedText}
              </Text>
            </ScrollView>

            {/* Options Row */}
            <View className="flex-row items-center mb-4 space-x-3">
              {/* Mood */}
              <Pressable
                onPress={() => setShowMoodPicker(!showMoodPicker)}
                className="flex-1 px-4 py-3 rounded-xl bg-gray-50"
              >
                <View className="flex-row items-center justify-center">
                  {selectedMood ? (
                    <>
                      <Text className="text-xl mr-2">{selectedMood}</Text>
                      <Text className="text-sm text-primary font-medium">Change</Text>
                    </>
                  ) : (
                    <>
                      <Ionicons name="happy-outline" size={18} color="#2C5F5F" />
                      <Text className="text-sm text-primary font-medium ml-2">Mood</Text>
                    </>
                  )}
                </View>
              </Pressable>

              {/* Folder */}
              {folders.length > 0 && (
                <Pressable
                  onPress={() => setShowFolderPicker(!showFolderPicker)}
                  className="flex-1 px-4 py-3 rounded-xl bg-gray-50"
                >
                  <View className="flex-row items-center justify-center">
                    {selectedFolder ? (
                      <>
                        <View
                          className="w-4 h-4 rounded-full mr-2"
                          style={{
                            backgroundColor: folders.find((f) => f.id === selectedFolder)?.color || "#2C5F5F",
                          }}
                        />
                        <Text className="text-sm text-primary font-medium" numberOfLines={1}>
                          {folders.find((f) => f.id === selectedFolder)?.name}
                        </Text>
                      </>
                    ) : (
                      <>
                        <Ionicons name="folder-outline" size={18} color="#2C5F5F" />
                        <Text className="text-sm text-primary font-medium ml-2">Folder</Text>
                      </>
                    )}
                  </View>
                </Pressable>
              )}
            </View>

            {/* Save Button */}
            <Pressable
              onPress={handleSave}
              disabled={isSaving}
              className={`py-4 rounded-xl items-center ${isSaving ? "bg-primary/70" : "bg-primary"}`}
            >
              {isSaving ? (
                <View className="flex-row items-center">
                  <ActivityIndicator size="small" color="white" />
                  <Text className="text-white font-bold text-base ml-2">Saving...</Text>
                </View>
              ) : (
                <Text className="text-white font-bold text-base">Save Thought</Text>
              )}
            </Pressable>

            {/* Mood Picker */}
            {showMoodPicker && (
              <Animated.View
                entering={FadeIn}
                exiting={FadeOut}
                className="mt-4 p-4 bg-gray-50 rounded-xl"
              >
                <Text className="text-sm font-semibold text-darkText mb-3">
                  How are you feeling?
                </Text>
                <View className="flex-row flex-wrap -mx-1">
                  {MOOD_EMOJIS.map((mood) => (
                    <Pressable
                      key={mood}
                      onPress={() => handleMoodSelect(mood)}
                      className="w-1/6 aspect-square items-center justify-center"
                    >
                      <View
                        className={`w-12 h-12 items-center justify-center rounded-xl ${
                          selectedMood === mood ? "bg-primary/10" : "bg-transparent"
                        }`}
                      >
                        <Text className="text-2xl">{mood}</Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </Animated.View>
            )}

            {/* Folder Picker */}
            {showFolderPicker && folders.length > 0 && (
              <Animated.View
                entering={FadeIn}
                exiting={FadeOut}
                className="mt-4 p-4 bg-gray-50 rounded-xl"
              >
                <Text className="text-sm font-semibold text-darkText mb-3">
                  Choose a folder
                </Text>
                <View className="flex-row flex-wrap">
                  {folders.map((folder) => (
                    <Pressable
                      key={folder.id}
                      onPress={() => {
                        setSelectedFolder(folder.id);
                        setShowFolderPicker(false);
                        Haptics.selectionAsync();
                      }}
                      className="mr-4 mb-3"
                    >
                      <View className="items-center">
                        <View
                          className="w-12 h-12 rounded-full items-center justify-center mb-1"
                          style={{ backgroundColor: folder.color }}
                        >
                          <Ionicons name="folder" size={22} color="white" />
                        </View>
                        <Text className="text-xs text-darkText max-w-[60px] text-center" numberOfLines={1}>
                          {folder.name}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </Animated.View>
            )}
          </View>
        </Animated.View>
      )}

      {/* Selection Mode Action Bar */}
      {isSelectionMode && selectedDumpIds.size > 0 && (
        <Animated.View
          entering={SlideInDown.duration(300).easing(Easing.out(Easing.cubic))}
          exiting={SlideOutDown.duration(250).easing(Easing.in(Easing.cubic))}
          className="absolute bottom-0 left-0 right-0"
        >
          <View
            className="bg-white border-t border-gray-200 px-6 pt-4"
            style={{ paddingBottom: insets.bottom + 16 }}
          >
            <View className="flex-row items-center justify-around">
              {/* Move to Folder */}
              {folders.length > 0 && (
                <Pressable
                  onPress={() => setShowBulkFolderPicker(true)}
                  className="items-center px-4"
                >
                  <View className="w-12 h-12 rounded-full bg-primary/10 items-center justify-center mb-1">
                    <Ionicons name="folder-outline" size={24} color="#2C5F5F" />
                  </View>
                  <Text className="text-xs text-darkText font-medium">Add to Folder</Text>
                </Pressable>
              )}

              {/* Delete */}
              <Pressable
                onPress={handleDeleteSelected}
                className="items-center px-4"
              >
                <View className="w-12 h-12 rounded-full bg-red-50 items-center justify-center mb-1">
                  <Ionicons name="trash-outline" size={24} color="#EF4444" />
                </View>
                <Text className="text-xs text-red-500 font-medium">Delete</Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
      )}

      {/* Bulk Folder Picker Modal */}
      {showBulkFolderPicker && (
        <Pressable
          onPress={() => setShowBulkFolderPicker(false)}
          className="absolute inset-0 bg-black/50"
        >
          <Animated.View
            entering={SlideInDown.duration(350).easing(Easing.out(Easing.cubic))}
            exiting={SlideOutDown.duration(300).easing(Easing.in(Easing.cubic))}
            className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl"
            style={{ paddingBottom: insets.bottom + 20 }}
          >
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View className="px-6 pt-6">
                {/* Handle Bar */}
                <View className="w-10 h-1 bg-gray-300 rounded-full self-center mb-4" />

                <View className="flex-row items-center justify-between mb-4">
                  <Text className="text-xl font-bold text-darkText">
                    Move to Folder
                  </Text>
                  <Pressable onPress={() => setShowBulkFolderPicker(false)}>
                    <Ionicons name="close" size={24} color="#6B6B6B" />
                  </Pressable>
                </View>

                <Text className="text-sm text-lightText mb-4">
                  Move {selectedDumpIds.size} thought{selectedDumpIds.size > 1 ? "s" : ""} to:
                </Text>

                {/* No Folder Option */}
                <Pressable
                  onPress={() => handleMoveToFolder(undefined)}
                  className="flex-row items-center py-4 border-b border-gray-100"
                >
                  <View className="w-10 h-10 rounded-full bg-gray-200 items-center justify-center mr-3">
                    <Ionicons name="folder-outline" size={20} color="#6B6B6B" />
                  </View>
                  <Text className="text-base text-darkText">No Folder</Text>
                </Pressable>

                {/* Folder Options */}
                {folders.map((folder) => (
                  <Pressable
                    key={folder.id}
                    onPress={() => handleMoveToFolder(folder.id)}
                    className="flex-row items-center py-4 border-b border-gray-100"
                  >
                    <View
                      className="w-10 h-10 rounded-full items-center justify-center mr-3"
                      style={{ backgroundColor: folder.color }}
                    >
                      <Ionicons name="folder" size={20} color="white" />
                    </View>
                    <Text className="text-base text-darkText">{folder.name}</Text>
                  </Pressable>
                ))}
              </View>
            </Pressable>
          </Animated.View>
        </Pressable>
      )}

      {/* Cancel Recording Confirmation Modal */}
      {showCancelConfirm && (
        <Pressable
          onPress={() => setShowCancelConfirm(false)}
          className="absolute inset-0 bg-black/50 items-center justify-center"
        >
          <Animated.View
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(150)}
            className="bg-white rounded-2xl mx-8 overflow-hidden"
            style={{ width: SCREEN_WIDTH - 64 }}
          >
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View className="p-6 items-center">
                <View className="w-16 h-16 rounded-full bg-red-50 items-center justify-center mb-4">
                  <Ionicons name="trash-outline" size={32} color="#EF4444" />
                </View>
                <Text className="text-xl font-bold text-darkText mb-2 text-center">
                  Discard Recording?
                </Text>
                <Text className="text-base text-lightText text-center">
                  Your recording will be permanently deleted and cannot be recovered.
                </Text>
              </View>

              <View className="flex-row border-t border-gray-200">
                <Pressable
                  onPress={() => setShowCancelConfirm(false)}
                  className="flex-1 py-4 items-center border-r border-gray-200"
                >
                  <Text className="text-base font-semibold text-primary">Keep Recording</Text>
                </Pressable>
                <Pressable
                  onPress={confirmCancelRecording}
                  className="flex-1 py-4 items-center"
                >
                  <Text className="text-base font-semibold text-red-500">Discard</Text>
                </Pressable>
              </View>
            </Pressable>
          </Animated.View>
        </Pressable>
      )}

      {/* Milestone Celebration Modal */}
      {showMilestone && (
        <MilestoneCelebration
          days={showMilestone.days}
          title={showMilestone.title}
          message={showMilestone.message}
          emoji={showMilestone.emoji}
          onDismiss={() => setShowMilestone(null)}
        />
      )}

      {/* Audio Duration Exceeded Modal */}
      {showDurationError && (
        <Pressable
          onPress={() => setShowDurationError(false)}
          className="absolute inset-0 bg-black/50 items-center justify-center"
        >
          <Animated.View
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(150)}
            className="bg-white rounded-2xl mx-8 overflow-hidden"
            style={{ width: SCREEN_WIDTH - 64 }}
          >
            <Pressable onPress={(e) => e.stopPropagation()}>
              <View className="p-6 items-center">
                <View className="w-16 h-16 rounded-full bg-orange-50 items-center justify-center mb-4">
                  <Ionicons name="time-outline" size={32} color="#F97316" />
                </View>
                <Text className="text-xl font-bold text-darkText mb-2 text-center">
                  Audio Too Long
                </Text>
                <Text className="text-base text-lightText text-center">
                  Audio files must be 20 minutes or less. Please select a shorter file or trim your audio before uploading.
                </Text>
              </View>

              <View className="border-t border-gray-200">
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setShowDurationError(false);
                  }}
                  className="py-4 items-center"
                >
                  <Text className="text-base font-semibold text-primary">Got It</Text>
                </Pressable>
              </View>
            </Pressable>
          </Animated.View>
        </Pressable>
      )}

      {/* Paywall */}
      <PaywallScreen
        visible={showPaywall}
        onClose={() => setShowPaywall(false)}
        trigger={paywallTrigger}
      />
    </View>
  );
}
