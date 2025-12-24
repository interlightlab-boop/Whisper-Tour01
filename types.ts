export enum AppMode {
  SELECTION = 'SELECTION',
  GUIDE = 'GUIDE',
  TOURIST = 'TOURIST'
}

export enum ConnectionStatus {
  DISCONNECTED = 'disconnected',
  CONNECTING = 'connecting',
  CONNECTED = 'connected',
  RECONNECTING = 'reconnecting',
  ERROR = 'error'
}

export interface PeerError {
  type: string;
  message: string;
}

export interface PeerServerConfig {
  useCustom: boolean;
  host: string;
  port: number;
  path: string;
  secure: boolean;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string; // '가이드' or '여행객 123'
  text: string;
  timestamp: number;
  isGuide: boolean;
}

export const STORAGE_KEYS = {
  CONFIG: 'wt_server_config',
  SESSION: 'wt_last_session'
};