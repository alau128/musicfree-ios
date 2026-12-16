// 项目未安装 @types/jest，这里声明测试运行器全局
declare const describe: (name: string, fn: () => void) => void;
declare const it: (name: string, fn: () => void) => void;
declare const expect: (actual: any) => any;

import { eapiEncrypt, EAPI_KEY, md5Hex, WEAPI_MODULUS_HEX, weapiEncrypt } from "../crypto";

const nodeCrypto = require("crypto");

const PRESET_KEY = "0CoJUm6Qyw8W8jud";
const IV = "0102030405060708";
const PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQDgtQn2JZ34ZC28NWYpAUd98iZ37BUrX/aKzmFbt7clFSs6sXqHauqKWqdtLkF2KexO40H1YTX8z2lSgBBOAxLsvaklV8k4cBFK9snQXE9/DDaFt6Rr7iVZMldczhC0JNgTz+SHXT6CBHuX3e9SdB1Ua44oncaTWz7OBGLbCiK45wIDAQAB
-----END PUBLIC KEY-----`;

function nodeAesCbcBase64(text: string, key: string) {
    const cipher = nodeCrypto.createCipheriv(
        "aes-128-cbc",
        Buffer.from(key, "utf8"),
        Buffer.from(IV, "utf8"),
    );
    return Buffer.concat([
        cipher.update(text, "utf8"),
        cipher.final(),
    ]).toString("base64");
}

function decryptAesCbcBase64(text: string, key: string, iv: string) {
    const decipher = nodeCrypto.createDecipheriv(
        "aes-128-cbc",
        Buffer.from(key, "utf8"),
        Buffer.from(iv, "utf8"),
    );
    return Buffer.concat([
        decipher.update(Buffer.from(text, "base64")),
        decipher.final(),
    ]).toString("utf8");
}

describe("netease crypto", () => {
    it("weapi params 与 Node AES-128-CBC 双层加密一致", () => {
        const payload = { ids: "[2669440578]", br: 320000, csrf_token: "abc" };
        const secretKey = "AbCdEfGhIjKlMnOp";
        const text = JSON.stringify(payload);
        const expected = nodeAesCbcBase64(
            nodeAesCbcBase64(text, PRESET_KEY),
            secretKey,
        );
        const result = weapiEncrypt(payload, secretKey);
        expect(result.params).toBe(expected);
    });

    it("weapi encSecKey 与 Node RSA 无填充模幂一致（256 位 hex）", () => {
        const secretKey = "AbCdEfGhIjKlMnOp";
        const result = weapiEncrypt({ a: 1 }, secretKey);
        const reversed = Buffer.from(
            secretKey.split("").reverse().join(""),
            "utf8",
        );
        const padded = Buffer.concat([Buffer.alloc(128 - reversed.length), reversed]);
        const expected = nodeCrypto
            .publicEncrypt(
                { key: PUBLIC_KEY, padding: nodeCrypto.constants.RSA_NO_PADDING },
                padded,
            )
            .toString("hex");
        expect(result.encSecKey).toBe(expected);
        expect(result.encSecKey).toHaveLength(256);
        expect(WEAPI_MODULUS_HEX).toHaveLength(256);
    });

    it("weapi 随机密钥输出可被逆向解回原文", () => {
        const payload = { s: "周杰伦", type: 1, offset: 0, limit: 30 };
        const { encSecKey } = weapiEncrypt(payload);
        expect(encSecKey).toMatch(/^[0-9a-f]{256}$/);
        // 测试里拿不到随机 secretKey，但可用已知固定 key 验证可逆性
        const fixed = weapiEncrypt(payload, "0123456789abcdef");
        const middle = decryptAesCbcBase64(fixed.params, "0123456789abcdef", IV);
        const plain = decryptAesCbcBase64(middle, PRESET_KEY, IV);
        expect(JSON.parse(plain)).toEqual(payload);
    });

    it("eapi params 与 Node AES-128-ECB + MD5 签名一致", () => {
        const uri = "/api/login/qrcode/unikey";
        const payload = { type: 3, e_r: false, header: { os: "pc" } };
        const text = JSON.stringify(payload);
        const digest = nodeCrypto
            .createHash("md5")
            .update(`nobody${uri}use${text}md5forencrypt`, "utf8")
            .digest("hex");
        const raw = `${uri}-36cd479b6b5-${text}-36cd479b6b5-${digest}`;
        const cipher = nodeCrypto.createCipheriv(
            "aes-128-ecb",
            Buffer.from(EAPI_KEY, "utf8"),
            null,
        );
        cipher.setAutoPadding(true);
        const expected = Buffer.concat([
            cipher.update(raw, "utf8"),
            cipher.final(),
        ])
            .toString("hex")
            .toUpperCase();
        expect(eapiEncrypt(uri, payload)).toBe(expected);
    });

    it("md5Hex 与 Node createHash 一致", () => {
        expect(md5Hex("nobody/api/login/qrcode/unikeyuse{}md5forencrypt")).toBe(
            nodeCrypto
                .createHash("md5")
                .update("nobody/api/login/qrcode/unikeyuse{}md5forencrypt")
                .digest("hex"),
        );
    });
});