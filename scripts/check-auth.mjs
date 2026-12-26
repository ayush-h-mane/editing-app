import { loadEnv } from "vite";
import { readyFor, providerList, redirect } from "../src/providers.js";
import { randomBytes, createHash } from "node:crypto";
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

// Stop at the first redirect. Never submit credentials, follow an external
// URL, send SMS, or log the returned OAuth state and client configuration.
export async function checkRoutes(config, get = fetch) {
  const flags = await check(config, get);
  if (!readyFor(config, flags))
    throw Error("Requested sign-in methods or signup are disabled.");
  const routes = [];
  for (const provider of providerList(config.VITE_AUTH_PROVIDERS)) {
    if (provider === "phone") continue;
    for (const target of [
      "https://ayush-h-mane.github.io/editing-app/",
      redirect,
    ]) {
      const origin = new URL(config.VITE_SUPABASE_URL);
      const url = new URL("/auth/v1/authorize", origin);
      const verifier = randomBytes(32).toString("base64url");
      url.search = new URLSearchParams({
        provider,
        redirect_to: target,
        code_challenge_method: "s256",
        code_challenge: createHash("sha256")
          .update(verifier)
          .digest("base64url"),
      });
      const response = await get(url, {
        headers: { apikey: config.VITE_SUPABASE_PUBLISHABLE_KEY },
        redirect: "manual",
        signal: AbortSignal.timeout(15000),
      });
      const location = response.headers.get("location");
      if (![302, 303, 307].includes(response.status) || !location)
        throw Error(provider + " authorization did not start.");
      const destination = new URL(location);
      const host =
        provider === "apple" ? "appleid.apple.com" : "accounts.google.com";
      if (
        destination.origin !== "https://" + host ||
        !destination.searchParams.get("client_id") ||
        !destination.searchParams.get("state") ||
        destination.searchParams.get("redirect_uri") !==
          new URL("/auth/v1/callback", origin).href
      )
        throw Error(provider + " returned an unexpected authorization URL.");
      routes.push({
        provider,
        client: target === redirect ? "app browser" : "web",
        host,
      });
    }
  }
  return routes;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const config = loadEnv("production", process.cwd(), "VITE_");
    if (process.argv.includes("--routes")) {
      console.table(await checkRoutes(config));
      console.log("Redirect checks finish before user consent. No SMS sent.");
    } else {
      const result = await check(config);
      console.table(result);
      if (!readyFor(config, result)) process.exitCode = 1;
      else
        console.log(
          "Provider flags enabled. Live sign-ins and SMS delivery still require device verification.",
        );
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
