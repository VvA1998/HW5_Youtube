/**
 * Chat tools for YouTube channel JSON data.
 * Required tool names: generateImage, plot_metric_vs_time, play_video, compute_stats_json.
 */

export const YOUTUBE_TOOL_DECLARATIONS = [
  {
    name: 'generateImage',
    description:
      'Generate a new image from a text prompt and the anchor/reference image the user dragged into the chat. Use when the user asks to create, generate, or make an image based on their description and the attached image.',
    parameters: {
      type: 'OBJECT',
      properties: {
        prompt: {
          type: 'STRING',
          description: 'Description of the image to generate (e.g. "make it look like a watercolor painting", "add a sunset background").',
        },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'plot_metric_vs_time',
    description:
      'Plot a numeric field (view_count, like_count, comment_count, etc.) vs time (release_date) for the channel videos. Use when the user asks to plot, graph, or show how a metric changes over time.',
    parameters: {
      type: 'OBJECT',
      properties: {
        metric_field: {
          type: 'STRING',
          description: 'Exact field name from the channel JSON, e.g. "view_count", "like_count", "comment_count".',
        },
      },
      required: ['metric_field'],
    },
  },
  {
    name: 'play_video',
    description:
      'Show a clickable video card (title + thumbnail) that opens the video on YouTube in a new tab. User can specify by title (e.g. "asbestos"), ordinal ("first", "second", "1"), or "most viewed".',
    parameters: {
      type: 'OBJECT',
      properties: {
        selector: {
          type: 'STRING',
          description:
            'How to pick the video: a title substring (e.g. "asbestos"), ordinal like "first", "second", "1", "2", or "most viewed" for highest view_count.',
        },
      },
      required: ['selector'],
    },
  },
  {
    name: 'compute_stats_json',
    description:
      'Compute mean, median, std, min, and max for a numeric field in the channel JSON (e.g. view_count, like_count, comment_count). Use when the user asks for statistics, average, or distribution of a numeric column.',
    parameters: {
      type: 'OBJECT',
      properties: {
        field: {
          type: 'STRING',
          description: 'Exact numeric field name, e.g. "view_count", "like_count", "comment_count".',
        },
      },
      required: ['field'],
    },
  },
];

function getVideos(channelData) {
  if (!channelData) return [];
  if (Array.isArray(channelData.videos)) return channelData.videos;
  if (Array.isArray(channelData)) return channelData;
  return [];
}

function parseReleaseDate(v) {
  if (!v) return null;
  const d = new Date(v);
  return isNaN(d.getTime()) ? null : d;
}

function resolveNumericField(videos, fieldName) {
  if (!videos.length) return fieldName;
  const first = videos[0];
  const keys = Object.keys(first);
  if (keys.includes(fieldName)) return fieldName;
  const norm = (s) => String(s).toLowerCase().replace(/[\s_-]+/g, '');
  const target = norm(fieldName);
  return keys.find((k) => norm(k) === target) || fieldName;
}

// Parse ISO 8601 duration (e.g. PT5M30S) to seconds
function parseDurationSeconds(val) {
  if (val == null) return NaN;
  if (typeof val === 'number' && !isNaN(val)) return val;
  const s = String(val);
  const match = s.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/i);
  if (!match) return parseFloat(val);
  const [, h, m, sec] = match;
  return (parseInt(h, 10) || 0) * 3600 + (parseInt(m, 10) || 0) * 60 + (parseInt(sec, 10) || 0);
}

/**
 * Execute a YouTube tool. For generateImage, anchorImage is { data, mimeType } (base64).
 * Returns result object; for UI special types use _chartType: 'play_video' | 'metric_vs_time' | 'generated_image'.
 */
export async function executeYoutubeTool(toolName, args, channelData, anchorImage, fetchGeneratedImage) {
  const videos = getVideos(channelData);

  switch (toolName) {
    case 'compute_stats_json': {
      const field = args?.field ?? 'view_count';
      const resolved = resolveNumericField(videos, field);
      const parseNum = (v, val) => {
        if (val == null) return NaN;
        if (typeof val === 'number' && !isNaN(val)) return val;
        if (resolved.toLowerCase() === 'duration') return parseDurationSeconds(val);
        return parseFloat(val);
      };
      const values = videos
        .map((v) => parseNum(v, v[resolved]))
        .filter((v) => !isNaN(v));
      if (!values.length) {
        return { error: `No numeric values found for field "${field}".`, mean: null, median: null, std: null, min: null, max: null };
      }
      const sorted = [...values].sort((a, b) => a - b);
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const median =
        sorted.length % 2 === 0
          ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
          : sorted[Math.floor(sorted.length / 2)];
      const variance = values.reduce((s, v) => s + (v - mean) ** 2, 0) / values.length;
      const std = Math.sqrt(variance);
      return {
        field: resolved,
        mean: Math.round(mean * 100) / 100,
        median: Math.round(median * 100) / 100,
        std: Math.round(std * 100) / 100,
        min: Math.min(...values),
        max: Math.max(...values),
        count: values.length,
      };
    }

    case 'plot_metric_vs_time': {
      const metricField = args?.metric_field ?? 'view_count';
      const resolved = resolveNumericField(videos, metricField);
      const points = videos
        .map((v) => {
          const date = parseReleaseDate(v.release_date);
          let val = v[resolved];
          let num = typeof val === 'number' ? val : null;
          if (num == null) num = resolved.toLowerCase() === 'duration' ? parseDurationSeconds(val) : parseFloat(val);
          if (isNaN(num)) num = null;
          return { date, value: num };
        })
        .filter((p) => p.date && p.value != null)
        .sort((a, b) => a.date.getTime() - b.date.getTime())
        .map((p) => ({ date: p.date.toISOString().slice(0, 10), value: p.value }));
      return {
        _chartType: 'metric_vs_time',
        metricField: resolved,
        data: points,
      };
    }

    case 'play_video': {
      const sel = String(args?.selector ?? '').trim().toLowerCase();
      let video = null;
      if (sel === 'most viewed' || sel === 'most viewed video') {
        const withViews = videos
          .map((v) => ({ ...v, vc: parseInt(v.view_count, 10) || 0 }))
          .filter((v) => !isNaN(v.vc));
        video = withViews.sort((a, b) => b.vc - a.vc)[0];
      } else if (/^\d+$/.test(sel) || ['first', '1', 'second', '2', 'third', '3'].includes(sel)) {
        const idx = ['first', '1', 'second', '2', 'third', '3'].indexOf(sel);
        const i = idx >= 0 ? (idx <= 1 ? 0 : idx <= 3 ? 1 : 2) : parseInt(sel, 10) - 1;
        video = videos[i >= 0 ? i : 0];
      } else {
        video = videos.find((v) => (v.title || '').toLowerCase().includes(sel));
      }
      if (!video) {
        return { error: `No video found for selector "${args?.selector}".`, _chartType: 'play_video' };
      }
      return {
        _chartType: 'play_video',
        video: {
          title: video.title || 'Untitled',
          thumbnail_url: video.thumbnail_url || null,
          video_url: video.video_url || (video.video_id ? `https://www.youtube.com/watch?v=${video.video_id}` : null),
        },
      };
    }

    case 'generateImage': {
      const prompt = args?.prompt || 'generate an image';
      if (!fetchGeneratedImage) {
        return { _chartType: 'generated_image', error: 'Image generation not available.', prompt };
      }
      const result = await fetchGeneratedImage(prompt, anchorImage);
      return {
        _chartType: 'generated_image',
        prompt,
        imageBase64: result?.imageBase64 ?? null,
        mimeType: result?.mimeType ?? 'image/png',
        error: result?.error ?? null,
      };
    }

    default:
      return { error: `Unknown tool: ${toolName}` };
  }
}
