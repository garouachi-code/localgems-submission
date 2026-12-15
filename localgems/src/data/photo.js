// Shrinking photos in the browser before upload, so a 10 MB phone picture
// becomes a few hundred KB and uploads quickly even on mobile data.
const MAX_FILE_BYTES = 15 * 1024 * 1024

// Check a picked file and load it as an <img> ready to draw onto a canvas.
export async function readImageFile(file) {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file.')
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('That image is too large (max 15 MB).')
  }

  const url = URL.createObjectURL(file)
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('That image couldn’t be read. Try a JPEG or PNG.'))
      img.src = url
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

// Draw onto a canvas and export as JPEG, lowering quality until it fits.
export function canvasToJpeg(canvas, maxChars, qualities) {
  for (const quality of qualities) {
    const dataUrl = canvas.toDataURL('image/jpeg', quality)
    if (dataUrl.length <= maxChars) return dataUrl
  }
  throw new Error('That image couldn’t be made small enough. Try another one.')
}

// A gem's photo: the whole picture (no cropping), longest side at most 1600px,
// as a JPEG data URL that stays under the server's limit.
const GEM_MAX_SIDE = 1600
const GEM_MAX_CHARS = 1_350_000

export async function fileToGemPhoto(file) {
  const image = await readImageFile(file)
  const scale = Math.min(1, GEM_MAX_SIDE / Math.max(image.naturalWidth, image.naturalHeight))
  const width = Math.round(image.naturalWidth * scale)
  const height = Math.round(image.naturalHeight * scale)

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#1a1612' // behind transparent PNGs
  ctx.fillRect(0, 0, width, height)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, width, height)

  return canvasToJpeg(canvas, GEM_MAX_CHARS, [0.85, 0.75, 0.62, 0.5])
}
