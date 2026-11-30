export async function optimizeImage(image) {
  for (const [width, quality] of [[2400, 84], [1800, 76], [1200, 72], [800, 68], [480, 64], [240, 60]]) {
    const result = await image.clone().rotate()
      .resize({ width, height: width, fit: 'inside', withoutEnlargement: true })
      .webp({ quality })
      .toBuffer({ resolveWithObject: true })
    if (result.info.size <= 300_000) return result
  }
  throw new Error('Image could not be optimized within 300 KB')
}
