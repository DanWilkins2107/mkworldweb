import { useEffect, useState } from "react";
import { christmasMusic } from "../christmasMusic";

// Browsers block autoplay, so music only starts from a tap.
export function MusicToggle() {
  const [on, setOn] = useState(false);

  useEffect(() => () => christmasMusic.stop(), []);

  function toggle() {
    if (on) christmasMusic.stop();
    else christmasMusic.start();
    setOn(!on);
  }

  return (
    <button
      type="button"
      className="music-toggle"
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? "Stop Christmas music" : "Play Christmas music"}
      title={on ? "Stop the music" : "Play some festive bangers"}
    >
      {on ? "🔊" : "🎵"}
    </button>
  );
}
