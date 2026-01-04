import { Response } from 'express';
import { ApiResponse } from '../types/index.js';

// API Response Helpers
export function successResponse<T>(
  res: Response,
  data: T,
  message?: string,
  statusCode = 200
): Response {
  const response: ApiResponse<T> = {
    success: true,
    data,
    message,
  };
  return res.status(statusCode).json(response);
}

export function errorResponse(
  res: Response,
  error: string,
  statusCode = 400
): Response {
  const response: ApiResponse = {
    success: false,
    error,
  };
  return res.status(statusCode).json(response);
}

export function paginatedResponse<T>(
  res: Response,
  data: T[],
  total: number,
  page: number,
  limit: number
): Response {
  const totalPages = Math.ceil(total / limit);
  const response: ApiResponse<T[]> = {
    success: true,
    data,
    meta: {
      page,
      limit,
      total,
      totalPages,
    },
  };
  return res.status(200).json(response);
}

// Phone Number Formatting
export function formatPhoneForWhatsApp(phone: string, countryCode = '55'): string | null {
  if (!phone) return null;

  // Remove all non-numeric characters
  let cleaned = phone.replace(/\D/g, '');

  // Handle Brazilian numbers
  if (countryCode === '55') {
    // Remove country code if present
    if (cleaned.startsWith('55') && cleaned.length > 11) {
      cleaned = cleaned.substring(2);
    }

    // Remove leading zero if present
    if (cleaned.startsWith('0')) {
      cleaned = cleaned.substring(1);
    }

    // Add 9 to mobile numbers if missing (Brazilian mobile format)
    if (cleaned.length === 10 && !cleaned.substring(2).startsWith('9')) {
      cleaned = cleaned.substring(0, 2) + '9' + cleaned.substring(2);
    }

    // Validate length (DDD + 9 digits)
    if (cleaned.length !== 11) {
      return null;
    }

    return `55${cleaned}`;
  }

  // Generic international format
  return cleaned.length >= 10 ? cleaned : null;
}

// Slug Generation
export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

// Delay Helper
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Chunk Array
export function chunkArray<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

// Safe JSON Parse
export function safeJsonParse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json);
  } catch {
    return fallback;
  }
}

// Truncate Text
export function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.substring(0, maxLength - 3) + '...';
}

// Calculate Qualification Score
export function calculateQualificationScore(data: {
  responseTime?: number; // minutes
  messageCount: number;
  positiveResponses: number;
  askedQuestions: boolean;
  mentionedBudget: boolean;
  mentionedTimeline: boolean;
}): number {
  let score = 0;

  // Response engagement (max 30 points)
  if (data.messageCount >= 5) score += 30;
  else if (data.messageCount >= 3) score += 20;
  else if (data.messageCount >= 1) score += 10;

  // Response time (max 20 points)
  if (data.responseTime !== undefined) {
    if (data.responseTime <= 5) score += 20;
    else if (data.responseTime <= 30) score += 15;
    else if (data.responseTime <= 60) score += 10;
    else if (data.responseTime <= 180) score += 5;
  }

  // Positive sentiment (max 25 points)
  score += Math.min(25, data.positiveResponses * 8);

  // Interest signals (max 25 points)
  if (data.askedQuestions) score += 10;
  if (data.mentionedBudget) score += 10;
  if (data.mentionedTimeline) score += 5;

  return Math.min(100, score);
}
