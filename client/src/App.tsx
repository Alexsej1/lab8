import React, { useState } from 'react';
import { client } from './apolloClient';
import { ApolloProvider } from '@apollo/client';
import { AuthProvider, useAuth } from './auth/authContext';
import Messages from './modules/message/Messages';
import { SudokuGame } from './components/SudokuGame/SudokuGame';
import { UserProfile } from './components/Auth/UserProfile';
import { AuthForm } from './components/Auth/AuthForm';
import './App.scss';

const AppContent: React.FC = () => {
  const [showAuthForm, setShowAuthForm] = useState(false);
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div className='app-wrapper'>
      <header className='app-header'>
        <h1>GraphQL Sudoku Online Game</h1>
        <UserProfile onLoginClick={() => setShowAuthForm(true)} />
      </header>
      
      {!isAuthenticated ? (
        <div className='auth-required'>
          <p>Please login or register to play Sudoku</p>
          <button onClick={() => setShowAuthForm(true)} className='auth-button'>
            Login / Register
          </button>
        </div>
      ) : (
        <>
          <SudokuGame />
          <hr />
          <h2>Chat (Original Example)</h2>
          <Messages />
        </>
      )}
      
      {showAuthForm && <AuthForm onClose={() => setShowAuthForm(false)} />}
    </div>
  );
};

const App: React.FC = () => (
  <ApolloProvider client={client}>
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  </ApolloProvider>
); 

export default App;