import { Server, Socket } from 'socket.io';

interface RegisterPayload {
  connectionId: string;
}

interface InvitePayload {
  targetConnectionId: string;
}

interface InviteResponsePayload {
  inviterConnectionId: string;
}

interface MessagePayload {
  text: string;
}

export interface SocketHandlerContext {
  registerSocketHandlers: (io: Server) => void;
  connectionRegistry: Map<string, string>;
  socketToConnection: Map<string, string>;
  activeChatPairs: Map<string, string>;
}

/**
 * Factory that returns a fresh socket handler context with isolated state.
 * The factory pattern allows each test to get clean state without module-level side effects.
 */
export function createSocketHandler(): SocketHandlerContext {
  // Maps user-chosen connectionId → socket.id
  const connectionRegistry = new Map<string, string>();
  // Maps socket.id → connectionId (reverse lookup for disconnect handling)
  const socketToConnection = new Map<string, string>();
  // Maps connectionId → partnerConnectionId for active chat pairs (bidirectional)
  const activeChatPairs = new Map<string, string>();

  function notifyPartnerAndCleanup(
    io: Server,
    connectionId: string,
    reason: 'user_left' | 'disconnected',
  ): void {
    const partnerConnectionId = activeChatPairs.get(connectionId);
    if (!partnerConnectionId) return;

    const partnerSocketId = connectionRegistry.get(partnerConnectionId);
    if (partnerSocketId) {
      io.to(partnerSocketId).emit('chat_ended', { reason });
    }

    activeChatPairs.delete(connectionId);
    activeChatPairs.delete(partnerConnectionId);
  }

  function registerSocketHandlers(io: Server): void {
    io.on('connection', (socket: Socket) => {
      socket.on('register', ({ connectionId }: RegisterPayload) => {
        // Remove stale entry for this connectionId (reconnect scenario)
        const oldSocketId = connectionRegistry.get(connectionId);
        if (oldSocketId && oldSocketId !== socket.id) {
          socketToConnection.delete(oldSocketId);
        }
        connectionRegistry.set(connectionId, socket.id);
        socketToConnection.set(socket.id, connectionId);
      });

      socket.on('invite', ({ targetConnectionId }: InvitePayload) => {
        const senderConnectionId = socketToConnection.get(socket.id);
        if (!senderConnectionId) return;

        if (activeChatPairs.has(senderConnectionId)) {
          socket.emit('invite_error', { reason: 'You are already in a chat' });
          return;
        }

        const targetSocketId = connectionRegistry.get(targetConnectionId);
        if (!targetSocketId) {
          socket.emit('invite_error', { reason: 'User not found' });
          return;
        }

        if (activeChatPairs.has(targetConnectionId)) {
          socket.emit('invite_error', { reason: 'User is already in a chat' });
          return;
        }

        io.to(targetSocketId).emit('invite_received', { inviterConnectionId: senderConnectionId });
      });

      socket.on('invite_accepted', ({ inviterConnectionId }: InviteResponsePayload) => {
        const accepterConnectionId = socketToConnection.get(socket.id);
        if (!accepterConnectionId) return;

        const inviterSocketId = connectionRegistry.get(inviterConnectionId);
        if (!inviterSocketId) {
          socket.emit('invite_error', { reason: 'Inviter is no longer connected' });
          return;
        }

        activeChatPairs.set(accepterConnectionId, inviterConnectionId);
        activeChatPairs.set(inviterConnectionId, accepterConnectionId);

        socket.emit('chat_started', { partnerConnectionId: inviterConnectionId });
        io.to(inviterSocketId).emit('chat_started', { partnerConnectionId: accepterConnectionId });
      });

      socket.on('message', ({ text }: MessagePayload) => {
        const senderConnectionId = socketToConnection.get(socket.id);
        if (!senderConnectionId) return;

        const partnerConnectionId = activeChatPairs.get(senderConnectionId);
        if (!partnerConnectionId) {
          socket.emit('message_error', { reason: 'No active chat partner' });
          return;
        }

        const partnerSocketId = connectionRegistry.get(partnerConnectionId);
        if (!partnerSocketId) return;

        io.to(partnerSocketId).emit('message', {
          text,
          from: senderConnectionId,
          timestamp: new Date().toISOString(),
        });
      });

      socket.on('chat_ended', () => {
        const connectionId = socketToConnection.get(socket.id);
        if (!connectionId) return;
        notifyPartnerAndCleanup(io, connectionId, 'user_left');
      });

      socket.on('disconnect', () => {
        const connectionId = socketToConnection.get(socket.id);
        if (!connectionId) return;
        notifyPartnerAndCleanup(io, connectionId, 'disconnected');
        connectionRegistry.delete(connectionId);
        socketToConnection.delete(socket.id);
      });
    });
  }

  return { registerSocketHandlers, connectionRegistry, socketToConnection, activeChatPairs };
}
