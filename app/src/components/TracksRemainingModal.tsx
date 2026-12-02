import type { Track } from "../tracks";
import "./AddPlayerModal.css";

export function TracksRemainingModal({
  tracks,
  onClose,
}: {
  tracks: Track[];
  onClose: () => void;
}) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="tracks-remaining-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-body">
          <h2 id="tracks-remaining-title">
            Tracks remaining ({tracks.length})
          </h2>
          {tracks.length === 0 ? (
            <p>Every track has been raced!</p>
          ) : (
            <ul className="tracks-remaining-list">
              {tracks.map((t) => (
                <li key={t.slug}>
                  <img src={`/tracks/${t.slug}.png`} alt="" loading="lazy" />
                  <span>{t.displayName}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
