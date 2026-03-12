import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Layout, Button, Input, Typography, Space, List } from 'antd';
import { SendOutlined, LogoutOutlined } from '@ant-design/icons';
import { v4 as uuidv4 } from 'uuid';
import { MessageBubble } from '../components/MessageBubble';
import { useSocket } from '../hooks/useSocket';
import { Message, ChatLocationState } from '../types';

const { Header, Content, Footer } = Layout;
const { Text } = Typography;

export const ChatPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as ChatLocationState | null;

  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [chatActive, setChatActive] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!state?.connectionId || !state?.partnerConnectionId) {
      navigate('/', { replace: true });
    }
  }, [state, navigate]);

  const connectionId = state?.connectionId ?? '';
  const partnerConnectionId = state?.partnerConnectionId ?? '';

  const handleMessage = useCallback(
    (text: string, from: string, timestamp: string) => {
      const isSelf = from === connectionId;
      setMessages((prev) => [
        ...prev,
        { id: uuidv4(), text, from, timestamp, isSelf },
      ]);
    },
    [connectionId]
  );


  const handleChatEnded = useCallback(() => {
    setChatActive(false);
  }, []);

  const { sendMessage, endChat } = useSocket(connectionId, {
    onMessage: handleMessage,
    onChatEnded: handleChatEnded,
  });

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // const handleSend = () => {
  //   const text = inputText.trim();
  //   if (!text || !chatActive) return;
  //   setMessages((prev) => [
  //     ...prev,
  //     { id: uuidv4(), text, from: connectionId, timestamp: new Date().toISOString(), isSelf: true },
  //   ]);
  //   sendMessage(text);
  //   setInputText('');
  // };

  const handleSend = () => {
    const text = inputText.trim();
    if (!text || !chatActive) return;
    sendMessage(text);   // only emit, don't append locally
    setInputText('');
  };

  const handleLeave = () => {
    endChat();
    navigate('/', { replace: true });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!state?.connectionId) return null;

  return (
    <Layout style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header
        style={{
          background: '#ffffff',
          borderBottom: '1px solid #f0f0f0',
          padding: '0 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexShrink: 0,
          lineHeight: 'normal',
        }}
      >
        <Space>
          <Text strong style={{ fontSize: 18 }}>
            <span data-testid="txt__header-title">Wave Chat</span>
          </Text>
          <Text type="secondary" style={{ fontSize: 13 }}>
            <span data-testid="txt__chat-partner-id">
              Chatting with: {partnerConnectionId.slice(0, 8)}...
            </span>
          </Text>
        </Space>
        <Button
          data-testid="txt__leave-chat-btn"
          danger
          icon={<LogoutOutlined />}
          onClick={handleLeave}
        >
          Leave
        </Button>
      </Header>

      <Content style={{ flex: 1, overflowY: 'auto', padding: '16px', background: '#fafafa' }}>
        {messages.length === 0 && (
          <div style={{ textAlign: 'center', paddingTop: 40 }}>
            <Text type="secondary">
              <span data-testid="txt__empty-chat-hint">
                Say hello! Messages appear here in real time.
              </span>
            </Text>
          </div>
        )}
        <List
          dataSource={messages}
          renderItem={(msg) => <MessageBubble key={msg.id} message={msg} />}
          split={false}
        />
        <div ref={messagesEndRef} />
      </Content>

      <Footer
        style={{
          padding: '12px 16px',
          background: '#ffffff',
          borderTop: '1px solid #f0f0f0',
          flexShrink: 0,
        }}
      >
        {chatActive ? (
          <Space.Compact style={{ width: '100%' }}>
            <Input.TextArea
              data-testid="txt__message-input"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message… (Enter to send, Shift+Enter for new line)"
              autoSize={{ minRows: 1, maxRows: 4 }}
              style={{ flex: 1 }}
            />
            <Button
              data-testid="txt__send-btn"
              type="primary"
              icon={<SendOutlined />}
              onClick={handleSend}
              disabled={!inputText.trim()}
              style={{ height: 'auto', alignSelf: 'flex-end' }}
            >
              Send
            </Button>
          </Space.Compact>
        ) : (
          <div style={{ textAlign: 'center' }}>
            <Text type="secondary">
              <span data-testid="txt__chat-ended-notice">
                Chat has ended.{' '}
                <Link to="/" replace>
                  <span data-testid="txt__return-home-link">Return Home</span>
                </Link>
              </span>
            </Text>
          </div>
        )}
      </Footer>
    </Layout>
  );
};
