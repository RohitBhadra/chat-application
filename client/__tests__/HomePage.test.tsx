import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { HomePage } from '../src/pages/HomePage';

// Mock socket.io-client so no real network connection is attempted
jest.mock('socket.io-client', () => ({
  io: jest.fn(() => ({
    on: jest.fn(),
    emit: jest.fn(),
    disconnect: jest.fn(),
  })),
}));

// Override useNavigate to inspect navigation calls
const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate,
}));

function renderHomePage() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  );
}

describe('HomePage', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  it('renders the connection ID display', () => {
    renderHomePage();
    expect(screen.getByTestId('txt__your-connection-id')).toBeInTheDocument();
  });

  it('renders the copy button', () => {
    renderHomePage();
    expect(screen.getByTestId('txt__copy-id')).toBeInTheDocument();
  });

  it('renders the start chat button', () => {
    renderHomePage();
    expect(screen.getByTestId('txt__start-chat-btn')).toBeInTheDocument();
  });

  it('shows an error when Start Chat is clicked with an empty target ID', () => {
    renderHomePage();
    fireEvent.click(screen.getByTestId('txt__start-chat-btn'));
    expect(screen.getByTestId('txt__error-message')).toBeInTheDocument();
  });

  it('updates display name on change', () => {
    renderHomePage();
    const input = screen.getByTestId('txt__display-name-input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Alice' } });
    expect(input.value).toBe('Alice');
  });

  it('renders the partner connection ID input', () => {
    renderHomePage();
    expect(screen.getByTestId('txt__connection-id-input')).toBeInTheDocument();
  });

  it('renders the app title', () => {
    renderHomePage();
    expect(screen.getByTestId('txt__app-title')).toHaveTextContent('Wave Chat');
  });
});
