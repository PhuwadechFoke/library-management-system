const DEFAULT_TIME_ZONE = "Asia/Bangkok";
const DEFAULT_OPEN = "08:30";
const DEFAULT_CLOSE = "16:30";

function parseClock(value, fallback) {
  const match = /^(\d{2}):(\d{2})$/.exec(value || "");
  if (!match) return fallback;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? hour * 60 + minute : fallback;
}

export function getSupportHoursStatus(now = new Date()) {
  const timeZone = process.env.SUPPORT_CHAT_TIME_ZONE || DEFAULT_TIME_ZONE;
  const openAt = process.env.SUPPORT_CHAT_OPEN || DEFAULT_OPEN;
  const closeAt = process.env.SUPPORT_CHAT_CLOSE || DEFAULT_CLOSE;
  const openMinutes = parseClock(openAt, 8 * 60 + 30);
  const closeMinutes = parseClock(closeAt, 16 * 60 + 30);
  const workDays = new Set((process.env.SUPPORT_CHAT_DAYS || "1,2,3,4,5")
    .split(",").map((day) => Number(day)).filter((day) => day >= 0 && day <= 6));
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const dayIndex = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(values.weekday);
  const currentMinutes = Number(values.hour) * 60 + Number(values.minute);
  const isOpen = closeMinutes > openMinutes && workDays.has(dayIndex)
    && currentMinutes >= openMinutes && currentMinutes < closeMinutes;

  return { isOpen, openAt, closeAt, timeZone, workDays: [...workDays] };
}

export function getSupportHoursLabel() {
  const days = process.env.SUPPORT_CHAT_DAYS || "1,2,3,4,5";
  const daySet = new Set(days.split(",").map(Number));
  const weekdays = daySet.size === 5 && [1, 2, 3, 4, 5].every((day) => daySet.has(day));
  const openAt = process.env.SUPPORT_CHAT_OPEN || DEFAULT_OPEN;
  const closeAt = process.env.SUPPORT_CHAT_CLOSE || DEFAULT_CLOSE;
  return `${weekdays ? "จันทร์–ศุกร์" : "วันทำการ"} ${openAt}–${closeAt} น. (เวลาไทย)`;
}
