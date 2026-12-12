import { useState } from 'react';
import { useEscapeKey } from '../../utils/useEscapeKey';

/** The full-screen image viewer for exam paper pages and student ID cards. */
export function useLightbox() {
  const [lightboxImages, setLightboxImages] = useState<string[]>([]);
  useEscapeKey(() => setLightboxImages([]), lightboxImages.length > 0);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [lightboxCaption, setLightboxCaption] = useState('');

  const openLightbox = (images: string[], index: number, caption: string) => {
    setLightboxImages(images);
    setLightboxIndex(index);
    setLightboxCaption(caption);
  };

  return {
    lightboxImages,
    setLightboxImages,
    lightboxIndex,
    setLightboxIndex,
    lightboxCaption,
    setLightboxCaption,
    openLightbox,
  };
}
export type LightboxState = ReturnType<typeof useLightbox>;
