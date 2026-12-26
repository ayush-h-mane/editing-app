import { execFileSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { pathToFileURL } from "node:url";

function unique(values, name) {
  const choices = new Set(values);
  if (choices.size !== 1)
    throw Error("No unique match. Set " + name + " explicitly.");
  return [...choices][0];
}
export function connectedPhone(devices) {
  return unique(
    devices
      .filter(
        (d) =>
          d.available === true &&
          d.simulator === false &&
          d.interface === "usb" &&
          d.platform === "com.apple.platform.iphoneos" &&
          /^iPhone/.test(d.modelCode) &&
          /^[a-fA-F0-9-]{20,40}$/.test(d.identifier),
      )
      .map((d) => d.identifier),
    "IPHONE_UDID",
  );
}
export function developmentTeam(identities, certs) {
  const signing = new Set(
    [
      ...identities.matchAll(
        /^\s*\d+\)\s+([A-F0-9]{40})\s+"Apple Development:/gm,
      ),
    ].map((m) => m[1]),
  );
  const teams = [];
  for (const cert of certs) {
    if (!signing.has(cert.fingerprint.replaceAll(":", ""))) continue;
    const team = cert.subject.match(/^OU=([A-Z0-9]{10})$/m)?.[1];
    if (team) teams.push(team);
  }
  return unique(teams, "APPLE_TEAM_ID");
}
function run(tool, ...args) {
  return execFileSync(tool, args, {
    encoding: "utf8",
    timeout: 30000,
    maxBuffer: 4 * 1024 * 1024,
  });
}
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    if (process.argv[2] === "device") {
      console.log(connectedPhone(JSON.parse(run("xcrun", "xcdevice", "list"))));
    } else if (process.argv[2] === "team") {
      const identities = run(
        "security",
        "find-identity",
        "-v",
        "-p",
        "codesigning",
      );
      const publicCerts = run(
        "security",
        "find-certificate",
        "-a",
        "-c",
        "Apple Development",
        "-p",
      );
      const chain =
        publicCerts.match(
          /-----BEGIN CERTIFICATE-----[\s\S]*?-----END CERTIFICATE-----/g,
        ) ?? [];
      console.log(
        developmentTeam(
          identities,
          chain.map((pem) => new X509Certificate(pem)),
        ),
      );
    } else throw Error("Specify device or team.");
  } catch (e) {
    console.error(
      e.message.startsWith("No unique")
        ? e.message
        : "Check Xcode, its signed-in team and the paired iPhone.",
    );
    process.exitCode = 1;
  }
}
