import { useEffect, useRef } from "react";
import { io, Socket } from "socket.io-client";

// import { io, Socket } from 'socket.io-client';
const BACKEND_URL = 'http://localhost:3055';


import { useSharedSocket } from '../pages/SocketProvider';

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


// export interface SocketCallbacks {
//   onInviteReceived?: (inviterConnectionId: string) => void;
//   onInviteError?: (reason: string) => void;
//   onInviteDeclined?: (declinedBy: string) => void;
//   onChatStarted?: (partnerConnectionId: string) => void;
//   onMessage?: (text: string, from: string, timestamp: string, isSelf: boolean) => void;
//   onChatEnded?: (reason: string) => void;
// }

// export interface SocketActions {
//   sendInvite: (targetConnectionId: string) => void;
//   acceptInvite: (inviterConnectionId: string) => void;
//   declineInvite: (inviterConnectionId: string) => void;
//   sendMessage: (text: string) => void;
//   endChat: () => void;
// }

// export function useSocket(connectionId: string, callbacks: SocketCallbacks): SocketActions {
//   const socket = useSharedSocket();
//   const callbacksRef = useRef<SocketCallbacks>(callbacks);
//   callbacksRef.current = callbacks;

//   useEffect(() => {
//     if (!socket) return;

//     socket.emit('register', { connectionId });

//     socket.on('invite_received', ({ inviterConnectionId }) => {
//       callbacksRef.current.onInviteReceived?.(inviterConnectionId);
//     });

//     socket.on('invite_error', ({ reason }) => {
//       callbacksRef.current.onInviteError?.(reason);
//     });

//     socket.on('invite_declined', ({ declinedBy }) => {
//       callbacksRef.current.onInviteDeclined?.(declinedBy);
//     });

//     socket.on('chat_started', ({ partnerConnectionId }) => {
//       callbacksRef.current.onChatStarted?.(partnerConnectionId);
//     });

//     socket.on('partner_reconnected', ({ connectionId }) => {
//       console.log('Partner reconnected:', connectionId);
//     });

//     socket.on('message', ({ text, from, timestamp }) => {
//       const isSelf = from === connectionId;
//       callbacksRef.current.onMessage?.(text, from, timestamp, isSelf);
//     });

//     socket.on('chat_ended', ({ reason }) => {
//       callbacksRef.current.onChatEnded?.(reason);
//     });

//     return () => {
//       // Don’t disconnect here — keep socket alive
//       socket.off();
//     };
//   }, [connectionId, socket]);

//   return {
//     sendInvite: (targetConnectionId: string) =>
//       socket?.emit('invite', { targetConnectionId }),
//     acceptInvite: (inviterConnectionId: string) =>
//       socket?.emit('invite_accepted', { inviterConnectionId }),
//     declineInvite: (inviterConnectionId: string) =>
//       socket?.emit('invite_declined', { inviterConnectionId }),
//     sendMessage: (text: string) => socket?.emit('message', { text }),
//     endChat: () => socket?.emit('chat_ended'),
//   };
// }

