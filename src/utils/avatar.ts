// utils/avatar.ts
const COLORS = ["#E0719C", "#4F9DDE", "#3DAE8B", "#D98A3D", "#7B6FE0"];

export function initials(name: string) {
  const words = name.trim().split(/\s+/);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : "";
  return ((words[0]?.charAt(0) ?? "?") + last).toUpperCase();
}

export function colorFor(id: string) {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[hash % COLORS.length];
}
