export interface PreparedImage {
  file: File;
  width: number;
  height: number;
}

const MAX_EDGE = 1600;
const QUALITY = 0.82;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('That file could not be read as an image.'));
    };
    image.src = url;
  });
}

/**
 * Client-side resize + re-encode before upload. Keeps mobile uploads fast on
 * dealer data plans and means R2 stores sensible file sizes.
 */
export async function prepareImage(file: File): Promise<PreparedImage> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`${file.name} is not an image.`);
  }

  const image = await loadImage(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.round(image.naturalWidth * scale);
  const height = Math.round(image.naturalHeight * scale);

  // Small files that are already within bounds are uploaded untouched.
  if (scale === 1 && file.size <= 420_000) {
    return { file, width: image.naturalWidth, height: image.naturalHeight };
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return { file, width: image.naturalWidth, height: image.naturalHeight };
  context.imageSmoothingQuality = 'high';
  context.drawImage(image, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', QUALITY),
  );

  if (!blob) return { file, width: image.naturalWidth, height: image.naturalHeight };

  const extension = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const base = file.name.replace(/\.[^.]+$/, '');
  return {
    file: new File([blob], `${base}.${extension}`, { type: blob.type }),
    width,
    height,
  };
}
