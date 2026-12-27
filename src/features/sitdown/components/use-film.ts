/** Turns the pages by itself while playing; a touch or the last page stops it. */
import { useEffect, useState } from 'react';

export function useFilm(pages: number, page: number, turn: (next: number) => void, ms: number) {
  const [playing, setPlaying] = useState(false);
  const running = playing && page < pages - 1;
  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => turn(page + 1), ms);
    return () => clearTimeout(timer);
  }, [running, page, turn, ms]);
  return {
    playing: running,
    play: () => {
      // From the last page it starts over.
      if (page >= pages - 1) turn(0);
      setPlaying(true);
    },
    stop: () => setPlaying(false),
  };
}
