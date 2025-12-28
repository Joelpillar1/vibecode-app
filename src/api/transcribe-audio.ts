/*
IMPORTANT NOTICE: DO NOT REMOVE
This is a custom audio transcription service that uses Google Gemini API.
You can use this function to transcribe audio files, and it will return the text of the audio file.
*/

import * as FileSystem from "expo-file-system";

/**
 * Transcribe an audio file using Google Gemini
 * @param localAudioUri - The local URI of the audio file to transcribe. Obtained via the expo-av library.
 * @returns The text of the audio file
 */
export const transcribeAudio = async (localAudioUri: string) => {
  try {
    const GOOGLE_API_KEY = process.env.EXPO_PUBLIC_VIBECODE_GOOGLE_API_KEY;
    if (!GOOGLE_API_KEY) {
      throw new Error("GOOGLE_API_KEY is not set");
    }

    // Read the audio file as base64
    const base64Audio = await FileSystem.readAsStringAsync(localAudioUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Use Gemini API for audio transcription
    const response = await fetch(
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
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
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
