INSERT INTO projects
  (title, slug, category, youtube_id, custom_thumbnail, description, tools, credits, featured, sort_order, created_at, updated_at)
VALUES
  (
    'The Quiet Frame',
    'the-quiet-frame',
    'Short Video',
    'aqz-KE-bpKQ',
    NULL,
    'A cinematic short built around observation, rhythm, and the details that make a moment feel human.',
    '["Premiere Pro","DaVinci Resolve"]',
    'Editing and colour',
    1,
    1,
    '2026-11-22T00:00:00.000Z',
    '2026-11-22T00:00:00.000Z'
  ),
  (
    'Hands of the River',
    'hands-of-the-river',
    'Documentary',
    'jNQXAC9IVRw',
    NULL,
    'A human-led documentary project shaped with patient pacing, natural sound, and a clear emotional arc.',
    '["DaVinci Resolve","Audition"]',
    'Direction and post-production',
    1,
    2,
    '2026-11-22T00:00:00.000Z',
    '2026-11-22T00:00:00.000Z'
  ),
  (
    'Signal / Form',
    'signal-form',
    'Graphics',
    'M7lc1UVf-VE',
    NULL,
    'A motion identity study combining typography, graphic rhythm, and purposeful three-dimensional movement.',
    '["After Effects","Illustrator","Blender"]',
    'Motion and 3D design',
    1,
    3,
    '2026-11-22T00:00:00.000Z',
    '2026-11-22T00:00:00.000Z'
  )
ON CONFLICT (slug) DO NOTHING;

INSERT INTO posts
  (title, slug, cover_image, body, published, published_at, created_at, updated_at)
VALUES
  (
    'Building rhythm before the first cut',
    'building-rhythm-before-the-first-cut',
    NULL,
    E'Rhythm begins before the timeline. It starts with understanding the feeling of the scene, the movement inside the frame, and the moments that deserve room to breathe.\n\nA strong first assembly protects those choices before polish and effects enter the process.',
    1,
    '2026-11-22T00:00:00.000Z',
    '2026-11-22T00:00:00.000Z',
    '2026-11-22T00:00:00.000Z'
  ),
  (
    'Why the smallest detail can hold a scene',
    'why-the-smallest-detail-can-hold-a-scene',
    NULL,
    E'A glance, a hand movement, or a pause can carry more meaning than a wide explanation. Documentary editing depends on noticing those details and knowing when to let them stay.\n\nThe edit should guide attention without making the guidance visible.',
    1,
    '2026-11-21T00:00:00.000Z',
    '2026-11-21T00:00:00.000Z',
    '2026-11-21T00:00:00.000Z'
  )
ON CONFLICT (slug) DO NOTHING;
