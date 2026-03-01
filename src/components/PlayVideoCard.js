export default function PlayVideoCard({ video }) {
  if (!video?.video_url) return null;
  const { title, thumbnail_url, video_url } = video;
  return (
    <a
      href={video_url}
      target="_blank"
      rel="noopener noreferrer"
      className="play-video-card"
    >
      {thumbnail_url && (
        <div className="play-video-card-thumb">
          <img src={thumbnail_url} alt="" />
        </div>
      )}
      <div className="play-video-card-title">{title || 'Watch video'}</div>
      <span className="play-video-card-hint">Opens in new tab →</span>
    </a>
  );
}
