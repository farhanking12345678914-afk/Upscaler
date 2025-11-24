export enum UpscaleFactor {
  X2 = '2x',
  X4 = '4x',
  X8 = '8x', // Targets 4K/8K logic
}

export enum OutputFormat {
  PNG = 'image/png',
  JPEG = 'image/jpeg',
  WEBP = 'image/webp',
}

export enum JobStatus {
  PENDING = 'PENDING',
  PRE_PROCESSING = 'PRE_PROCESSING',
  AI_PROCESSING = 'AI_PROCESSING',
  POST_PROCESSING = 'POST_PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export interface ProcessingLog {
  timestamp: number;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
}

export interface ImageJob {
  id: string;
  file: File;
  previewUrl: string;
  originalWidth: number;
  originalHeight: number;
  targetWidth?: number;
  targetHeight?: number;
  status: JobStatus;
  resultUrl?: string;
  logs: ProcessingLog[];
  error?: string;
  settings: {
    factor: UpscaleFactor;
    enhanceFaces: boolean;
    fixNoise: boolean;
    format: OutputFormat;
  };
}

export interface AppState {
  jobs: ImageJob[];
  isProcessing: boolean;
  apiKeySet: boolean;
}