export interface Message {
  id: string;
  text: string;
  from: string;
  timestamp: string;
  isSelf: boolean;
}

export interface ChatLocationState {
  connectionId: string;
  partnerConnectionId: string;
}

export type InviteStatus = 'idle' | 'waiting' | 'invited';
