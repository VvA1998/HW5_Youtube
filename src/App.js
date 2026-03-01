import { useState } from 'react';
import Auth from './components/Auth';
import Chat from './components/Chat';
import YoutubeDownload from './components/YoutubeDownload';
import './App.css';

const TABS = [
  { id: 'chat', label: 'Chat' },
  { id: 'youtube', label: 'YouTube Channel Download' },
];

function App() {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem('chatapp_user');
      if (!stored) return null;
      const parsed = JSON.parse(stored);
      // Support legacy: stored value was just the username string
      if (typeof parsed === 'string') {
        return { username: parsed, firstName: '', lastName: '' };
      }
      return parsed;
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState('chat');

  const handleLogin = (profile) => {
    const payload = {
      username: profile.username,
      firstName: profile.firstName ?? '',
      lastName: profile.lastName ?? '',
    };
    localStorage.setItem('chatapp_user', JSON.stringify(payload));
    setUser(payload);
  };

  const handleLogout = () => {
    localStorage.removeItem('chatapp_user');
    setUser(null);
  };

  if (user) {
    return (
      <div className="App app-with-tabs">
        <nav className="app-tabs">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`app-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
          <button type="button" className="app-tab logout" onClick={handleLogout}>
            Log out
          </button>
        </nav>
        {activeTab === 'chat' ? (
          <Chat
            username={user.username}
            firstName={user.firstName ?? ''}
            lastName={user.lastName ?? ''}
            onLogout={handleLogout}
          />
        ) : (
          <YoutubeDownload />
        )}
      </div>
    );
  }
  return <Auth onLogin={handleLogin} />;
}

export default App;
