/**
 * @file Google Gemini Server Client - Server-only singleton wrapper around @google/genai reading GEMINI_API_KEY and GEMINI_MODEL.
 */

import "server-only";

import { GoogleGenAI } from "@google/genai";
import { DEFAULT_GEMINI_MODEL } from "@/constants/ai";

let cachedClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  if (cachedClient !== null) {
    return cachedClient;
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY belum dikonfigurasi pada environment server.");
  }

  cachedClient = new GoogleGenAI({ apiKey });
  return cachedClient;
}

export function getGeminiModelName(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_GEMINI_MODEL;
}
