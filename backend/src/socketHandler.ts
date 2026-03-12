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

export function createSocketHandler(): SocketHandlerContext {
    const connectionRegistry = new Map<string, string>();
    const socketToConnection = new Map<string, string>();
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
            // Register
            socket.on('register', ({ connectionId }) => {
                const oldSocketId = connectionRegistry.get(connectionId);
                if (oldSocketId && oldSocketId !== socket.id) {
                    socketToConnection.delete(oldSocketId);
                }

                connectionRegistry.set(connectionId, socket.id);
                socketToConnection.set(socket.id, connectionId);

                // Repair active chat pair if it existed
                const partnerConnectionId = activeChatPairs.get(connectionId);
                if (partnerConnectionId) {
                    activeChatPairs.set(connectionId, partnerConnectionId);
                    activeChatPairs.set(partnerConnectionId, connectionId);

                    // Notify partner that this user reconnected
                    const partnerSocketId = connectionRegistry.get(partnerConnectionId);
                    if (partnerSocketId) {
                        io.to(partnerSocketId).emit('partner_reconnected', { connectionId });
                    }
                }

                socket.emit('registered', { connectionId });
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
                console.log('Invite accepted by', accepterConnectionId, 'for inviter', inviterConnectionId);
                activeChatPairs.set(accepterConnectionId, inviterConnectionId);
                activeChatPairs.set(inviterConnectionId, accepterConnectionId);
                console.log('Chat started between', accepterConnectionId, 'and', inviterConnectionId);

                socket.emit('chat_started', { partnerConnectionId: inviterConnectionId });
                io.to(inviterSocketId).emit('chat_started', { partnerConnectionId: accepterConnectionId });
            });

            socket.on('invite_declined', ({ inviterConnectionId }) => {
                const inviterSocketId = connectionRegistry.get(inviterConnectionId);
                if (inviterSocketId) {
                    io.to(inviterSocketId).emit('invite_declined', {
                        declinedBy: socketToConnection.get(socket.id),
                    });
                }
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

                const payload = {
                    text,
                    from: senderConnectionId,
                    timestamp: new Date().toISOString(),
                };

                // Send to partner
                io.to(partnerSocketId).emit('message', payload);
                // Echo back to sender
                socket.emit('message', payload);
            });

            socket.on('chat_ended', () => {
                const connectionId = socketToConnection.get(socket.id);
                if (!connectionId) return;
                notifyPartnerAndCleanup(io, connectionId, 'user_left');
            });
            
            // to see the chat we can comment the disconnet part
            socket.on('disconnect', () => {
                const connectionId = socketToConnection.get(socket.id);
                if (!connectionId) return;

                // Remove socket mapping only
                socketToConnection.delete(socket.id);

                // Keep connectionRegistry and activeChatPairs intact
                console.log('Socket disconnected, waiting for reconnect:', connectionId);
            });


        });
    }

    return { registerSocketHandlers, connectionRegistry, socketToConnection, activeChatPairs };
}
