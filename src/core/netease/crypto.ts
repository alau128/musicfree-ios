/**
 * 网易云 weapi / eapi 加密（纯 JS，无原生依赖）。
 * 算法与桌面端 server/server.js 保持一致：
 * - weapi: AES-128-CBC 两层 + 无填充 RSA（big-integer 做模幂）
 * - eapi: AES-128-ECB + MD5 签名
 */
import CryptoJS from "crypto-js";
import bigInt from "big-integer";

const WEAPI_PRESET_KEY = "0CoJUm6Qyw8W8jud";
const WEAPI_IV = "0102030405060708";
const WEAPI_BASE62 =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
/** 网易云 weapi 公钥的模数（1024 bit，hex） */
export const WEAPI_MODULUS_HEX =
    "e0b509f6259df8642dbc35662901477df22677ec152b5ff68ace615bb7b725152b3ab17a876aea8a5aa76d2e417629ec4ee341f56135fccf695280104e0312ecbda92557c93870114af6c9d05c4f7f0c3685b7a46bee255932575cce10b424d813cfe4875d3e82047b97ddef52741d546b8e289dc6935b3ece0462db0a22b8e7";
const WEAPI_RSA_EXPONENT = 65537;
export const EAPI_KEY = "e82ckenh8dichen8";

function aesCbcBase64(text: string, key: string): string {
    const encrypted = CryptoJS.AES.encrypt(
        CryptoJS.enc.Utf8.parse(text),
        CryptoJS.enc.Utf8.parse(key),
        {
            iv: CryptoJS.enc.Utf8.parse(WEAPI_IV),
            mode: CryptoJS.mode.CBC,
            padding: CryptoJS.pad.Pkcs7,
        },
    );
    return CryptoJS.enc.Base64.stringify(encrypted.ciphertext);
}

function randomSecretKey(): string {
    let key = "";
    for (let i = 0; i < 16; i++) {
        key += WEAPI_BASE62.charAt(Math.floor(Math.random() * WEAPI_BASE62.length));
    }
    return key;
}

function strToHex(text: string): string {
    let out = "";
    for (let i = 0; i < text.length; i++) {
        out += text.charCodeAt(i).toString(16).padStart(2, "0");
    }
    return out;
}

/** weapi 加密；secretKey 可传入以便测试时得到确定输出 */
export function weapiEncrypt(
    payload: Record<string, any>,
    secretKey?: string,
): { params: string; encSecKey: string } {
    const text = JSON.stringify(payload);
    const key = secretKey ?? randomSecretKey();
    const params = aesCbcBase64(aesCbcBase64(text, WEAPI_PRESET_KEY), key);
    // 128 字节明文块 = 前导 0 + 反转后的 16 字节 secretKey
    const reversed = key.split("").reverse().join("");
    const blockHex =
        "0".repeat((128 - reversed.length) * 2) + strToHex(reversed);
    const encSecKey = bigInt(blockHex, 16)
        .modPow(bigInt(WEAPI_RSA_EXPONENT), bigInt(WEAPI_MODULUS_HEX, 16))
        .toString(16)
        .padStart(256, "0");
    return { params, encSecKey };
}

export function md5Hex(text: string): string {
    return CryptoJS.MD5(text).toString(CryptoJS.enc.Hex);
}

/** eapi 参数：返回大写 hex 的 params 字段 */
export function eapiEncrypt(uri: string, payloadWithHeader: Record<string, any>): string {
    const text = JSON.stringify(payloadWithHeader);
    const digest = md5Hex(`nobody${uri}use${text}md5forencrypt`);
    const raw = `${uri}-36cd479b6b5-${text}-36cd479b6b5-${digest}`;
    const encrypted = CryptoJS.AES.encrypt(
        CryptoJS.enc.Utf8.parse(raw),
        CryptoJS.enc.Utf8.parse(EAPI_KEY),
        {
            mode: CryptoJS.mode.ECB,
            padding: CryptoJS.pad.Pkcs7,
        },
    );
    return CryptoJS.enc.Hex.stringify(encrypted.ciphertext).toUpperCase();
}

/** 生成随机 eapi deviceId（52 位大写 hex） */
export function randomDeviceId(): string {
    let id = "";
    for (let i = 0; i < 52; i++) {
        id += Math.floor(Math.random() * 16).toString(16).toUpperCase();
    }
    return id;
}