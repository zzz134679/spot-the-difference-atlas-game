// state.js — progress that survives between visits: stars per place, the
// 120-stamp collection atlas, achievements and best scores. Stored locally
// in the browser; the game itself never touches the network.

const KEY = 'chrono-atlas-v1';

export const ACHIEVEMENTS = [
  { id: 'first-repair', name: 'First Repair', desc: 'Find your first difference', icon: '✦' },
  { id: 'combo-5', name: 'Time Weaver', desc: 'Reach a x5 combo', icon: '✧' },
  { id: 'combo-10', name: 'Perfect Thread', desc: 'Find all 10 with no mistake between', icon: '❖' },
  { id: 'scene-1', name: 'One Era Healed', desc: 'Repair a whole scene', icon: '◉' },
  { id: 'scene-3', name: 'Atlas Apprentice', desc: 'Repair 3 scenes', icon: '◎' },
  { id: 'scene-6', name: 'Half the Atlas', desc: 'Repair 6 scenes', icon: '◐' },
  { id: 'scene-12', name: 'Chrono Master', desc: 'Repair all 12 scenes', icon: '⬢' },
  { id: 'stamps-30', name: 'Stamp Collector', desc: 'Collect 30 atlas stamps', icon: '✿' },
  { id: 'stamps-60', name: 'Half the Collection', desc: 'Collect 60 atlas stamps', icon: '❀' },
  { id: 'stamps-120', name: 'Complete Atlas', desc: 'Collect all 120 stamps', icon: '♛' },
  { id: 'no-mistake', name: 'Flawless Eye', desc: 'Win a scene with zero mistakes', icon: '◈' },
  { id: 'no-hint', name: 'Unaided', desc: 'Win a scene without hints', icon: '◇' },
  { id: 'fast', name: 'Lightning Eye', desc: 'Win a scene in under 60 seconds', icon: '⚡' },
  { id: 'lightning-20', name: 'Storm Chaser', desc: 'Find 20 in one Lightning run', icon: '☄' },
  { id: 'master-win', name: 'Master of Eras', desc: 'Win a scene in Master mode', icon: '♞' },
  { id: 'magnifier', name: 'Under the Lens', desc: 'Find a difference with the magnifier', icon: '◎' },
  { id: 'score-10000', name: 'Ten Thousand', desc: 'Reach 10,000 lifetime score', icon: '✪' },
  { id: 'three-stars', name: 'Golden Page', desc: 'Earn 3 stars on any scene', icon: '★' },
];

export function freshSave() {
  return {
    stars: Array(12).fill(0),
    unlocked: 1,
    stamps: [],
    achievements: [],
    best: { story: 0, lightning: 0, master: 0 },
    lifetimeScore: 0,
    scenesWon: 0,
    muted: false,
  };
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return freshSave();
    const parsed = JSON.parse(raw);
    return { ...freshSave(), ...parsed };
  } catch {
    return freshSave();
  }
}

export function storeSave(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
  } catch {
    // Private mode or a full disk: the game still plays, progress just
    // does not persist.
  }
}

export function grant(save, id) {
  if (save.achievements.includes(id)) return null;
  save.achievements.push(id);
  return ACHIEVEMENTS.find((a) => a.id === id) ?? null;
}
