import { AVATAR_QUALITY, AVATAR_SIZE, IMAGE_ERROR, centerSquare } from './avatar';

/** O `<img>` já aplica a orientação da câmera (EXIF) nas medidas e no desenho. */
function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(IMAGE_ERROR));
    image.src = url;
  });
}

/**
 * Prepara a foto no aparelho: quadrado central, 320×320, JPEG com fundo branco (o Safari não exporta WebP).
 * Redesenhar descarta os metadados do arquivo, inclusive a localização.
 */
export async function prepareAvatar(file: Blob): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const { x, y, side } = centerSquare(image.naturalWidth, image.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = AVATAR_SIZE;
    const context = canvas.getContext('2d');
    if (!context || !side) throw new Error(IMAGE_ERROR);
    context.fillStyle = 'white';
    context.fillRect(0, 0, AVATAR_SIZE, AVATAR_SIZE);
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, x, y, side, side, 0, 0, AVATAR_SIZE, AVATAR_SIZE);
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', AVATAR_QUALITY));
    if (!blob) throw new Error(IMAGE_ERROR);
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
