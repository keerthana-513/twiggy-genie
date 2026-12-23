// open_hours looks like "10:00-23:00". "18:00-02:00" runs past midnight.
export function isWithinHours(openHours: string, now = new Date()) {
  const [open, close] = openHours.split("-").map((t) => {
    const [h, m] = t.split(":").map(Number);
    return h * 60 + m;
  });
  // India time is UTC + 5 hours 30 minutes.
  const ist = (now.getUTCHours() * 60 + now.getUTCMinutes() + 330) % 1440;
  return open < close ? ist >= open && ist < close : ist >= open || ist < close;
}

// Straight-line distance between two points in km (haversine formula).
export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number) {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

// Assumption: a rider covers 20 km in an hour, so 3 minutes per km.
export const travelMinutes = (km: number) => Math.ceil(km * 3);

// The order status is worked out from the time passed, so no background job is needed.
export function orderStatus(createdAt: Date, etaMinutes: number, now = new Date()) {
  const passed = (now.getTime() - createdAt.getTime()) / 60000;
  if (passed >= etaMinutes) return "DELIVERED";
  if (passed >= etaMinutes * 0.6) return "OUT_FOR_DELIVERY";
  if (passed >= 3) return "PREPARING";
  if (passed >= 1) return "ACCEPTED";
  return "PLACED";
}
