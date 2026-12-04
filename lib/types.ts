export type Language = "english" | "bangla";
export type KeyboardMode = "english" | "avro" | "bijoy";
export type TestMode = "time" | "words" | "passage" | "daily" | "practice" | "custom";
export type Duration = 15 | 30 | 60 | 180 | 300;
export type WordCount = 10 | 25 | 50 | 100;
export type BanglaCategory = "general" | "formal" | "exam" | "journalism" | "casual";
export type BanglaFont = "solaimani" | "noto" | "siliguri" | "serif";
export type EnglishFont = "roboto-mono" | "jetbrains-mono" | "geist-mono" | "roboto";
export type TextSize = "md" | "lg" | "xl";
export type CaretStyle = "line" | "underline";
export type Theme = "dark" | "light";

export type InputPipelineSource =
  | "english"
  | "built-in-avro"
  | "built-in-bijoy"
  | "external-bijoy-classic"
  | "external-unicode";

export interface TestSettings {
  language: Language;
  keyboardMode: KeyboardMode;
  testMode: TestMode;
  duration: Duration;
  wordCount: WordCount;
  category: BanglaCategory;
  customText: string;
  soundEnabled: boolean;
  soundVolume?: number;
  muteErrorTone?: boolean;
  examMode?: boolean;
  banglaFont?: BanglaFont;
  englishFont?: EnglishFont;
  textSize?: TextSize;
  ghostCaret?: boolean;
  caretStyle?: CaretStyle;
}

export interface TestHistoryEntry {
  id: string;
  date: string;
  language: Language;
  keyboardMode: KeyboardMode;
  testMode: TestMode;
  wpm: number;
  accuracy: number;
  consistency: number;
  correctChars: number;
  incorrectChars: number;
  durationMs: number;
  skillScore?: number;
  skillLevel?: string;
}
