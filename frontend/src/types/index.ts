// User & Auth
export interface User {
  id: string;
  email: string;
  name: string;
  role: 'SUPER_ADMIN' | 'ADMIN' | 'MEMBER';
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  plan: 'FREE' | 'STARTER' | 'PRO' | 'ENTERPRISE';
  role?: 'OWNER' | 'ADMIN' | 'MEMBER';
}

export interface AuthState {
  user: User | null;
  workspaces: Workspace[];
  currentWorkspace: Workspace | null;
  token: string | null;
  isLoading: boolean;
}

// Leads
export interface Lead {
  id: string;
  businessName: string;
  phone: string | null;
  whatsappNumber: string | null;
  email: string | null;
  website: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  status: LeadStatus;
  temperature: LeadTemperature;
  priority: number;
  tags: string[];
  notes: string | null;
  qualificationScore: number | null;
  rating: number | null;
  reviewCount: number | null;
  lastContactAt: string | null;
  callScheduledAt: string | null;
  createdAt: string;
  updatedAt: string;
  niche?: { id: string; name: string };
  campaign?: { id: string; name: string };
  assignedTo?: { id: string; name: string; email: string };
  _count?: { conversations: number };
}

export type LeadStatus =
  | 'NEW'
  | 'CONTACTED'
  | 'ENGAGED'
  | 'QUALIFIED'
  | 'CALL_SCHEDULED'
  | 'CONVERTED'
  | 'LOST'
  | 'UNRESPONSIVE';

export type LeadTemperature = 'COLD' | 'WARM' | 'HOT';

// Niches
export interface Niche {
  id: string;
  name: string;
  description: string | null;
  keywords: string[];
  isActive: boolean;
  createdAt: string;
  _count?: { leads: number; campaigns: number };
}

// Campaigns
export interface Campaign {
  id: string;
  name: string;
  city: string;
  state: string | null;
  country: string;
  status: CampaignStatus;
  totalScraped: number;
  scrapedAt: string | null;
  createdAt: string;
  niche?: { id: string; name: string };
  _count?: { leads: number };
}

export type CampaignStatus =
  | 'DRAFT'
  | 'SCRAPING'
  | 'SCRAPED'
  | 'ACTIVE'
  | 'PAUSED'
  | 'COMPLETED';

// Conversations & Messages
export interface Conversation {
  id: string;
  channel: 'WHATSAPP' | 'SMS' | 'EMAIL';
  status: 'ACTIVE' | 'WAITING_RESPONSE' | 'HUMAN_TAKEOVER' | 'CALL_SCHEDULED' | 'CLOSED';
  aiEnabled: boolean;
  lastMessageAt: string | null;
  createdAt: string;
  messages: Message[];
}

export interface Message {
  id: string;
  content: string;
  direction: 'INBOUND' | 'OUTBOUND';
  type: 'TEXT' | 'IMAGE' | 'AUDIO' | 'VIDEO' | 'DOCUMENT';
  status: 'PENDING' | 'SENT' | 'DELIVERED' | 'READ' | 'FAILED';
  isAiGenerated: boolean;
  sentiment: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE' | 'HOSTILE' | null;
  createdAt: string;
}

// Stats
export interface DashboardStats {
  totalLeads: number;
  leadsByStatus: Record<LeadStatus, number>;
  leadsByTemperature: Record<LeadTemperature, number>;
  activeConversations: number;
  dailyStats: DailyStat[];
}

export interface DailyStat {
  date: string;
  leadsScraped: number;
  messagesInbound: number;
  messagesOutbound: number;
  conversationsStarted: number;
  leadsQualified: number;
  callsScheduled: number;
}

// API Response
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}
