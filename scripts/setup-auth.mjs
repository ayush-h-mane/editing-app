import { pathToFileURL } from "node:url";
import { redirect, providerList, readyFor } from "../src/providers.js";
import { check } from "./check-auth.mjs";
import { appleSecret } from "./apple-secret.mjs";

const site = "https://ayush-h-mane.github.io/editing-app/";
export async function provision(env, request = fetch, apply = false) {
  const requireField = (name, pattern = /^\S+$/) => {
    const value = env[name];
    if (!value || !pattern.test(value))
      throw Error("Missing or invalid " + name);
    return value;
  };
  const ref = requireField("SUPABASE_PROJECT_REF", /^[a-z0-9]{20}$/);
  if (env.VITE_SUPABASE_URL !== "https://" + ref + ".supabase.co")
    throw Error("Project and editor URLs must match");
  requireField("VITE_SUPABASE_PUBLISHABLE_KEY", /^sb_publishable_[\w-]+$/);
  const token = requireField("SUPABASE_ACCESS_TOKEN");
  const enabled = providerList(env.VITE_AUTH_PROVIDERS);
  const settings = {
    site_url: site,
    uri_allow_list: [site, redirect].join(","),
    disable_signup: false,
  };
  if (enabled.includes("google"))
    Object.assign(settings, {
      external_google_enabled: true,
      ...(env.GOOGLE_IOS_CLIENT_ID
        ? {
            external_google_additional_client_ids: requireField(
              "GOOGLE_IOS_CLIENT_ID",
              /^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/,
            ),
            external_google_skip_nonce_check: false,
          }
        : {}),
      external_google_client_id: requireField(
        "GOOGLE_CLIENT_ID",
        /^[\w-]+\.apps\.googleusercontent\.com$/,
      ),
      external_google_secret: requireField("GOOGLE_CLIENT_SECRET"),
    });
  if (enabled.includes("apple"))
    Object.assign(settings, {
      external_apple_enabled: true,
      ...(env.IOS_NATIVE_APPLE === "true"
        ? {
            external_apple_additional_client_ids: env.IOS_BUNDLE_ID
              ? requireField("IOS_BUNDLE_ID", /^[\w-]+(\.[\w-]+)+$/)
              : "studio.spliceleaf.editor",
          }
        : {}),
      external_apple_client_id: requireField(
        "APPLE_SERVICES_ID",
        /^[\w-]+(\.[\w-]+)+$/,
      ),
      external_apple_secret: env.APPLE_P8_PATH
        ? appleSecret(env)
        : requireField("APPLE_CLIENT_SECRET", /^[\w-]+\.[\w-]+\.[\w-]+$/),
    });
  if (enabled.includes("phone"))
    Object.assign(settings, {
      external_phone_enabled: true,
      sms_autoconfirm: false,
      sms_provider: "twilio",
      sms_twilio_account_sid: requireField(
        "TWILIO_ACCOUNT_SID",
        /^AC[\da-f]{32}$/i,
      ),
      sms_twilio_auth_token: requireField("TWILIO_AUTH_TOKEN"),
      sms_twilio_message_service_sid: requireField(
        "TWILIO_MESSAGING_SERVICE_SID",
        /^MG[\da-f]{32}$/i,
      ),
    });
  const api = "https://api.supabase.com/v1/projects/" + ref;
  const options = {
    redirect: "error",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
  };
  const project = await request(api, {
    ...options,
    signal: AbortSignal.timeout(15000),
  });
  if (!project.ok || (await project.json()).name !== "spliceleaf")
    throw Error("A dedicated project named spliceleaf is required");
  if (!apply)
    return {
      dryRun: true,
      providers: enabled.join(","),
      site,
      callback: env.VITE_SUPABASE_URL + "/auth/v1/callback",
    };
  const result = await request(api + "/config/auth", {
    ...options,
    method: "PATCH",
    body: JSON.stringify(settings),
    signal: AbortSignal.timeout(20000),
  });
  if (!result.ok)
    throw Error("Provider configuration failed with HTTP " + result.status);
  return check(env, request);
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const result = await provision(
      process.env,
      fetch,
      process.argv[2] === "--apply",
    );
    console.table(result);
    if (!result.dryRun && !readyFor(process.env, result)) process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
