import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';

const BACKEND_URL = 'http://localhost:3055';

export interface SocketCallbacks {
  onInviteReceived?: (inviterConnectionId: string) => void;
  onInviteError?: (reason: string) => void;
  onInviteDeclined?: (declinedBy: string) => void;
  onChatStarted?: (partnerConnectionId: string) => void;
  onMessage?: (text: string, from: string, timestamp: string) => void;
  onChatEnded?: (reason: string) => void;
}

export interface SocketActions {
  sendInvite: (targetConnectionId: string) => void;
  acceptInvite: (inviterConnectionId: string) => void;
  declineInvite: (inviterConnectionId: string) => void;
  sendMessage: (text: string) => void;
  endChat: () => void;
}

export function useSocket(connectionId: string, callbacks: SocketCallbacks): SocketActions {
  const socketRef = useRef<Socket | null>(null);
  // Store latest callbacks in a ref to avoid recreating the socket on callback change
  const callbacksRef = useRef<SocketCallbacks>(callbacks);
  callbacksRef.current = callbacks;

  useEffect(() => {
    const socket = io(BACKEND_URL, { autoConnect: true });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('register', { connectionId });
    });

    socket.on('invite_received', ({ inviterConnectionId }: { inviterConnectionId: string }) => {
      callbacksRef.current.onInviteReceived?.(inviterConnectionId);
    });

    socket.on('invite_error', ({ reason }: { reason: string }) => {
      callbacksRef.current.onInviteError?.(reason);
    });

    socket.on('invite_declined', ({ declinedBy }: { declinedBy: string }) => {
      callbacksRef.current.onInviteDeclined?.(declinedBy);
    });

    socket.on('chat_started', ({ partnerConnectionId }: { partnerConnectionId: string }) => {
      callbacksRef.current.onChatStarted?.(partnerConnectionId);
    });

    socket.on(
      'message',
      ({ text, from, timestamp }: { text: string; from: string; timestamp: string }) => {
        callbacksRef.current.onMessage?.(text, from, timestamp);
      },
    );

    socket.on('chat_ended', ({ reason }: { reason: string }) => {
      callbacksRef.current.onChatEnded?.(reason);
    });

    return () => {
      socket.disconnect();
    };
  }, [connectionId]);

  return {
    sendInvite: (targetConnectionId: string) =>
      socketRef.current?.emit('invite', { targetConnectionId }),
    acceptInvite: (inviterConnectionId: string) =>
      socketRef.current?.emit('invite_accepted', { inviterConnectionId }),
    declineInvite: (inviterConnectionId: string) =>
      socketRef.current?.emit('invite_declined', { inviterConnectionId }),
    sendMessage: (text: string) => socketRef.current?.emit('message', { text }),
    endChat: () => socketRef.current?.emit('chat_ended', {}),
  };
}
