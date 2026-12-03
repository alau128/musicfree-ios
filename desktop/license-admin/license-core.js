const crypto = require("crypto");
const fs = require("fs");

const DEFAULT_KEY = process.env.AL_LICENSE_KEY || "D:\\ALRecords-Dev\\license\\private-key.pem";
const DEFAULT_PUB = process.env.AL_LICENSE_PUB || "D:\\ALRecords-Dev\\license\\public-key.pem";

function canonical(obj) {
  const sorted = {};
  Object.keys(obj).sort().forEach(k => { sorted[k] = obj[k]; });
  return JSON.stringify(sorted);
}

function normalizeDevice(raw) {
  let v = String(raw || "").toUpperCase().replace(/[^0-9A-F]/g, "");
  if (v.length === 24) v = v.match(/.{4}/g).join("-");
  return v;
}

function issueLicense({ device, days = 30, plan = "personal", note = "", keyPath = DEFAULT_KEY }) {
  const normalized = normalizeDevice(device);
  if (!/^[0-9A-F]{4}(-[0-9A-F]{4}){5}$/.test(normalized)) {
    throw new Error("设备码格式应为 6 组 4 位十六进制，例如 105B-F999-DBB6-E305-5AAA-6CF5");
  }
  const nDays = Number(days);
  if (!Number.isFinite(nDays) || nDays < 1 || nDays > 3650) {
    throw new Error("有效天数需在 1–3650 之间");
  }
  if (!fs.existsSync(keyPath)) {
    throw new Error("私钥不存在：" + keyPath);
  }
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    v: 1,
    license_id: "lic_" + crypto.randomUUID(),
    device: normalized,
    plan: String(plan || "personal"),
    issued_at: now,
    expires_at: now + Math.round(nDays) * 86400,
    features: ["source", "lyrics", "search"]
  };
  if (note) payload.note = String(note);
  const sig = crypto.sign(
    null,
    Buffer.from(canonical(payload), "utf8"),
    fs.readFileSync(keyPath)
  ).toString("base64");
  return { payload, sig };
}

function inspectLicense(license, pubPath = DEFAULT_PUB) {
  if (!license || typeof license !== "object" || !license.payload || typeof license.sig !== "string") {
    throw new Error("许可证格式错误");
  }
  if (!fs.existsSync(pubPath)) {
    throw new Error("公钥不存在：" + pubPath);
  }
  const ok = crypto.verify(
    null,
    Buffer.from(canonical(license.payload), "utf8"),
    fs.readFileSync(pubPath),
    Buffer.from(license.sig, "base64")
  );
  return { signatureValid: ok, payload: license.payload };
}

module.exports = {
  DEFAULT_KEY,
  DEFAULT_PUB,
  canonical,
  normalizeDevice,
  issueLicense,
  inspectLicense
};