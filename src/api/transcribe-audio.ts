/*
IMPORTANT NOTICE: DO NOT REMOVE
This is a custom audio transcription service that uses Google Gemini API.
You can use this function to transcribe audio files, and it will return the text of the audio file.
*/

import * as FileSystem from "expo-file-system";
import NetInfo from "@react-native-community/netinfo";

/**
 * Check if the device has network connectivity
 */
const checkNetworkConnection = async (): Promise<boolean> => {
  try {
    const state = await NetInfo.fetch();
    return state.isConnected === true && state.isInternetReachable !== false;
  } catch {
    // If we can't check, assume connected and let the request fail naturally
    return true;
  }
};

/**
 * Transcribe an audio file using Google Gemini
 * @param localAudioUri - The local URI of the audio file to transcribe. Obtained via the expo-av library.
 * @returns The text of the audio file
 */
export const transcribeAudio = async (localAudioUri: string) => {
  try {
    // Check network connectivity first
    const isConnected = await checkNetworkConnection();
    if (!isConnected) {
      throw new Error("No internet connection. Please check your network and try again.");
    }

    const GOOGLE_API_KEY = process.env.EXPO_PUBLIC_VIBECODE_GOOGLE_API_KEY;
    if (!GOOGLE_API_KEY) {
      throw new Error("GOOGLE_API_KEY is not set");
    }

    // Read the audio file as base64
    const base64Audio = await FileSystem.readAsStringAsync(localAudioUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Use Gemini API for audio transcription with timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 second timeout

    let response: Response;
    try {
      response = await fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
        {
          method: "POST",
          headers: {
            "x-goog-api-key": GOOGLE_API_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            contents: [
              {
                role: "user",
                parts: [
                  {
                    text: "Transcribe this audio recording exactly as spoken. Output only the transcription text, nothing else. Do not add any commentary, labels, or formatting.",
                  },
                  {
                    inline_data: {
                      mime_type: "audio/m4a",
                      data: base64Audio,
                    },
                  },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.1,
            },
          }),
          signal: controller.signal,
        }
      );
    } catch (fetchError) {
      clearTimeout(timeoutId);
      if (fetchError instanceof Error) {
        if (fetchError.name === "AbortError") {
          throw new Error("Request timed out. Please check your connection and try again.");
        }
        // Handle network-related errors
        if (fetchError.message.includes("Network request failed") ||
            fetchError.message.includes("Failed to fetch") ||
            fetchError.message.includes("network")) {
          throw new Error("Network error. Please check your internet connection and try again.");
        }
      }
      throw fetchError;
    } finally {
      clearTimeout(timeoutId);
    }

    if (!response.ok) {
      const errorText = await response.text();
      // Handle specific HTTP error codes
      if (response.status === 503 || response.status === 502 || response.status === 504) {
        throw new Error("Service temporarily unavailable. Please try again in a moment.");
      }
      if (response.status === 429) {
        throw new Error("Too many requests. Please wait a moment and try again.");
      }
      throw new Error(`Transcription failed: ${errorText}`);
    }

    const result = await response.json();

    // Log the response structure for debugging
    console.log("Gemini response:", JSON.stringify(result, null, 2));

    // Check if the model blocked the content or had issues
    if (result.candidates?.[0]?.finishReason === "SAFETY") {
      throw new Error("Audio content was blocked by safety filters");
    }

    if (result.candidates?.[0]?.finishReason === "OTHER") {
      throw new Error("Transcription failed - the audio may be too short or unclear");
    }

    const transcribedText =
      result.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

    if (!transcribedText) {
      // Provide more context about why it failed
      const finishReason = result.candidates?.[0]?.finishReason || "unknown";
      throw new Error(`No transcription returned. Reason: ${finishReason}. Try speaking more clearly or for longer.`);
    }

    return transcribedText.trim();
  } catch (error) {
    console.error("Transcription error:", error);
    throw error;
  }
};
