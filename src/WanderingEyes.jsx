import './wandering-eyes.css'

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

export function WanderingEyes({
  label = 'Loading',
  className = '',
  style,
  eyeScale = 0.62,
  gapScale = 0.09,
  pupilScale = 0.32,
  blinkScale = 0.375,
  travelScale = 0.3125,
  ...props
}) {
  return (
    <span
      role="status"
      aria-label={label}
      className={`wandering-eyes ${className}`}
      style={{
        ...style,
        '--eye-size': `${clamp(eyeScale, 0.28, 0.7) * 100}cqmin`,
        '--eye-gap': `${clamp(gapScale, 0.04, 0.3) * 100}cqmin`,
        '--pupil-scale': clamp(pupilScale, 0.12, 0.45),
        '--blink-scale': clamp(blinkScale, 0.15, 1),
        '--travel-scale': clamp(travelScale, 0.08, 0.5),
      }}
      {...props}
    >
      <span className="wandering-eyes-pair" aria-hidden="true">
        <span />
        <span />
      </span>
    </span>
  )
}
