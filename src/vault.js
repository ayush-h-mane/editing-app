const enc = new TextEncoder(),
  dec = new TextDecoder();
const bytes = (n) => crypto.getRandomValues(new Uint8Array(n));
let session;
export const signedIn = () => session?.email;
async function seal(key, data) {
  const iv = bytes(12);
  return {
    iv,
    data: await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data),
  };
}
const open = (key, v) =>
  crypto.subtle.decrypt({ name: "AES-GCM", iv: v.iv }, key, v.data);
export async function login(email, password, create, request) {
  email = email.toLowerCase().trim();
  if (!/^\S+@[^@\s]+\.\S+$/.test(email) || password.length < 12)
    throw Error(
      "Enter an email address and a password of at least 12 characters.",
    );
  const existing = await request("profiles", "get", email);
  if (create && existing) throw Error("This device already has that profile.");
  const salt = existing?.salt || bytes(16);
  const material = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600000, salt },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  if (create)
    await request(
      "profiles",
      "add",
      { salt, check: await seal(key, enc.encode(email)) },
      email,
    );
  else
    try {
      if (!existing || dec.decode(await open(key, existing.check)) !== email)
        throw Error();
    } catch {
      throw Error("Email or password did not match a profile on this device.");
    }
  session = { email, key };
}
export async function vault(request, method, arg, name) {
  if (!session) return request("drafts", method, arg, name);
  const { email, key } = session;
  const range = IDBKeyRange.bound([email], [email, []]);
  const records = await request("private", "getAllKeys", range);
  const names = await Promise.all(
    records.map(async (k) =>
      dec.decode(await open(key, await request("names", "get", k))),
    ),
  );
  if (method === "getAllKeys") return names;
  const i = names.indexOf(method === "put" ? name : arg);
  if (method === "get") {
    const v = await request("private", "get", records[i]);
    const { state, meta } = JSON.parse(dec.decode(await open(key, v.info)));
    const files = [];
    for (const [j, [id, n, type]] of meta.entries())
      files.push([id, new File([await open(key, v.files[j])], n, { type })]);
    return { state, files };
  }
  const id = records[i] || [email, crypto.randomUUID()];
  const meta = arg.files.map(([id, f]) => [id, f.name, f.type]);
  const info = await seal(
    key,
    enc.encode(JSON.stringify({ state: arg.state, meta })),
  );
  const files = [];
  for (const [, file] of arg.files)
    files.push(await seal(key, await file.arrayBuffer()));
  if (i < 0)
    await request("names", "put", await seal(key, enc.encode(name)), id);
  await request("private", "put", { info, files }, id);
}
