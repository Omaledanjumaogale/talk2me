export interface WhisperModel {
  id: string;
  name: string;
  size: string;
  note: string;
  multilingual: boolean;
}

export const WHISPER_MODELS: WhisperModel[] = [
  {
    id: "onnx-community/whisper-tiny",
    name: "Tiny",
    size: "~45 MB",
    note: "Fastest. Great for phones and quick notes.",
    multilingual: true
  },
  {
    id: "onnx-community/whisper-base",
    name: "Base",
    size: "~85 MB",
    note: "A better balance of speed and accuracy.",
    multilingual: true
  },
  {
    id: "onnx-community/whisper-small",
    name: "Small",
    size: "~250 MB",
    note: "Most accurate. Best on a powerful laptop.",
    multilingual: true
  }
];

export function modelName(id: string): string {
  return WHISPER_MODELS.find((model) => model.id === id)?.name ?? "Whisper";
}

export const LANGUAGES = [
  { code: "auto", label: "Auto-detect" },
  { code: "en", label: "English" },
  { code: "es", label: "Spanish" },
  { code: "fr", label: "French" },
  { code: "de", label: "German" },
  { code: "it", label: "Italian" },
  { code: "pt", label: "Portuguese" },
  { code: "nl", label: "Dutch" },
  { code: "hi", label: "Hindi" },
  { code: "ar", label: "Arabic" },
  { code: "zh", label: "Chinese" },
  { code: "ja", label: "Japanese" },
  { code: "ko", label: "Korean" },
  { code: "sw", label: "Swahili" },
  { code: "yo", label: "Yoruba" },
  { code: "ha", label: "Hausa" },
  { code: "ig", label: "Igbo" }
];
