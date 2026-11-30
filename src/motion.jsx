import { useEffect, useRef, useState } from 'react'
import { useSite } from './SiteContext'

function reducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function Reveal({ as: Tag = 'div', stagger = 0, className = '', children, style, ...props }) {
  const { settings } = useSite()
  const ref = useRef(null)
  const staticMode = !settings?.animationsEnabled || reducedMotion()
  const [visible, setVisible] = useState(staticMode)
  useEffect(() => {
    if (staticMode || !ref.current || !('IntersectionObserver' in window)) { setVisible(true); return }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { setVisible(true); observer.disconnect() }
    }, { threshold: 0.12, rootMargin: '0px 0px -7% 0px' })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [staticMode])
  return <Tag ref={ref} className={`reveal ${visible ? 'is-visible' : ''} ${className}`.trim()} style={{ '--reveal-delay': `${stagger}ms`, ...style }} {...props}>{children}</Tag>
}

export function CountUp({ value, suffix = '', style }) {
  const { settings } = useSite()
  const ref = useRef(null)
  const target = Math.max(0, Number(value) || 0)
  const staticMode = !settings?.animationsEnabled || reducedMotion()
  const [display, setDisplay] = useState(staticMode ? target : 0)
  useEffect(() => {
    if (staticMode) { setDisplay(target); return }
    let frame = 0
    const run = () => {
      const started = performance.now()
      const tick = (time) => {
        const progress = Math.min(1, (time - started) / 1100)
        setDisplay(Math.round(target * (1 - Math.pow(1 - progress, 3))))
        if (progress < 1) frame = requestAnimationFrame(tick)
      }
      frame = requestAnimationFrame(tick)
    }
    if (!ref.current || !('IntersectionObserver' in window)) run()
    else {
      const observer = new IntersectionObserver(([entry]) => {
        if (entry.isIntersecting) { observer.disconnect(); run() }
      }, { threshold: 0.4 })
      observer.observe(ref.current)
      return () => { observer.disconnect(); cancelAnimationFrame(frame) }
    }
    return () => cancelAnimationFrame(frame)
  }, [staticMode, target])
  return <strong ref={ref} style={style}>{display.toLocaleString()}{suffix}</strong>
}

export function BackgroundLayer() {
  const { settings } = useSite()
  const [paused, setPaused] = useState(document.hidden)
  useEffect(() => {
    const update = () => setPaused(document.hidden)
    document.addEventListener('visibilitychange', update)
    return () => document.removeEventListener('visibilitychange', update)
  }, [])
  return <div className={`background-layer mode-${settings.backgroundMode}`} data-paused={paused ? 'true' : 'false'} aria-hidden="true">
    <div className="gradient-orb orb-one" /><div className="gradient-orb orb-two" /><div className="gradient-orb orb-three" />
    <div className="collage-shape shape-ring" /><div className="collage-shape shape-line" /><div className="collage-shape shape-square" />
    {settings.backgroundMode === 'collage' && <div className="collage-images">{settings.collageImages.slice(0, 6).map((image, index) => <img key={`${image}-${index}`} className={`collage-image collage-${index + 1}`} src={image} alt="" loading={index ? 'lazy' : 'eager'} />)}</div>}
    <div className="film-grain" />
  </div>
}
