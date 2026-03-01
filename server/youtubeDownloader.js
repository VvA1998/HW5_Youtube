/**
 * Fetches YouTube channel video metadata (and transcripts when available).
 * Uses YouTube Data API v3 + youtube-transcript. Requires YOUTUBE_API_KEY in env.
 */

const { google } = require('googleapis');

const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || process.env.REACT_APP_YOUTUBE_API_KEY;

/**
 * Parse channel URL to get either channel ID or handle for API.
 * @param {string} channelUrl - e.g. https://www.youtube.com/@veritasium or .../channel/UC...
 * @returns {{ channelId?: string, forHandle?: string }}
 */
function parseChannelUrl(channelUrl) {
  const trimmed = String(channelUrl).trim();
  try {
    const url = new URL(trimmed);
    const pathname = url.pathname.replace(/\/$/, '');
    // /channel/UCxxxxx
    const channelMatch = pathname.match(/\/channel\/([^/]+)/);
    if (channelMatch) return { channelId: channelMatch[1] };
    // /@handle
    const handleMatch = pathname.match(/\/@([^/]+)/);
    if (handleMatch) return { forHandle: handleMatch[1] };
    // /c/Name - not directly supported; could try search
    const cMatch = pathname.match(/\/c\/([^/]+)/);
    if (cMatch) return { forHandle: cMatch[1] };
  } catch (_) {}
  return {};
}

/**
 * Get channel ID and uploads playlist ID from URL.
 */
async function getChannelUploadsPlaylistId(channelUrl) {
  if (!YOUTUBE_API_KEY) {
    throw new Error('YOUTUBE_API_KEY (or REACT_APP_YOUTUBE_API_KEY) is required for YouTube download.');
  }
  const youtube = google.youtube({ version: 'v3', auth: YOUTUBE_API_KEY });
  const { channelId, forHandle } = parseChannelUrl(channelUrl);
  if (!channelId && !forHandle) {
    throw new Error('Invalid channel URL. Use a URL like https://www.youtube.com/@handle or https://www.youtube.com/channel/UC...');
  }

  const params = { part: 'contentDetails' };
  if (channelId) params.id = channelId;
  else params.forHandle = forHandle;

  const res = await youtube.channels.list(params);
  const channel = res.data?.items?.[0];
  if (!channel) {
    throw new Error('Channel not found. Check the URL or API key.');
  }
  const uploadsId = channel.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsId) throw new Error('Could not get uploads playlist for this channel.');
  return { channelId: channel.id, uploadsId };
}

/**
 * Fetch video IDs from the channel's uploads playlist (up to maxVideos).
 */
async function getVideoIdsFromPlaylist(youtube, playlistId, maxVideos) {
  const videoIds = [];
  let pageToken;
  while (videoIds.length < maxVideos) {
    const res = await youtube.playlistItems.list({
      part: 'contentDetails',
      playlistId,
      maxResults: Math.min(50, maxVideos - videoIds.length),
      pageToken: pageToken || undefined,
    });
    const items = res.data?.items || [];
    for (const item of items) {
      const vid = item.contentDetails?.videoId;
      if (vid) videoIds.push(vid);
    }
    pageToken = res.data?.nextPageToken;
    if (!pageToken || items.length === 0) break;
  }
  return videoIds.slice(0, maxVideos);
}

/**
 * Fetch transcript for a video (if available). Returns null on failure.
 */
async function fetchTranscript(videoId) {
  try {
    const mod = await import('youtube-transcript');
    const YoutubeTranscript = mod.default?.YoutubeTranscript ?? mod.YoutubeTranscript;
    if (!YoutubeTranscript?.fetchTranscript) return null;
    const chunks = await YoutubeTranscript.fetchTranscript(videoId);
    if (Array.isArray(chunks) && chunks.length > 0) {
      return chunks.map((c) => c.text).join(' ');
    }
  } catch (_) {}
  return null;
}

/**
 * Fetch metadata for up to maxVideos from the given channel URL.
 * Returns array of { title, description, transcript, duration, release_date, view_count, like_count, comment_count, video_url, thumbnail_url }.
 */
async function fetchChannelVideos(channelUrl, maxVideos) {
  const youtube = google.youtube({ version: 'v3', auth: YOUTUBE_API_KEY });
  const { uploadsId } = await getChannelUploadsPlaylistId(channelUrl);
  const videoIds = await getVideoIdsFromPlaylist(youtube, uploadsId, maxVideos);
  if (videoIds.length === 0) return [];

  const videos = [];
  const baseUrl = 'https://www.youtube.com/watch?v=';

  for (let i = 0; i < videoIds.length; i += 50) {
    const batch = videoIds.slice(i, i + 50);
    const res = await youtube.videos.list({
      part: 'snippet,contentDetails,statistics',
      id: batch.join(','),
    });
    const items = res.data?.items || [];
    for (const v of items) {
      const sid = v.snippet || {};
      const stat = v.statistics || {};
      const thumb = sid.thumbnails?.high || sid.thumbnails?.medium || sid.thumbnails?.default;
      videos.push({
        title: sid.title || '',
        description: sid.description || '',
        transcript: null,
        duration: v.contentDetails?.duration || null,
        release_date: sid.publishedAt || null,
        view_count: stat.viewCount ? Number(stat.viewCount) : null,
        like_count: stat.likeCount ? Number(stat.likeCount) : null,
        comment_count: stat.commentCount ? Number(stat.commentCount) : null,
        video_url: baseUrl + v.id,
        thumbnail_url: thumb?.url || null,
        video_id: v.id,
      });
    }
  }

  for (const video of videos) {
    video.transcript = await fetchTranscript(video.video_id);
  }

  return videos;
}

module.exports = { fetchChannelVideos, parseChannelUrl };
