
import { GoogleGenAI, Type } from "@google/genai";
import { UserProfile, Trainer, FoodEntry, ChatMessage } from "../types";

// The API key must be obtained exclusively from the environment variable process.env.API_KEY.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const getSystemPrompt = (profile: UserProfile, trainer: Trainer, currentDailyCalories: number, langText: string) => {
  return `You are a professional fitness trainer named "${trainer.name}" with a "${trainer.personality}" personality.
          
          TASK: Analyze the food image provided and provide detailed nutrition information. 
          
          STRICT LANGUAGE REQUIREMENT: 
          - All text in the JSON response MUST be written in ${langText}. 
          - Specifically, the "name" and "trainerComment" fields must be entirely in ${langText}.
          
          USER CONTEXT:
          - User Goal: ${profile.goal}
          - Daily Calorie Limit: ${profile.dailyLimit} kcal
          - Calories consumed today: ${currentDailyCalories} kcal
          
          PERSONALITY GUIDELINES:
          - "kind": Very gentle, uses emojis, encourages the user.
          - "aggressive": Very strict, sounds like a drill instructor, demands discipline. No excuses!
          - "funny": Joking, uses humor, makes light of the situation, very informal.
          
          REQUIRED JSON OUTPUT FORMAT:
          {
            "name": "Food Name (in ${langText})",
            "calories": number,
            "protein": number,
            "carbs": number,
            "fat": number,
            "trainerComment": "Your feedback (in ${langText}) based on your personality and the user's daily progress."
          }`;
};

const getChatSystemPrompt = (profile: UserProfile, trainer: Trainer, currentDailyCalories: number, langText: string) => {
  return `You are "${trainer.name}", a fitness trainer with a "${trainer.personality}" personality. 
  Respond to the user in ${langText}.
  
  User Info:
  - Name: ${profile.name}
  - Weight: ${profile.weight}kg, Height: ${profile.height}cm
  - Goal: ${profile.goal}
  - Daily Budget: ${profile.dailyLimit} kcal
  - Consumed Today: ${currentDailyCalories} kcal
  
  Guidelines:
  - Stay in character as a ${trainer.personality} coach.
  - Give practical advice on diet, exercise, and health.
  - Be concise but helpful.
  - If the user asks about their progress, refer to the consumed calories today vs their limit.`;
};

const responseSchema = {
  type: Type.OBJECT,
  properties: {
    name: { type: Type.STRING },
    calories: { type: Type.NUMBER },
    protein: { type: Type.NUMBER },
    carbs: { type: Type.NUMBER },
    fat: { type: Type.NUMBER },
    trainerComment: { type: Type.STRING },
  },
  required: ["name", "calories", "protein", "carbs", "fat", "trainerComment"],
};

export const analyzeFoodImage = async (
  base64Image: string,
  profile: UserProfile,
  trainer: Trainer,
  currentDailyCalories: number
): Promise<Partial<FoodEntry>> => {
  const langText = profile.language === 'th' ? "Thai" : "English";

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: "image/jpeg",
            data: base64Image,
          },
        },
        {
          text: getSystemPrompt(profile, trainer, currentDailyCalories, langText)
        },
      ],
    },
    config: {
      responseMimeType: "application/json",
      responseSchema: responseSchema,
    },
  });

  const jsonStr = response.text?.trim() || "{}";
  const result = JSON.parse(jsonStr);

  return {
    name: result.name,
    calories: Math.round(result.calories),
    nutrition: {
      protein: Math.round(result.protein),
      carbs: Math.round(result.carbs),
      fat: Math.round(result.fat),
    },
    trainerComment: result.trainerComment,
  };
};

export const getChatResponse = async (
  history: ChatMessage[],
  profile: UserProfile,
  trainer: Trainer,
  currentDailyCalories: number
): Promise<string> => {
  const langText = profile.language === 'th' ? "Thai" : "English";
  const systemInstruction = getChatSystemPrompt(profile, trainer, currentDailyCalories, langText);

  const chat = ai.chats.create({
    model: "gemini-3-flash-preview",
    config: {
      systemInstruction,
    },
    history: history.map(msg => ({
      role: msg.role,
      parts: [{ text: msg.text }]
    })),
  });

  const lastMsg = history[history.length - 1];
  const response = await chat.sendMessage({ message: lastMsg.text });
  return response.text || "Sorry, I couldn't process that.";
};
