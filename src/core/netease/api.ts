/**
 * 网易云账号接口（二维码登录 / Cookie 登录 / 每日推荐 / 我的歌单）。
 * 协议对齐桌面端 server/server.js：eapi(PC 身份, type=3) 优先，失败回退 web 流程。
 */
import axios, { AxiosResponse } from "axios";
import { eapiEncrypt, weapiEncrypt } from "./crypto";
import * as session from "./session";
import type { INeteaseAccount } from "./session";

export const NETEASE_PLATFORM = "网易云音乐自建";
export const OFFICIAL = "https://music.163.com";
const EAPI_HOST = "https://interfacepc.music.163.com";
const USER_AGENT =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const EAPI_UA =
    "Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Safari/537.36 Chrome/91.0.4472.164 NeteaseMusicDesktop/3.1.29.205117";
const TIMEOUT = 20000;

export class NeteaseAuthError extends Error {
    code = "netease_login_required";
}

function encodeForm(data: Record<string, any>): string {
    return Object.keys(data)
        .map(
            key =>
                `${encodeURIComponent(key)}=${encodeURIComponent(
                    String(data[key] ?? ""),
                )}`,
        )
        .join("&");
}

function absorb(res: AxiosResponse) {
    const headers: any = res.headers || {};
    session.absorbSetCookie(headers["set-cookie"] ?? headers["Set-Cookie"]);
}

function baseHeaders(): Record<string, string> {
    const headers: Record<string, string> = {
        "User-Agent": USER_AGENT,
        Referer: OFFICIAL + "/",
    };
    const cookie = session.cookieHeader();
    if (cookie) {
        headers.Cookie = cookie;
    }
    return headers;
}

export async function ncmGet(
    path: string,
    params?: Record<string, any>,
    timeout = TIMEOUT,
): Promise<AxiosResponse> {
    const url = path.startsWith("http") ? path : OFFICIAL + path;
    const res = await axios.get(url, {
        params,
        headers: baseHeaders(),
        timeout,
        validateStatus: () => true,
    });
    absorb(res);
    return res;
}

export async function ncmWeapi(
    path: string,
    payload: Record<string, any>,
    timeout = TIMEOUT,
): Promise<AxiosResponse> {
    const cookie = session.cookieHeader();
    const csrf = (cookie.match(/_csrf=([^;]+)/) || [])[1] || "";
    const body = weapiEncrypt({ ...payload, csrf_token: csrf });
    const headers = baseHeaders();
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    const res = await axios.post(OFFICIAL + path, encodeForm(body), {
        headers,
        timeout,
        validateStatus: () => true,
    });
    absorb(res);
    return res;
}

async function ncmPost(
    path: string,
    body: string,
    timeout = TIMEOUT,
): Promise<AxiosResponse> {
    const headers = baseHeaders();
    headers["Content-Type"] = "application/x-www-form-urlencoded";
    const res = await axios.post(OFFICIAL + path, body, {
        headers,
        timeout,
        validateStatus: () => true,
    });
    absorb(res);
    return res;
}

