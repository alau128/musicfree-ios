#!/usr/bin/env node
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const core = require("./license-core");

function arg(name, fallback) {
  const i = process.argv.indexOf("--" + name);
  return i >= 0 ? process.argv[i + 1] : fallback;
}
function has(name) {
  return process.argv.includes("--" + name);
}
function usage() {
  console.error(`AL Records license admin

  node license-admin.js keygen [--key <private.pem>] [--pub <public.pem>] [--force]
  node license-admin.js issue --device <DEVICE-CODE> [--days 30] [--plan personal]
                               [--note "..."] [--key <private.pem>] [--out license.json]
  node license-admin.js inspect <license.json> [--pub <public.pem>]
`);
  process.exit(1);
}

const cmd = process.argv[2];
if (cmd === "keygen") {
  const keyPath = arg("key", core.DEFAULT_KEY);
  const pubPath = arg("pub", core.DEFAULT_PUB);
  if (fs.existsSync(keyPath) && !has("force")) {
    console.error("Private key already exists: " + keyPath);
    console.error("Use --force only if you intend to replace it (all old licenses become invalid).");
    process.exit(2);
  }
  fs.mkdirSync(path.dirname(keyPath), { recursive: true });
  fs.mkdirSync(path.dirname(pubPath), { recursive: true });
  const pair = crypto.generateKeyPairSync("ed25519");
  fs.writeFileSync(keyPath, pair.privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
  fs.writeFileSync(pubPath, pair.publicKey.export({ type: "spki", format: "pem" }));
  console.log("Private key: " + keyPath);
  console.log("Public key:  " + pubPath);
  console.log("\nPublic key PEM (embed in server.js):\n" + pair.publicKey.export({ type: "spki", format: "pem" }));
} else if (cmd === "issue") {
  const device = arg("device", "");
  if (!device) { console.error("--device is required"); usage(); }
  try {
    const license = core.issueLicense({
      device,
      days: Number(arg("days", "30")),
      plan: arg("plan", "personal"),
      note: arg("note", ""),
      keyPath: arg("key", core.DEFAULT_KEY)
    });
    const out = arg("out", "license.json");
    const json = JSON.stringify(license, null, 2);
    fs.writeFileSync(out, json);
    console.error("Issued license for " + license.payload.device);
    console.error("Expires: " + new Date(license.payload.expires_at * 1000).toISOString());
    console.error("Output:  " + path.resolve(out));
    if (has("stdout")) console.log(json);
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
} else if (cmd === "inspect") {
  const file = process.argv[3];
  if (!file) usage();
  try {
    const license = JSON.parse(fs.readFileSync(file, "utf8"));
    console.log(JSON.stringify(core.inspectLicense(license, arg("pub", core.DEFAULT_PUB)), null, 2));
  } catch (e) {
    console.error(e.message);
    process.exit(2);
  }
} else {
  usage();
}