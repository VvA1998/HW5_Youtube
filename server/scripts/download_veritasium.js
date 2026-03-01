/**
 * Fetches 10 videos from the Veritasium YouTube channel and saves the result
 * to public/veritasium_channel_data.json.
 *
 * Run from project root: node server/scripts/download_veritasium.js
 * Requires YOUTUBE_API_KEY (or REACT_APP_YOUTUBE_API_KEY) in .env.
 */

const path = require('path');
const fs = require('fs');

require('dotenv').config({ path: path.join(__dirname, '../../.env') });

const { fetchChannelVideos } = require('../youtubeDownloader');

const CHANNEL_URL = 'https://www.youtube.com/@veritasium';
const MAX_VIDEOS = 10;
const OUTPUT_PATH = path.join(__dirname, '../../public/veritasium_channel_data.json');

async function main() {
  console.log('Fetching %d videos from %s...', MAX_VIDEOS, CHANNEL_URL);
  const videos = await fetchChannelVideos(CHANNEL_URL, MAX_VIDEOS);
  const output = { videos };
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2), 'utf8');
  console.log('Saved %d videos to %s', videos.length, OUTPUT_PATH);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
