export const redirect = "studio.spliceleaf.editor://auth/callback";
export function providerList(value) {
  const supported = ["google", "apple", "phone"];
  if (!value?.trim()) return supported;
  const names = value.split(",").map((name) => name.trim().toLowerCase());
  if (names.some((name) => !supported.includes(name)))
    throw Error("VITE_AUTH_PROVIDERS must list google, apple or phone");
  return [...new Set(names)];
}
export function readyFor(config, flags) {
  return (
    flags.signup &&
    providerList(config.VITE_AUTH_PROVIDERS).every(
      (name) => flags[name] === true,
    )
  );
}
export function identity(raw) {
  const value = raw.trim();
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value)) return { email: value };
  const phone = value.replace(/[() .-]/g, "");
  if (!/^\+[1-9]\d{7,14}$/.test(phone))
    throw Error(
      "Use an email or include your phone country code, such as +91.",
    );
  return { phone };
}
export function callbackCode(raw) {
  const u = new URL(raw);
  if (
    u.protocol !== "studio.spliceleaf.editor:" ||
    u.host !== "auth" ||
    u.pathname !== "/callback" ||
    u.username ||
    u.password ||
    u.hash
  )
    return null;
  if (u.searchParams.has("error"))
    throw Error("Sign-in was cancelled or declined.");
  const codes = u.searchParams.getAll("code");
  return codes.length === 1 && codes[0] ? codes[0] : null;
}
export function cloudLogin(auth, native, browser, apple, google) {
  const checked = async (promise) => {
    const { data, error } = await promise;
    if (error) throw error;
    return data;
  };
  let pending = false;
  return {
    async start(provider) {
      if (!["google", "apple"].includes(provider))
        throw Error("Unknown provider");
      const bridge = provider === "apple" ? apple : google;
      if (native && bridge) {
        if (pending) throw Error("Sign-in is already in progress.");
        pending = true;
        try {
          const nonce = Array.from(
            crypto.getRandomValues(new Uint8Array(32)),
            (byte) => byte.toString(16).padStart(2, "0"),
          ).join("");
          const { token } = await bridge.authorize({ nonce });
          const name = provider === "apple" ? "Apple" : "Google";
          if (!token) throw Error(name + " returned no identity token.");
          const data = await checked(
            auth.signInWithIdToken({ provider, token, nonce }),
          );
          if (!data?.session?.user?.id)
            throw Error(name + " sign-in did not create a session.");
          return true;
        } finally {
          pending = false;
        }
      }
      const data = await checked(
        auth.signInWithOAuth({
          provider,
          options: {
            skipBrowserRedirect: true,
            redirectTo: native
              ? redirect
              : location.origin + import.meta.env.BASE_URL,
          },
        }),
      );
      if (native) await browser.open({ url: data.url });
      else location.assign(data.url);
    },
    async resume(url) {
      const code = callbackCode(url);
      if (!code || pending) return false;
      pending = true;
      try {
        await checked(auth.exchangeCodeForSession(code));
        return true;
      } finally {
        pending = false;
        await browser.close().catch(() => {});
      }
    },
    send(data) {
      return checked(
        auth.signInWithOtp({ ...data, options: { shouldCreateUser: true } }),
      );
    },
    verify(data, value) {
      const token = value.trim();
      if (!/^\d{6,10}$/.test(token))
        throw Error("Enter the numeric code you received.");
      return checked(
        auth.verifyOtp({ ...data, token, type: data.phone ? "sms" : "email" }),
      );
    },
  };
}
