// Cột giờ trong DB là kiểu TIME → Prisma trả về Date 1970-01-01THH:MM:SSZ, ta chỉ lấy HH:MM.
function toMinutes(isoTime: string): number | null {
  const match = isoTime.match(/T?(\d{2}):(\d{2})/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function nowInVietnamMinutes(): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return hour * 60 + minute;
}

// null = chưa đủ dữ liệu giờ mở / đóng cửa
export function isOpenNow(openingTime: string | null, closingTime: string | null): boolean | null {
  if (!openingTime || !closingTime) return null;
  const open = toMinutes(openingTime);
  const close = toMinutes(closingTime);
  if (open === null || close === null || open === close) return null;

  const now = nowInVietnamMinutes();
  // Khung giờ qua nửa đêm (vd. 18:00 → 02:00)
  return open < close ? now >= open && now < close : now >= open || now < close;
}
