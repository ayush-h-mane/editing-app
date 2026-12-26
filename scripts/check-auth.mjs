import { loadEnv } from "vite";
import { readyFor } from "../src/providers.js";
import { pathToFileURL } from "node:url";

export function status(settings) {
  const external = settings.external ?? {};
  return {
    google: external.google === true,
    apple: external.apple === true,
    phone: external.phone === true,
    signup: settings.disable_signup === false,
  };
}

export async function check(config, get = fetch) {
  const { VITE_SUPABASE_URL: raw, VITE_SUPABASE_PUBLISHABLE_KEY: key } = config;
  if (!raw || !key)
    throw Error(
      "Missing Supabase URL or publishable key. This build uses device profiles.",
    );
  const url = new URL(raw);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    url.pathname !== "/" ||
    url.search ||
    url.hash ||
    !/^[a-z0-9]+\.supabase\.co$/.test(url.hostname)
  )
    throw Error("Use the dedicated HTTPS Supabase project URL.");
  if (!/^sb_publishable_[\w-]+$/.test(key))
    throw Error(
      "A Supabase publishable key is required. Never supply a secret or service key.",
    );
  const response = await get(new URL("/auth/v1/settings", url), {
    headers: { apikey: key },
    redirect: "error",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw Error("Auth settings request failed with HTTP " + response.status);
  return status(await response.json());
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const config = loadEnv("production", process.cwd(), "VITE_");
    const result = await check(config);
    console.table(result);
    if (!readyFor(config, result)) process.exitCode = 1;
    else
      console.log(
        "Provider flags enabled. Live sign-ins and SMS delivery still require device verification.",
      );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
