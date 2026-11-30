// Turn a chosen photo into a small square JPEG (as a data URL) before upload:
// center-cropped, 256x256, so it's ~10–40 KB however big the original was.
const SIZE = 256
const MAX_CHARS = 190_000 // stays under the server's limit
const MAX_FILE_BYTES = 15 * 1024 * 1024

export async function fileToAvatar(file) {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file.')
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new Error('That image is too large (max 15 MB).')
  }

  const url = URL.createObjectURL(file)
  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('That image couldn’t be read. Try a JPEG or PNG.'))
      img.src = url
    })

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

    for (const quality of [0.86, 0.75, 0.6, 0.45]) {
      const dataUrl = canvas.toDataURL('image/jpeg', quality)
      if (dataUrl.length <= MAX_CHARS) return dataUrl
    }
    throw new Error('That image couldn’t be made small enough. Try another one.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
