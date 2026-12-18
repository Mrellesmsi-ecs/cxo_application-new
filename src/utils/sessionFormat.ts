// utils/sessionFormat.ts
export const dateLine = (room: { dateLabel?: string; timeLabel: string }) =>
  [room.dateLabel, room.timeLabel].filter(Boolean).join(" · ");

export const initialOf = (room: { brand: string; name: string }) =>
  (room.brand || room.name).charAt(0).toUpperCase();
