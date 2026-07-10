// ============================================================
// RAMPremi Pro — daily password
// ------------------------------------------------------------
// Change this string every day to rotate the Pro access code.
// Users who enter this password in the unlock popup get the
// 10-second cooldown instead of the free 30-second cooldown.
// This module is imported only inside server-function handlers
// (src/routes/api/*.ts), so the value never ships to the
// client bundle.
// ============================================================

export const PRO_PASSWORD = "rampremi-pro-2026";
export const PRO_COOLDOWN_MS = 10_000;
export const FREE_COOLDOWN_MS = 30_000;
export const DAILY_LIMIT = 100;