export async function eapiPost(
    uri: string,
    data: Record<string, any>,
    timeout = TIMEOUT,
): Promise<AxiosResponse> {
    const header = {
        osver: "Microsoft-Windows-10-Professional-build-19045-64bit",
        deviceId: session.getDeviceId(),
        os: "pc",
        appver: "3.1.17.204416",
        versioncode: "140",
        mobilename: "",
        buildver: String(Date.now()).slice(0, 10),
        resolution: "1920x1080",
        __csrf: session.getCookieMap().__csrf || "",
        channel: "netease",
        requestId: `${Date.now()}_${String(
            Math.floor(Math.random() * 10000),
        ).padStart(4, "0")}`,
    };
    const params = eapiEncrypt(uri, { ...data, e_r: false, header });
    const cookieParts = Object.entries(header).map(
        ([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`,
    );
    Object.entries(session.getCookieMap()).forEach(([k, v]) =>
        cookieParts.push(`${k}=${v}`),
    );
    const res = await axios.post(
        EAPI_HOST + "/eapi/" + uri.slice(5),
        encodeForm({ params }),
        {
            headers: {
                "User-Agent": EAPI_UA,
                "Content-Type": "application/x-www-form-urlencoded",
                Cookie: cookieParts.join("; "),
            },
            timeout,
            validateStatus: () => true,
        },
    );
    absorb(res);
    return res;
}

/**
 * 读取当前账号信息；Cookie 失效时抛 NeteaseAuthError。
 * 成功后会写入登录态与 neteaseAccountAtom。
 */
export async function fetchNeteaseAccount(): Promise<INeteaseAccount> {
    const res = await ncmGet("/api/nuser/account/get");
    const data = res.data || {};
    const profile = data.profile || {};
    const account = data.account || {};
    const previous = session.getNeteaseAccount();
    const uid = String(account.id || profile.userId || previous?.uid || "");
    if (!uid) {
        throw new NeteaseAuthError("登录已失效，请重新登录");
    }
    const acc: INeteaseAccount = {
        uid,
        nickname: profile.nickname || previous?.nickname || "网易云用户",
        avatar: profile.avatarUrl || previous?.avatar || "",
    };
    session.setNeteaseAccount(acc);
    session.saveSession();
    return acc;
}

/* ---------------- 二维码登录 ---------------- */

export type QrLoginFlow = "eapi" | "web";

export interface IQrLoginStart {
    key: string;
    url: string;
    flow: QrLoginFlow;
}

export interface IQrPollResult {
    code: number;
    message?: string;
    verify?: { url: string };
    account?: INeteaseAccount | null;
}

export async function createNeteaseQrKey(): Promise<IQrLoginStart> {
    let key = "";
    let flow: QrLoginFlow = "eapi";
    let lastError = "";
    try {
        const r = await eapiPost("/api/login/qrcode/unikey", { type: 3 });
        if (r.data && r.data.code === 200 && r.data.unikey) {
            key = r.data.unikey;
        } else {
            lastError = (r.data && (r.data.message || r.data.msg)) || "eapi unikey failed";
        }
    } catch (e: any) {
        lastError = e?.message || "eapi 请求失败";
    }
    if (!key) {
        try {
            const r = await ncmGet("/api/login/qrcode/unikey", { type: 1 });
            if (r.data && r.data.code === 200 && r.data.unikey) {
                key = r.data.unikey;
                flow = "web";
            } else {
                lastError += `；web: ${
                    (r.data && (r.data.message || r.data.msg)) || r.data?.code || "failed"
                }`;
            }
        } catch (e: any) {
            lastError += `；web: ${e?.message || "请求失败"}`;
        }
    }
    if (!key) {
        throw new Error("无法创建登录二维码：" + (lastError || "网络异常"));
    }
    return { key, url: OFFICIAL + "/login?codekey=" + key, flow };
}

/** 8821 风控：换取行为验证二维码链接（与桌面端一致） */
async function createRiskVerifyUrl(body: any): Promise<string | undefined> {
    const data = body && body.data;
    if (!data) {
        return undefined;
    }
    let params = data.params;
    if (typeof params === "string") {
        try {
            params = JSON.parse(params);
        } catch {
            params = null;
        }
    }
    if (!params || typeof params !== "object") {
        return undefined;
    }
    const vid = data.verifyId;
    const type = data.verifyType;
    const token = data.verifyToken;
    const evid = params.event_id;
    const sign = params.sign;
    if (vid == null || type == null || !token || !evid || !sign) {
        return undefined;
    }
    const paramsJson = JSON.stringify({ event_id: evid, sign });
    const r = await ncmWeapi("/weapi/frontrisk/verify/getqrcode", {
        verifyConfigId: String(vid),
        verifyType: String(type),
        token: String(token),
        params: paramsJson,
        size: 150,
    });
    const qrCode = r.data && r.data.data && r.data.data.qrCode;
    if (!qrCode) {
        return undefined;
    }
    return (
        "https://st.music.163.com/encrypt-pages?qrCode=" +
        encodeURIComponent(qrCode) +
        "&verifyToken=" +
        encodeURIComponent(token) +
        "&verifyId=" +
        encodeURIComponent(String(vid)) +
        "&verifyType=" +
        encodeURIComponent(String(type)) +
        "&params=" +
        encodeURIComponent(paramsJson)
    );
}

/**
 * 轮询扫码状态：800 过期 / 801 未扫码 / 802 已扫码待确认 / 803 成功 / 8821 风控验证
 */
export async function pollNeteaseQr(
    key: string,
    flow: QrLoginFlow,
): Promise<IQrPollResult> {
    const r =
        flow === "eapi"
            ? await eapiPost("/api/login/qrcode/client/login", { key, type: 3 })
            : await ncmGet("/api/login/qrcode/client/login", { key, type: 1 });
    const data = r.data || {};
    const code = Number(data.code || 0);
    if (code === 803) {
        try {
            await fetchNeteaseAccount();
        } catch {
            // Cookie 已写入，账号信息晚点再补
        }
        return { code, account: session.getNeteaseAccount() };
    }
    if (code === 8821) {
        let verifyUrl: string | undefined;
        try {
            verifyUrl = await createRiskVerifyUrl(data);
        } catch {
            verifyUrl = undefined;
        }
        return {
            code,
            message: data.message || "需要行为安全验证",
            verify: verifyUrl ? { url: verifyUrl } : undefined,
        };
    }
    return { code, message: data.message || data.msg };
}

export async function loginWithNeteaseCookie(
    raw: string,
): Promise<INeteaseAccount> {
    const text = String(raw || "")
        .trim()
        .replace(/^cookie\s*:\s*/i, "")
        .replace(/^["']|["']$/g, "")
        .trim();
    if (!text) {
        throw new Error("请粘贴 Cookie");
    }
    const parsed: Record<string, string> = {};
    text.split(/[;\n\r]+/).forEach(pair => {
        const s = pair.trim();
        const i = s.indexOf("=");
        if (i > 0) {
            const k = s.slice(0, i).trim();
            const v = s.slice(i + 1).trim();
            if (k) {
                parsed[k] = v;
            }
        }
    });
    if (!Object.keys(parsed).length) {
        throw new Error("Cookie 格式无法识别");
    }
    if (!parsed.MUSIC_U && !parsed.MUSIC_A) {
        throw new Error(
            "Cookie 里没有 MUSIC_U，请确认复制的是已登录网页版的完整 Cookie",
        );
    }
    const previousCookie = { ...session.getCookieMap() };
    const previousAccount = session.getNeteaseAccount();
    session.replaceCookieMap(parsed);
    session.setNeteaseAccount(null);
    try {
        const acc = await fetchNeteaseAccount();
        return acc;
    } catch (e: any) {
        session.replaceCookieMap(previousCookie);
        session.setNeteaseAccount(previousAccount);
        session.saveSession();
        throw new Error("Cookie 登录失败：" + (e?.message || "无法读取账号"));
    }
}

/* ---------------- 每日推荐 / 我的歌单 ---------------- */

export function localDateKey(date = new Date()): string {
    const y = date.getFullYear();
    const m = `${date.getMonth() + 1}`.padStart(2, "0");
    const d = `${date.getDate()}`.padStart(2, "0");
    return `${y}-${m}-${d}`;
}

export function songToMusicItem(song: any): IMusic.IMusicItem {
    const album = song.al || song.album || {};
    const artists = song.ar || song.artists || [];
    return {
        id: String(song.id),
        platform: NETEASE_PLATFORM,
        title: song.name || "未知歌曲",
        artist:
            artists
                .map((a: any) => a && a.name)
                .filter(Boolean)
                .join("/") || "未知歌手",
        artistId: String((artists[0] && artists[0].id) || ""),
        album: album.name || "",
        albumId: String(album.id || ""),
        artwork: album.picUrl || "",
        duration: Math.floor(Number(song.dt || song.duration || 0) / 1000),
    };
}

export async function fetchNeteaseDailySongs(): Promise<IMusic.IMusicItem[]> {
    const r = await ncmWeapi("/weapi/v3/discovery/recommend/songs", {
        limit: 30,
        offset: 0,
        total: true,
        n: 1000,
    });
    const data = r.data || {};
    if (data.code === 301 || data.code === 302) {
        throw new NeteaseAuthError("登录已失效，请重新登录");
    }
    const songs =
        data.data && Array.isArray(data.data.dailySongs)
            ? data.data.dailySongs
            : null;
    if (data.code !== 200 || !songs) {
        const message = data.message || data.msg || "每日推荐读取失败";
        throw new Error(message + (data.code ? `（${data.code}）` : ""));
    }
    return songs.map(songToMusicItem);
}

export interface INeteaseUserPlaylist {
    id: string;
    title: string;
    coverImg: string;
    worksNum: number;
    creator: string;
    subscribed: boolean;
    description: string;
}

export async function fetchNeteaseUserPlaylists(): Promise<INeteaseUserPlaylist[]> {
    let acc = session.getNeteaseAccount();
    if (!acc) {
        acc = await fetchNeteaseAccount();
    }
    const r = await ncmGet("/api/user/playlist", {
        uid: acc.uid,
        limit: 1000,
        offset: 0,
    });
    const data = r.data || {};
    if (data.code === 301 || data.code === 302) {
        throw new NeteaseAuthError("登录已失效，请重新登录");
    }
    const list = (r.data && r.data.playlist) || [];
    return list.map((x: any) => ({
        id: String(x.id),
        title: x.name || "未命名歌单",
        coverImg: x.coverImgUrl || x.coverImg || "",
        worksNum: Number(x.trackCount || 0),
        creator: (x.creator && x.creator.nickname) || "",
        subscribed: !!x.subscribed,
        description: x.description || "",
    }));
}

async function fetchNeteaseSongDetails(ids: string[]): Promise<any[]> {
    const out: any[] = [];
    for (let i = 0; i < ids.length; i += 100) {
        const chunk = ids.slice(i, i + 100);
        const body =
            "c=" +
            encodeURIComponent(JSON.stringify(chunk.map(id => ({ id }))));
        const r = await ncmPost("/api/v3/song/detail", body);
        const songs = (r.data && r.data.songs) || [];
        songs.forEach((song: any) => out.push(song));
    }
    return out;
}

/** 读取网易云歌单全部曲目（带登录 Cookie，可读私密/收藏歌单） */
export async function fetchNeteasePlaylistTracks(
    playlistId: string,
): Promise<IMusic.IMusicItem[]> {
    const r = await ncmGet("/api/v6/playlist/detail", {
        id: playlistId,
        n: 1000,
    });
    const data = r.data || {};
    if (data.code === 301 || data.code === 302) {
        throw new NeteaseAuthError("登录已失效，请重新登录");
    }
    const pl = data.playlist;
    if (!pl) {
        throw new Error("歌单不可见或不存在");
    }
    let rawSongs: any[] = Array.isArray(pl.tracks) ? pl.tracks.slice() : [];
    const trackIds: string[] = (pl.trackIds || [])
        .map((t: any) => (t && t.id != null ? String(t.id) : ""))
        .filter(Boolean);
    const have = new Set(rawSongs.map((s: any) => String(s && s.id)));
    const missing = trackIds.filter(id => !have.has(id));
    if (missing.length) {
        const extra = await fetchNeteaseSongDetails(missing);
        rawSongs = rawSongs.concat(extra);
    }
    if (trackIds.length) {
        const byId = new Map<string, any>();
        rawSongs.forEach(s => {
            if (s && s.id != null) {
                byId.set(String(s.id), s);
            }
        });
        const ordered = trackIds
            .map(id => byId.get(id))
            .filter(Boolean) as any[];
        if (ordered.length) {
            rawSongs = ordered;
        }
    }
    return rawSongs
        .filter(s => s && s.id != null)
        .map(songToMusicItem);
}