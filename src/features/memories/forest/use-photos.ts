import { Skia, type SkImage } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

/** The opened photos as pictures Skia can draw, in the order given; null until each is read. */
export function usePhotos(uris: readonly string[]): readonly (SkImage | null)[] {
  const [read, setRead] = useState<Record<string, SkImage | null>>({});
  const key = uris.join('|');

  useEffect(() => {
    let live = true;
    for (const uri of key ? key.split('|') : []) {
      void Skia.Data.fromURI(uri)
        .then((data) => Skia.Image.MakeImageFromEncoded(data))
        .catch(() => null)
        .then((image) => {
          if (live) setRead((current) => (current[uri] ? current : { ...current, [uri]: image }));
        });
    }
    return () => {
      live = false;
    };
  }, [key]);

  return uris.map((uri) => read[uri] ?? null);
}
