import React from 'react';
import { Typography } from 'antd';
import { Message } from '../types';

const { Text } = Typography;

interface Props {
  message: Message;
}

export const MessageBubble: React.FC<Props> = ({ message }) => {
  const formattedTime = new Date(message.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      data-testid="txt__message-bubble"
      style={{
        display: 'flex',
        justifyContent: message.isSelf ? 'flex-end' : 'flex-start',
        marginBottom: 8,
      }}
    >
      <div
        style={{
          maxWidth: '70%',
          padding: '8px 12px',
          borderRadius: message.isSelf ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
          backgroundColor: message.isSelf ? '#1677ff' : '#f0f0f0',
          color: message.isSelf ? '#ffffff' : '#000000',
        }}
      >
        <Text
          data-testid="txt__message-text"
          style={{ color: 'inherit', display: 'block', wordBreak: 'break-word' }}
        >
          {message.text}
        </Text>
        <Text
          data-testid="txt__message-time"
          style={{
            fontSize: 11,
            color: message.isSelf ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.4)',
            display: 'block',
            textAlign: 'right',
            marginTop: 2,
          }}
        >
          {formattedTime}
        </Text>
      </div>
    </div>
  );
};
