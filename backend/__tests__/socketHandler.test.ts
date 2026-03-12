import { createSocketHandler } from '../src/socketHandler';
import { Server } from 'socket.io';

function createMockSocket(socketId: string) {
  const emitSpy = jest.fn();
  const handlers: Record<string, (...args: unknown[]) => void> = {};

  return {
    id: socketId,
    emit: emitSpy,
    on: jest.fn((event: string, handler: (...args: unknown[]) => void) => {
      handlers[event] = handler;
    }),
    trigger: (event: string, ...args: unknown[]) => {
      if (handlers[event]) handlers[event](...args);
    },
    emitSpy,
  };
}

function createMockIo(sockets: Record<string, ReturnType<typeof createMockSocket>>) {
  const toEmitSpy = jest.fn();
  const mockIo = {
    on: jest.fn((event: string, handler: (socket: unknown) => void) => {
      if (event === 'connection') {
        Object.values(sockets).forEach((socket) => handler(socket));
      }
    }),
    to: jest.fn().mockReturnValue({ emit: toEmitSpy }),
    toEmitSpy,
  };
  return mockIo;
}

describe('socketHandler', () => {
  describe('register', () => {
    it('stores the connectionId to socketId mapping', () => {
      const { registerSocketHandlers, connectionRegistry, socketToConnection } =
        createSocketHandler();
      const socket = createMockSocket('socket-1');
      const io = createMockIo({ 'socket-1': socket });

      registerSocketHandlers(io as unknown as Server);
      socket.trigger('register', { connectionId: 'user-abc' });

      expect(connectionRegistry.get('user-abc')).toBe('socket-1');
      expect(socketToConnection.get('socket-1')).toBe('user-abc');
    });

    it('overwrites stale mapping on reconnect', () => {
      const { registerSocketHandlers, connectionRegistry, socketToConnection } =
        createSocketHandler();
      const socket1 = createMockSocket('socket-old');
      const socket2 = createMockSocket('socket-new');
      const io = createMockIo({ 'socket-old': socket1, 'socket-new': socket2 });

      registerSocketHandlers(io as unknown as Server);
      socket1.trigger('register', { connectionId: 'user-abc' });
      socket2.trigger('register', { connectionId: 'user-abc' });

      expect(connectionRegistry.get('user-abc')).toBe('socket-new');
      expect(socketToConnection.has('socket-old')).toBe(false);
    });
  });

  describe('invite', () => {
    it('emits invite_error when target is not registered', () => {
      const { registerSocketHandlers } = createSocketHandler();
      const socket = createMockSocket('socket-1');
      const io = createMockIo({ 'socket-1': socket });

      registerSocketHandlers(io as unknown as Server);
      socket.trigger('register', { connectionId: 'user-a' });
      socket.trigger('invite', { targetConnectionId: 'nonexistent' });

      expect(socket.emitSpy).toHaveBeenCalledWith('invite_error', { reason: 'User not found' });
    });

    it('emits invite_received to the target socket', () => {
      const { registerSocketHandlers } = createSocketHandler();
      const socketA = createMockSocket('socket-a');
      const socketB = createMockSocket('socket-b');
      const io = createMockIo({ 'socket-a': socketA, 'socket-b': socketB });

      registerSocketHandlers(io as unknown as Server);
      socketA.trigger('register', { connectionId: 'user-a' });
      socketB.trigger('register', { connectionId: 'user-b' });
      socketA.trigger('invite', { targetConnectionId: 'user-b' });

      expect(io.to).toHaveBeenCalledWith('socket-b');
      expect(io.toEmitSpy).toHaveBeenCalledWith('invite_received', {
        inviterConnectionId: 'user-a',
      });
    });

    it('emits invite_error when target is already in a chat', () => {
      const { registerSocketHandlers, activeChatPairs } = createSocketHandler();
      const socketA = createMockSocket('socket-a');
      const socketB = createMockSocket('socket-b');
      const io = createMockIo({ 'socket-a': socketA, 'socket-b': socketB });

      registerSocketHandlers(io as unknown as Server);
      socketA.trigger('register', { connectionId: 'user-a' });
      socketB.trigger('register', { connectionId: 'user-b' });
      activeChatPairs.set('user-b', 'user-c');

      socketA.trigger('invite', { targetConnectionId: 'user-b' });

      expect(socketA.emitSpy).toHaveBeenCalledWith('invite_error', {
        reason: 'User is already in a chat',
      });
    });
  });

  describe('message', () => {
    it('relays the message to the active chat partner', () => {
      const { registerSocketHandlers, activeChatPairs } = createSocketHandler();
      const socketA = createMockSocket('socket-a');
      const socketB = createMockSocket('socket-b');
      const io = createMockIo({ 'socket-a': socketA, 'socket-b': socketB });

      registerSocketHandlers(io as unknown as Server);
      socketA.trigger('register', { connectionId: 'user-a' });
      socketB.trigger('register', { connectionId: 'user-b' });
      activeChatPairs.set('user-a', 'user-b');
      activeChatPairs.set('user-b', 'user-a');

      socketA.trigger('message', { text: 'Hello!' });

      expect(io.to).toHaveBeenCalledWith('socket-b');
      expect(io.toEmitSpy).toHaveBeenCalledWith(
        'message',
        expect.objectContaining({ text: 'Hello!', from: 'user-a' }),
      );
    });
  });

  describe('chat_ended', () => {
    it('notifies the partner and cleans up active pairs', () => {
      const { registerSocketHandlers, activeChatPairs } = createSocketHandler();
      const socketA = createMockSocket('socket-a');
      const socketB = createMockSocket('socket-b');
      const io = createMockIo({ 'socket-a': socketA, 'socket-b': socketB });

      registerSocketHandlers(io as unknown as Server);
      socketA.trigger('register', { connectionId: 'user-a' });
      socketB.trigger('register', { connectionId: 'user-b' });
      activeChatPairs.set('user-a', 'user-b');
      activeChatPairs.set('user-b', 'user-a');

      socketA.trigger('chat_ended', {});

      expect(io.to).toHaveBeenCalledWith('socket-b');
      expect(io.toEmitSpy).toHaveBeenCalledWith('chat_ended', { reason: 'user_left' });
      expect(activeChatPairs.has('user-a')).toBe(false);
      expect(activeChatPairs.has('user-b')).toBe(false);
    });
  });

  describe('disconnect', () => {
    it('cleans up registry and notifies partner', () => {
      const { registerSocketHandlers, connectionRegistry, socketToConnection, activeChatPairs } =
        createSocketHandler();
      const socketA = createMockSocket('socket-a');
      const socketB = createMockSocket('socket-b');
      const io = createMockIo({ 'socket-a': socketA, 'socket-b': socketB });

      registerSocketHandlers(io as unknown as Server);
      socketA.trigger('register', { connectionId: 'user-a' });
      socketB.trigger('register', { connectionId: 'user-b' });
      activeChatPairs.set('user-a', 'user-b');
      activeChatPairs.set('user-b', 'user-a');

      socketA.trigger('disconnect');

      expect(connectionRegistry.has('user-a')).toBe(false);
      expect(socketToConnection.has('socket-a')).toBe(false);
      expect(activeChatPairs.has('user-a')).toBe(false);
      expect(activeChatPairs.has('user-b')).toBe(false);
      expect(io.toEmitSpy).toHaveBeenCalledWith('chat_ended', { reason: 'disconnected' });
    });
  });
});
