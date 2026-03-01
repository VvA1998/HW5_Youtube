import { useState } from 'react';
import './YoutubeDownload.css';

const DEFAULT_MAX_VIDEOS = 10;
const MAX_VIDEOS_LIMIT = 100;

export default function YoutubeDownload() {
  const [channelUrl, setChannelUrl] = useState('');
  const [maxVideos, setMaxVideos] = useState(DEFAULT_MAX_VIDEOS);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [videos, setVideos] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    setError('');
    setVideos(null);
    setProgress(0);
    setLoading(true);

    let cancelled = false;
    const progressInterval = setInterval(() => {
      if (cancelled) return;
      setProgress((p) => (p < 90 ? p + Math.random() * 8 + 2 : 90));
    }, 500);

    try {
      const url = channelUrl.trim();
      if (!url) {
        setError('Please enter a channel URL.');
        cancelled = true;
        return;
      }

      const capped = Math.max(1, Math.min(MAX_VIDEOS_LIMIT, Number(maxVideos) || DEFAULT_MAX_VIDEOS));
      setMaxVideos(capped);

      const API = process.env.REACT_APP_API_URL || '';
      const res = await fetch(`${API}/api/youtube/download`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelUrl: url, maxVideos: capped }),
      });

      const text = await res.text();
      if (cancelled) return;
      if (!res.ok) {
        let errMsg = text;
        try {
          const j = JSON.parse(text);
          errMsg = j.error || text;
        } catch {}
        throw new Error(errMsg);
      }

      const data = text ? JSON.parse(text) : {};
      const videoList = Array.isArray(data.videos) ? data.videos : [];
      setVideos(videoList);
      setProgress(100);
    } catch (err) {
      if (!cancelled) {
        setError(err.message || 'Download failed.');
        setProgress(0);
      }
    } finally {
      clearInterval(progressInterval);
      cancelled = true;
      setLoading(false);
    }
  };

  const handleDownloadJson = () => {
    if (!videos || !videos.length) return;
    const blob = new Blob([JSON.stringify({ videos }, null, 2)], {
      type: 'application/json',
    });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'youtube_channel_data.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="youtube-download">
      <div className="youtube-download-card">
        <h1 className="youtube-download-title">YouTube Channel Download</h1>
        <p className="youtube-download-subtitle">Fetch metadata for channel videos (title, description, transcript, stats).</p>

        <div className="youtube-download-form">
          <input
            type="url"
            placeholder="Channel URL (e.g. https://www.youtube.com/@veritasium)"
            value={channelUrl}
            onChange={(e) => setChannelUrl(e.target.value)}
            disabled={loading}
            className="youtube-input"
          />
          <div className="youtube-row">
            <label className="youtube-label">
              Max videos
              <input
                type="number"
                min={1}
                max={MAX_VIDEOS_LIMIT}
                value={maxVideos}
                onChange={(e) => setMaxVideos(e.target.value)}
                disabled={loading}
                className="youtube-input number"
              />
            </label>
            <span className="youtube-hint">(default 10, max 100)</span>
          </div>
          <button
            type="button"
            onClick={handleDownload}
            disabled={loading}
            className="youtube-download-btn"
          >
            {loading ? 'Downloading…' : 'Download'}
          </button>
        </div>

        {error && (
          <p className="youtube-error" role="alert">
            {error}
          </p>
        )}

        <div className="youtube-progress-wrap">
          <div className="youtube-progress-bar">
            <div
              className="youtube-progress-fill"
              style={{ width: `${progress}%` }}
            />
          </div>
          <span className="youtube-progress-label">{progress}%</span>
        </div>

        {videos && videos.length > 0 && (
          <div className="youtube-results">
            <p className="youtube-results-count">
              Fetched {videos.length} video{videos.length !== 1 ? 's' : ''}.
            </p>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="youtube-download-json-btn"
            >
              Download JSON
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
