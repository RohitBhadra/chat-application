import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Layout,
  Card,
  Button,
  Input,
  Space,
  Alert,
  Typography,
  Divider,
  message as antMessage,
} from 'antd';
import { CopyOutlined } from '@ant-design/icons';
import { v4 as uuidv4 } from 'uuid';
import { ConnectionInput } from '../components/ConnectionInput';
import { useSocket } from '../hooks/useSocket';
import { ChatLocationState, InviteStatus } from '../types';

const { Content } = Layout;
const { Title, Text, Paragraph } = Typography;

// One stable connection ID per browser session (module-level so it survives re-renders)
const SESSION_CONNECTION_ID = uuidv4();

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState('');
  const [targetConnectionId, setTargetConnectionId] = useState('');
  const [inviteStatus, setInviteStatus] = useState<InviteStatus>('idle');
  const [inviterConnectionId, setInviterConnectionId] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const connectionId = SESSION_CONNECTION_ID;

  const handleChatStarted = useCallback(
    (partnerConnectionId: string) => {
      const state: ChatLocationState = { connectionId, partnerConnectionId };
      navigate('/chat', { state });
    },
    [connectionId, navigate],
  );

  const { sendInvite, acceptInvite, declineInvite } = useSocket(connectionId, {
    onInviteReceived: (inviterId) => {
      setInviterConnectionId(inviterId);
      setInviteStatus('invited');
    },
    onInviteError: (reason) => {
      setErrorMessage(reason);
      setInviteStatus('idle');
    },
    onInviteDeclined: () => {
      setInviteStatus('idle');
      antMessage.info('Your invite was declined.');
    },
    onChatStarted: handleChatStarted,
  });

  const handleStartChat = () => {
    setErrorMessage('');
    if (!targetConnectionId.trim()) {
      setErrorMessage('Please enter a connection ID.');
      return;
    }
    if (targetConnectionId.trim() === connectionId) {
      setErrorMessage('You cannot chat with yourself.');
      return;
    }
    setInviteStatus('waiting');
    sendInvite(targetConnectionId.trim());
  };

  const handleAccept = () => {
    acceptInvite(inviterConnectionId);
  };

  const handleDecline = () => {
    declineInvite(inviterConnectionId);
    setInviteStatus('idle');
    setInviterConnectionId('');
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(connectionId).then(() => {
      antMessage.success('Connection ID copied!');
    });
  };

  return (
    <Layout style={{ minHeight: '100vh', background: '#f5f5f5' }}>
      <Content
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px 16px',
        }}
      >
        <Card
          style={{ width: '100%', maxWidth: 480, borderRadius: 12 }}
          styles={{ body: { padding: '32px 28px' } }}
        >
          <Space direction="vertical" size="large" style={{ width: '100%' }}>
            <div style={{ textAlign: 'center' }}>
              <Title level={2} style={{ marginBottom: 4 }}>
                <span data-testid="txt__app-title">Wave Chat</span>
              </Title>
              <Paragraph type="secondary" style={{ marginBottom: 0 }}>
                <span data-testid="txt__app-subtitle">
                  Connect with someone and start chatting
                </span>
              </Paragraph>
            </div>

            <Divider style={{ margin: '4px 0' }} />

            {/* Your Connection ID */}
            <div>
              <Text strong style={{ display: 'block', marginBottom: 8 }}>
                <span data-testid="txt__your-id-label">Your Connection ID</span>
              </Text>
              <Space.Compact style={{ width: '100%' }}>
                <Input
                  data-testid="txt__your-connection-id"
                  value={connectionId}
                  readOnly
                  style={{ background: '#fafafa', fontFamily: 'monospace', fontSize: 13 }}
                />
                <Button
                  data-testid="txt__copy-id"
                  icon={<CopyOutlined />}
                  onClick={handleCopyId}
                  title="Copy connection ID"
                >
                  Copy
                </Button>
              </Space.Compact>
            </div>

            {/* Optional display name */}
            <div>
              <Text type="secondary" style={{ fontSize: 13, display: 'block', marginBottom: 8 }}>
                <span data-testid="txt__display-name-label">Display name (optional)</span>
              </Text>
              <Input
                data-testid="txt__display-name-input"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Set a display name"
              />
            </div>

            <Divider style={{ margin: '4px 0' }} />

            {/* Invite section */}
            <Space direction="vertical" size="small" style={{ width: '100%' }}>
              <ConnectionInput
                value={targetConnectionId}
                onChange={setTargetConnectionId}
                placeholder="Paste their connection ID here"
              />
              <Button
                data-testid="txt__start-chat-btn"
                type="primary"
                size="large"
                block
                onClick={handleStartChat}
                loading={inviteStatus === 'waiting'}
              >
                {inviteStatus === 'waiting' ? (
                  <span data-testid="txt__waiting-label">Waiting for response...</span>
                ) : (
                  <span data-testid="txt__start-chat-label">Start Chat</span>
                )}
              </Button>
            </Space>

            {/* Error message */}
            {errorMessage && (
              <Alert
                data-testid="txt__error-message"
                message={errorMessage}
                type="error"
                showIcon
                closable
                onClose={() => setErrorMessage('')}
              />
            )}

            {/* Incoming invite */}
            {inviteStatus === 'invited' && (
              <Alert
                data-testid="txt__incoming-invite"
                message={
                  <span>
                    <strong>{inviterConnectionId}</strong> wants to chat with you
                  </span>
                }
                type="info"
                showIcon
                action={
                  <Space>
                    <Button
                      data-testid="txt__accept-btn"
                      type="primary"
                      size="small"
                      onClick={handleAccept}
                    >
                      Accept
                    </Button>
                    <Button
                      data-testid="txt__decline-btn"
                      danger
                      size="small"
                      onClick={handleDecline}
                    >
                      Decline
                    </Button>
                  </Space>
                }
              />
            )}
          </Space>
        </Card>
      </Content>
    </Layout>
  );
};
