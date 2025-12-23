import React from 'react';
import { useAuth } from '../../auth/authContext';
import './UserProfile.scss';

interface UserProfileProps {
  onLoginClick: () => void;
}

export const UserProfile: React.FC<UserProfileProps> = ({ onLoginClick }) => {
  const { user, isAuthenticated, logout } = useAuth();

  if (!isAuthenticated) {
    return (
      <button className="login-button" onClick={onLoginClick}>
        Login / Register
      </button>
    );
  }

  return (
    <div className="user-profile">
      <span className="welcome-message">Welcome, {user?.username}!</span>
      <button className="logout-button" onClick={logout}>
        Logout
      </button>
    </div>
  );
};