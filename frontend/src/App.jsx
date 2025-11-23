import React, { useState, useEffect } from 'react';
import { Routes, Route, Link, Navigate } from 'react-router-dom';
import FileUpload from './components/FileUpload';
import ChatInterface from './components/ChatInterface';
import AdminDashboard from './components/AdminDashboard';
import './index.css';

function App() {
  const [currentFile, setCurrentFile] = useState(null);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkUser();
  }, []);

  const checkUser = async () => {
    try {
      const response = await fetch('http://localhost:8000/user');
      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
      }
    } catch (err) {
      console.error("Failed to fetch user", err);
    } finally {
      setLoading(false);
    }
  };

  const handleUploadSuccess = (filename) => {
    setCurrentFile(filename);
  };

  const handleLogin = () => {
    window.location.href = 'http://localhost:8000/login';
  };

  const handleLogout = async () => {
    await fetch('http://localhost:8000/logout');
    setUser(null);
    window.location.href = '/';
  };

  if (loading) return <div className="spinner"></div>;

  return (
    <div className="app-container">
      <header className="app-header">
        <Link to="/" style={{ textDecoration: 'none' }}>
          <h1>PDF Chatbot</h1>
        </Link>
        <nav className="nav-links">
          {user ? (
            <>
              <span className="user-email">{user.email}</span>
              {user.email === 'udaysagarrm@gmail.com' && (
                <Link to="/admin" className="nav-link">Admin</Link>
              )}
              <button onClick={handleLogout} className="btn-text">Logout</button>
            </>
          ) : (
            <button onClick={handleLogin} className="btn-primary small">Login with Google</button>
          )}
        </nav>
      </header>

      <main className="app-main">
        <Routes>
          <Route path="/" element={
            !currentFile ? (
              <div className="hero-section">
                <h2>Chat with your documents</h2>
                <p>Upload a PDF to get started</p>
                <FileUpload onUploadSuccess={handleUploadSuccess} />
              </div>
            ) : (
              <div className="chat-section">
                <button className="back-btn" onClick={() => setCurrentFile(null)}>← Upload another file</button>
                <ChatInterface filename={currentFile} />
              </div>
            )
          } />
          <Route path="/admin" element={<AdminDashboard user={user} />} />
        </Routes>
      </main>
    </div>
  );
}

export default App;
