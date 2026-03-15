// Campaign types
export enum CampaignObjective {
  AWARENESS = 'AWARENESS',
  ENGAGEMENT = 'ENGAGEMENT',
  CONVERSION = 'CONVERSION',
}

export enum MediaType {
  WEB = 'WEB',
  DOOH = 'DOOH',
  IN_VENUE = 'IN_VENUE',
}

export enum CampaignStatus {
  DRAFT = 'DRAFT',
  PENDING_REVIEW = 'PENDING_REVIEW',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  RUNNING = 'RUNNING',
  SCHEDULED = 'SCHEDULED',
  PAUSED = 'PAUSED',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
}

export enum DeliveryEventType {
  PLAY = 'PLAY',
  IMPRESSION = 'IMPRESSION',
  CLICK = 'CLICK',
}

export enum ModerationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum WalletTransactionType {
  DEPOSIT = 'DEPOSIT',
  WITHDRAWAL = 'WITHDRAWAL',
  REFUND = 'REFUND',
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// Campaign creation types
export interface CampaignBasics {
  name: string;
  objective: CampaignObjective;
  mediaTypes: MediaType[];
}

export interface CampaignCreative {
  templateId?: string;
  assetId?: string;
  qrCodeEnabled?: boolean;
  destinationUrl?: string;
}

export interface CampaignPlacement {
  inventoryUnitIds: string[];
  targeting?: Record<string, any>;
  scheduleWindows?: Array<{
    dayOfWeek: number; // 0-6 (Sunday-Saturday)
    startTime: string; // HH:mm
    endTime: string; // HH:mm
  }>;
}

export interface CampaignBudget {
  startDate: string;
  endDate: string;
  totalBudget: number;
}

export interface EstimateResponse {
  estimatedPlays: {
    min: number;
    max: number;
  };
  estimatedImpressions: {
    min: number;
    max: number;
  };
  estimatedCost: number;
}

