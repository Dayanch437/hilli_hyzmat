/**
 * Centralized runtime environment configuration for Saylan CRM frontend.
 *
 * Production deployments should set:
 *   EXPO_PUBLIC_API_URL=https://api.yourdomain.tm/api/v1
 *   EXPO_PUBLIC_ENABLE_MOCK_FALLBACK=false
 */

const rawApiUrl = (process.env.EXPO_PUBLIC_API_URL ?? "").trim();
export const API_BASE_URL = (
  rawApiUrl || "http://localhost:8080/api/v1"
).replace(/\/+$/, "");

const rawMockFlag = (process.env.EXPO_PUBLIC_ENABLE_MOCK_FALLBACK ?? "")
  .trim()
  .toLowerCase();

const isDevRuntime = typeof __DEV__ !== "undefined" ? __DEV__ : true;

/**
 * Controls whether offline/pending-endpoint mock responses are allowed.
 * Explicitly setting EXPO_PUBLIC_ENABLE_MOCK_FALLBACK="false" disables all mock
 * fallbacks and demo quick-login shortcuts for production security.
 */
export const ENABLE_MOCK_FALLBACK: boolean =
  rawMockFlag === "true"
    ? true
    : rawMockFlag === "false"
    ? false
    : isDevRuntime;

/**
 * Demo one-click role login buttons on /login are only shown when mock fallback
 * is enabled (local dev / staging preview), never in hardened production builds.
 */
export const ENABLE_DEMO_LOGIN: boolean = ENABLE_MOCK_FALLBACK;
