/**
 * 网易云账号登录态：Cookie(MMKV) + 当前账号信息 + eapi 设备号
 */
import getOrCreateMMKV from "@/utils/getOrCreateMMKV";
import { safeParse, safeStringify } from "@/utils/jsonUtil";
import { atom, getDefaultStore } from "jotai";
import { randomDeviceId } from "./crypto";

export interface INeteaseAccount {
    uid: string;
    nickname: string;
    avatar: string;
}

interface INeteaseSession {
    cookie: Record<string, string>;
    account: INeteaseAccount | null;
}

const store = getOrCreateMMKV("netease.account");
const COOKIE_KEY = "cookie";
const ACCOUNT_KEY = "account";
const DEVICE_KEY = "deviceId";

const session: INeteaseSession = {
    cookie: (safeParse(store.getString(COOKIE_KEY)) as Record<string, string>) || {},
    account: (safeParse(store.getString(ACCOUNT_KEY)) as INeteaseAccount) || null,
};

let deviceIdCache = store.getString(DEVICE_KEY) || "";
if (!deviceIdCache) {
    deviceIdCache = randomDeviceId();
    store.set(DEVICE_KEY, deviceIdCache);
}

/** 账号状态（原子），供抽屉 / 页面响应式读取 */
export const neteaseAccountAtom = atom<INeteaseAccount | null>(session.account);

export function getDeviceId(): string {
    return deviceIdCache;
}

export function getNeteaseAccount(): INeteaseAccount | null {
    return session.account;
}

export function getCookieMap(): Record<string, string> {
    return session.cookie;
}

export function cookieHeader(): string {
    return Object.entries(session.cookie || {})
        .map(([k, v]) => `${k}=${v}`)
        .join("; ");
}

export function hasNeteaseCookie(): boolean {
    return !!(session.cookie.MUSIC_U || session.cookie.MUSIC_A);
}

/** 插件通过 env.getNeteaseCookie 读取当前登录 Cookie */
export function getNeteaseCookieHeader(): string {
    return hasNeteaseCookie() ? cookieHeader() : "";
}

export function saveSession() {
    store.set(COOKIE_KEY, safeStringify(session.cookie));
    if (session.account) {
        store.set(ACCOUNT_KEY, safeStringify(session.account));
    } else {
        store.delete(ACCOUNT_KEY);
    }
}

export function replaceCookieMap(next: Record<string, string>) {
    Object.keys(session.cookie).forEach(k => delete session.cookie[k]);
    Object.assign(session.cookie, next);
}

export function setNeteaseAccount(account: INeteaseAccount | null) {
    session.account = account;
    getDefaultStore().set(neteaseAccountAtom, account);
}

export function clearNeteaseSession() {
    Object.keys(session.cookie).forEach(k => delete session.cookie[k]);
    setNeteaseAccount(null);
    store.delete(COOKIE_KEY);
    store.delete(ACCOUNT_KEY);
}

/** 吸收 Set-Cookie 响应头（兼容 RN 的逗号拼接格式与单条字符串） */
export function absorbSetCookie(raw: any) {
    if (!raw) {
        return;
    }
    const list: string[] = Array.isArray(raw) ? raw : [String(raw)];
    list.forEach(item => {
        // 一条字符串里可能用逗号拼接了多个 cookie（只取每条开头的 name=value）
        String(item)
            .split(/,(?=\s*[^;,=\s]+=)/)
            .forEach(part => {
                const pair = part.split(";")[0].trim();
                const i = pair.indexOf("=");
                if (i > 0) {
                    const name = pair.slice(0, i).trim();
                    const value = pair.slice(i + 1).trim();
                    if (name) {
                        session.cookie[name] = value;
                    }
                }
            });
    });
}