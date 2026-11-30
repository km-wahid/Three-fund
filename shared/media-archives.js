export const mediaArchives = {
  'Video Production': ['Commercial Ads', 'Admission Campaigns', 'Documentaries', 'Event Films'],
  'Graphics Design': ['Social Media Design', 'Admission Campaign Creatives', 'Event Posters', 'Branding Materials', 'Campaign Visuals'],
  'Motion Graphics': ['Logo Animation', 'Title Design', 'Promotional Graphics', 'Infographics'],
  'AI Creative Works': ['AI Images', 'AI Videos', 'Concept Visuals'],
  'Behind The Scenes': [],
}

export const legacyCategories = {
  'Short Video': 'Video Production',
  Documentary: 'Documentaries',
  Graphics: 'Motion Graphics',
}

export function archiveCategory(category) {
  return Object.hasOwn(legacyCategories, category) ? legacyCategories[category] : category
}

export function archiveCategoriesFor(category, taxonomy = mediaArchives) {
  const selected = archiveCategory(category)
  const matches = [selected, ...(Object.hasOwn(taxonomy, selected) ? taxonomy[selected] : [])]
  return [...matches, ...Object.keys(legacyCategories).filter((key) => matches.includes(legacyCategories[key]))]
}

export const archiveCategories = (taxonomy = mediaArchives) => Object.entries(taxonomy).flatMap(([group, entries]) => [group, ...entries])
