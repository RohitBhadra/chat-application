import React from 'react';
import { Input } from 'antd';

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
}

export const ConnectionInput: React.FC<Props> = ({
  value,
  onChange,
  placeholder = 'Enter connection ID',
  label = 'Partner Connection ID',
}) => {
  return (
    <div>
      <label style={{ display: 'block', fontWeight: 500, marginBottom: 6 }}>
        <span data-testid="txt__connection-input-label">{label}</span>
      </label>
      <Input
        data-testid="txt__connection-id-input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        size="large"
      />
    </div>
  );
};
