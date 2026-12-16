// themes.js — the twelve places of the Chrono Atlas. Each place is painted
// twice: THEN (left, sepia-worn) and NOW (right, vivid). The palette, the
// skyline silhouette and the prop vocabulary give every scene its own mood;
// the difference engine in paint.js decides what changed between the eras.

export const THEMES = [
  {
    id: 'lantern-harbor', name: 'Lantern Harbor', cn: '灯笼港',
    then: '1896', now: '2026', skyline: 'harbor',
    sky: ['#2b3a67', '#e88ca0'], far: '#3d4a7a', mid: '#2e3a5f', ground: '#274156',
    accent: '#ffb347', accent2: '#ff6b81', sign: '港',
    props: ['lantern', 'anchor', 'flag', 'bell', 'kite', 'star'],
    blurb: 'Fishing boats, paper lanterns and a tide that keeps secrets.',
  },
  {
    id: 'bamboo-observatory', name: 'Bamboo Observatory', cn: '竹林天文台',
    then: '1903', now: '2026', skyline: 'bamboo',
    sky: ['#173a2e', '#a8d5a2'], far: '#2c5f46', mid: '#1f4a36', ground: '#173d2b',
    accent: '#ffe08a', accent2: '#7fd1a8', sign: '星',
    props: ['star', 'lantern', 'mushroom', 'key', 'flower', 'bell'],
    blurb: 'A brass telescope watches comets through tall bamboo.',
  },
  {
    id: 'desert-caravan', name: 'Desert Caravan', cn: '大漠驼队',
    then: '1877', now: '2026', skyline: 'dunes',
    sky: ['#7a3b2e', '#f7c873'], far: '#c97e4a', mid: '#a86238', ground: '#8a4f2c',
    accent: '#ffe3a3', accent2: '#4ecdc4', sign: '驼',
    props: ['flag', 'gem', 'lantern', 'key', 'flower', 'star'],
    blurb: 'Silk, spices and one very opinionated camel.',
  },
  {
    id: 'coral-market', name: 'Coral Reef Market', cn: '珊瑚市集',
    then: '1911', now: '2026', skyline: 'coral',
    sky: ['#0b3d5c', '#2fa8a0'], far: '#14607e', mid: '#0f4c66', ground: '#0c3f57',
    accent: '#ffb3c7', accent2: '#ffd166', sign: '珊',
    props: ['shell', 'star', 'gem', 'flower', 'bell', 'lantern'],
    blurb: 'Merchants trade pearls under a ceiling of blue light.',
  },
  {
    id: 'snowbound-station', name: 'Snowbound Station', cn: '雪原车站',
    then: '1924', now: '2026', skyline: 'station',
    sky: ['#33415e', '#cfd8ec'], far: '#5a6b8f', mid: '#42536f', ground: '#dbe4f2',
    accent: '#ff5964', accent2: '#ffd166', sign: '雪',
    props: ['snowflake', 'lantern', 'flag', 'bell', 'key', 'star'],
    blurb: 'The last train of winter waits under falling snow.',
  },
  {
    id: 'clockwork-greenhouse', name: 'Clockwork Greenhouse', cn: '发条温室',
    then: '1899', now: '2026', skyline: 'greenhouse',
    sky: ['#274156', '#bfe3c0'], far: '#3f6b4f', mid: '#2e543e', ground: '#234434',
    accent: '#ffc857', accent2: '#ef6f9c', sign: '花',
    props: ['gear', 'flower', 'mushroom', 'key', 'lantern', 'gem'],
    blurb: 'Brass gears water orchids on a schedule older than steam.',
  },
  {
    id: 'moonlit-vineyard', name: 'Moonlit Vineyard', cn: '月下葡萄园',
    then: '1888', now: '2026', skyline: 'vineyard',
    sky: ['#1d2440', '#7a6ba8'], far: '#3a3f66', mid: '#2c3352', ground: '#232a45',
    accent: '#c8b6ff', accent2: '#ffd166', sign: '月',
    props: ['grape', 'lantern', 'star', 'flower', 'bell', 'kite'],
    blurb: 'Vines climb silver trellises toward a harvest moon.',
  },
  {
    id: 'volcano-forge', name: 'Volcano Forge', cn: '火山熔炉',
    then: '1865', now: '2026', skyline: 'volcano',
    sky: ['#2a1414', '#b84a2b'], far: '#5c2e22', mid: '#42221a', ground: '#301914',
    accent: '#ffb347', accent2: '#ff5964', sign: '炉',
    props: ['gem', 'gear', 'key', 'star', 'flag', 'lantern'],
    blurb: 'Smiths hammer star-iron beside a river of lava.',
  },
  {
    id: 'floating-library', name: 'Floating Library', cn: '浮空图书馆',
    then: '1907', now: '2026', skyline: 'library',
    sky: ['#3b2e5e', '#e8b4d8'], far: '#5a4a86', mid: '#463a6b', ground: '#372e57',
    accent: '#ffe08a', accent2: '#8ecae6', sign: '书',
    props: ['book', 'key', 'star', 'lantern', 'gem', 'bell'],
    blurb: 'Islands of books drift above a sea of clouds.',
  },
  {
    id: 'aurora-iceport', name: 'Aurora Iceport', cn: '极光冰港',
    then: '1931', now: '2026', skyline: 'iceport',
    sky: ['#0d2137', '#3fae8a'], far: '#1d4258', mid: '#16344a', ground: '#cfe8ef',
    accent: '#7bf1c8', accent2: '#ff8fab', sign: '光',
    props: ['snowflake', 'anchor', 'flag', 'gem', 'star', 'lantern'],
    blurb: 'Icebreakers sleep under ribbons of green fire.',
  },
  {
    id: 'sunken-temple', name: 'Sunken Temple', cn: '沉没神殿',
    then: '1850', now: '2026', skyline: 'temple',
    sky: ['#123a3a', '#7fb069'], far: '#2c5f4c', mid: '#1f4a3a', ground: '#173d30',
    accent: '#ffd166', accent2: '#ef8354', sign: '殿',
    props: ['gem', 'bell', 'flower', 'key', 'mushroom', 'star'],
    blurb: 'Stone guardians guard a bell that rings underwater.',
  },
  {
    id: 'starfall-carnival', name: 'Starfall Carnival', cn: '星落嘉年华',
    then: '1919', now: '2026', skyline: 'carnival',
    sky: ['#2e1a47', '#ff8fab'], far: '#4a2e6b', mid: '#3a2456', ground: '#2c1c44',
    accent: '#ffd166', accent2: '#4ecdc4', sign: '星',
    props: ['balloon', 'star', 'flag', 'kite', 'lantern', 'gem'],
    blurb: 'A ferris wheel turns where meteors come to rest.',
  },
];

export const DIFFS_PER_SCENE = 10;
export const TOTAL_DIFFS = THEMES.length * DIFFS_PER_SCENE; // 120

export const MODES = [
  {
    id: 'story', name: 'Story Atlas', cn: '剧情地图',
    desc: '12 places · stars · 4:00 a scene', time: 240, hints: 3, mistakes: 3, radius: 36, mult: 1,
  },
  {
    id: 'lightning', name: 'Lightning 90', cn: '限时闪电',
    desc: '90 seconds · chain scenes · +2s a find', time: 90, hints: 2, mistakes: 99, radius: 36, mult: 1,
  },
  {
    id: 'master', name: 'Master', cn: '无提示大师',
    desc: 'No hints · 2 mistakes · score x2', time: 180, hints: 0, mistakes: 2, radius: 27, mult: 2,
  },
];
