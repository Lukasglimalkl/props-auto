import { Request } from 'express';
import { User, Workspace, WorkspaceMember } from '@prisma/client';

// Extend Express Request
export interface AuthenticatedRequest extends Request {
  user?: AuthUser;
  workspace?: Workspace;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface JwtPayload {
  userId: string;
  email: string;
}

// API Response Types
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  meta?: {
    page?: number;
    limit?: number;
    total?: number;
    totalPages?: number;
  };
}

// Pagination
export interface PaginationParams {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

// Outscraper Types
export interface OutscraperPlace {
  name: string;
  phone: string | null;
  site: string | null;
  full_address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  postal_code: string | null;
  latitude: number | null;
  longitude: number | null;
  place_id: string;
  google_maps_url: string | null;
  rating: number | null;
  reviews: number | null;
  categories: string[];
  working_hours: Record<string, string> | null;
}

// Evolution API Types
export interface EvolutionMessage {
  key: {
    remoteJid: string;
    fromMe: boolean;
    id: string;
  };
  message?: {
    conversation?: string;
    extendedTextMessage?: {
      text: string;
    };
    imageMessage?: {
      url: string;
      caption?: string;
    };
  };
  messageTimestamp: number;
  pushName?: string;
}

export interface EvolutionWebhookPayload {
  event: string;
  instance: string;
  data: EvolutionMessage;
}

// AI Types
export interface AIContext {
  businessName: string;
  niche: string;
  conversationHistory: Array<{
    role: 'user' | 'assistant';
    content: string;
  }>;
  leadTemperature: string;
  messageCount: number;
}

export interface AIAnalysis {
  intent: string;
  sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | 'HOSTILE';
  isInterested: boolean;
  suggestCall: boolean;
  shouldClose: boolean;
  confidence: number;
}

export interface AIResponse {
  message: string;
  analysis: AIAnalysis;
}

// Queue Job Types
export interface ScrapeJobData {
  campaignId: string;
  workspaceId: string;
  query: string;
  city: string;
  country: string;
  limit: number;
}

export interface MessageJobData {
  conversationId: string;
  leadId: string;
  message: string;
  isInitial?: boolean;
}

export interface AIProcessJobData {
  conversationId: string;
  messageId: string;
  incomingMessage: string;
}
