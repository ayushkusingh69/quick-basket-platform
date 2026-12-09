/**
 * Formatting helpers for integer paise -> INR currency and UTC timestamps.
 */

export function formatPaise(paise) {
  if (paise === null || paise === undefined) {
    return "Price unavailable";
  }
  const rupees = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}

export function formatTimestamp(isoString) {
  if (!isoString) return "Unknown";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return "Unknown";
  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatAvailability(status) {
  if (status === "in_stock") return "In Stock";
  if (status === "out_of_stock") return "Out of Stock";
  return "Unknown";
}

export function formatSourceType(sourceType) {
  if (sourceType === "authorized_api") return "Authorized API";
  if (sourceType === "local_fixture") return "Local Fixture";
  return "Sample Data";
}
