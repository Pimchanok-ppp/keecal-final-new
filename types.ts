
export type Gender = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'extra_active';
export type Goal = 'lose' | 'maintain' | 'gain';
export type Personality = 'kind' | 'aggressive' | 'funny';
export type Language = 'th' | 'en';

export interface UserProfile {
  name: string;
  gender: Gender;
  age: number;
  weight: number;
  height: number;
  activity: ActivityLevel;
  goal: Goal;
  dailyLimit: number;
  profileImage?: string;
  language: Language;
}

export interface Trainer {
  name: string;
  personality: Personality;
  image: string;
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
  timestamp: number;
}

export interface FoodEntry {
  id: string;
  timestamp: number;
  name: string;
  calories: number;
  nutrition: {
    protein: number;
    carbs: number;
    fat: number;
  };
  imageUrl: string;
  trainerComment: string;
}

export interface AppState {
  hasStarted: boolean;
  profile: UserProfile | null;
  trainer: Trainer | null;
  history: FoodEntry[];
  chatHistory: ChatMessage[];
}
