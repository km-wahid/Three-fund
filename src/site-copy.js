export function copySize(settings, key) {
  const size = settings?.textSizes?.[key]
  return size ? { fontSize: `clamp(${Math.max(12, size / 2)}px, ${size / 12}vw, ${size}px)` } : undefined
}
