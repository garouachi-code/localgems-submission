import { readImageFile, canvasToJpeg } from './photo'

// Turn a chosen photo into a small square JPEG (as a data URL) before upload:
// center-cropped, 256x256, so it's ~10–40 KB however big the original was.
const SIZE = 256
const MAX_CHARS = 190_000 // stays under the server's limit

export async function fileToAvatar(file) {
  const image = await readImageFile(file)

  const side = Math.min(image.naturalWidth, image.naturalHeight)
  const sx = (image.naturalWidth - side) / 2
  const sy = (image.naturalHeight - side) / 2

  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#1a1612' // behind transparent PNGs
  ctx.fillRect(0, 0, SIZE, SIZE)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, sx, sy, side, side, 0, 0, SIZE, SIZE)

  return canvasToJpeg(canvas, MAX_CHARS, [0.86, 0.75, 0.6, 0.45])
}
