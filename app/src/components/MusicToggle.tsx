import { useEffect, useRef, useState } from "react";
import { ChristmasMusic } from "../christmasMusic";

// Browsers block autoplay, so music only starts from a tap.
export function MusicToggle() {
  const music = useRef<ChristmasMusic | null>(null);
  const [on, setOn] = useState(false);

  useEffect(() => () => music.current?.stop(), []);

  function toggle() {
    music.current ??= new ChristmasMusic();
    if (on) music.current.stop();
    else music.current.start();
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
