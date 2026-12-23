// 自建网易云插件：无混淆，搜索/歌词/歌单导入走网易云官方接口，
// 播放取链合并多路备源（官方 + 社区方案实测可用的 cxzja / dm.jfjt.cc / GD Studio），
// 按文件头验证真实档位（母带 24bit/192kHz、无损 FLAC、320K、128K）。
const axios = require("axios");

const PLATFORM = "网易云音乐自建";
const OFFICIAL = "https://music.163.com";
const USER_AGENT =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const HEADERS = {
    "User-Agent": USER_AGENT,
    Referer: OFFICIAL + "/",
};
// 第三方直连源（不依赖音乐 App 运行环境，桌面/移动端通用）
const RELAY_CXZJA = "https://api.cxzja.cn/api/wymusic";
const RELAY_CXZJA_TOKEN = "8d5fb2894cf249e0f09e00f8e57e130c";
const RELAY_DM = "https://dm.jfjt.cc/Song_V1";
const RELAY_GD = "https://music-api.gdstudio.xyz/api.php";
// 插件自身的外链（移动端 MusicFree「更新插件」会读取 srcUrl）
const PLUGIN_SELF_URL =
    "https://modelscope.cn/models/again121212/almusic-desktop-builds/resolve/master/netease-clean.js";

// 登录态 Cookie：优先用插件自定义变量里的 cookie，其次由 App 注入当前网易云账号
// （见 plugin.ts 的 env.getNeteaseCookie）。取链与登录态彻底解耦：
// 仅读取歌单相关接口（fetchPlaylistDetail / fetchSongsByIds）带 Cookie，
// 用于读取自己账号的私密/订阅歌单；取链、搜索、专辑、榜单、歌词一律匿名。
function accountCookie() {
    try {
        const uv = env && env.userVariables;
        if (uv && uv.cookie) {
            return String(uv.cookie).trim();
        }
        if (env && typeof env.getNeteaseCookie === "function") {
            return String(env.getNeteaseCookie() || "").trim();
        }
    } catch (e) {}
    return "";
}

function authHeaders() {
    const cookie = accountCookie();
    return cookie ? Object.assign({}, HEADERS, { Cookie: cookie }) : HEADERS;
}

function toItem(song) {
    const album = song.al || song.album || {};
    const artists = song.ar || song.artists || [];
    return {
        id: String(song.id),
        platform: PLATFORM,
        title: song.name || "未知歌曲",
        artist:
            artists
                .map(a => a && a.name)
                .filter(Boolean)
                .join("/") || "未知歌手",
        artistId: String((artists[0] && artists[0].id) || ""),
        album: album.name || "",
        albumId: String(album.id || ""),
        artwork: album.picUrl || "",
        duration: Math.floor(Number(song.dt || song.duration || 0) / 1000),
    };
}

function toAlbumItem(album) {
    const artistList = (album.artists || [])
        .map(it => it && it.name)
        .filter(Boolean);
    if (!artistList.length && album.artist && album.artist.name) {
        artistList.push(album.artist.name);
    }
    const primaryArtist = (album.artists || [])[0] || album.artist || {};
    return {
        id: String(album.id),
        platform: PLATFORM,
        title: album.name || "未知专辑",
        artist: artistList.join("/") || "未知歌手",
        artistId: String(primaryArtist.id || ""),
        artwork: album.picUrl || album.blurPicUrl || "",
        description: album.description || album.briefDesc || "",
        company: album.company || "",
        subType: album.subType || "",
        worksNum: Number(album.size || 0),
        date: album.publishTime
            ? new Date(album.publishTime).toISOString().slice(0, 10)
            : undefined,
    };
}

function toArtistItem(artist) {
    return {
        id: String(artist.id),
        platform: PLATFORM,
        name: artist.name || "未知艺人",
        avatar: artist.picUrl || artist.img1v1Url || "",
        description: artist.briefDesc || (artist.alias || []).join(" / "),
        worksNum: Number(artist.musicSize || artist.albumSize || 0),
        musicSize: Number(artist.musicSize || 0),
        albumSize: Number(artist.albumSize || 0),
        fans: Number(artist.fansSize || 0) || undefined,
    };
}

function toPlaylistItem(playlist) {
    return {
        id: String(playlist.id),
        platform: PLATFORM,
        title: playlist.name || "未知歌单",
        artist: (playlist.creator && playlist.creator.nickname) || "",
        artwork: playlist.coverImgUrl || playlist.coverImg || "",
        description: playlist.description || "",
        worksNum: Number(playlist.trackCount || 0),
        playCount: Number(playlist.playCount || 0),
        updateTime: playlist.updateTime || 0,
    };
}

function tagItem(id, title) {
    return { id, title, platform: PLATFORM };
}

// 官方固定榜单用白名单，过滤品牌/活动榜
const TOP_LIST_WHITELIST = ["飙升榜", "新歌榜", "原创榜", "热歌榜"];

// 推荐歌单分类（网易云歌单列表的 cat 参数）
const RECOMMEND_TAG_GROUPS = [
    {
        title: "语种",
        data: [
            ["全部", "全部"],
            ["华语", "华语"],
            ["欧美", "欧美"],
            ["日语", "日语"],
            ["韩语", "韩语"],
            ["粤语", "粤语"],
            ["小语种", "小语种"],
        ],
    },
    {
        title: "风格",
        data: [
            ["流行", "流行"],
            ["摇滚", "摇滚"],
            ["民谣", "民谣"],
            ["电子", "电子"],
            ["说唱", "说唱"],
            ["R&B/Soul", "R&B/Soul"],
            ["爵士", "爵士"],
            ["轻音乐", "轻音乐"],
        ],
    },
    {
        title: "场景",
        data: [
            ["夜晚", "夜晚"],
            ["清晨", "清晨"],
            ["学习", "学习"],
            ["运动", "运动"],
            ["驾车", "驾车"],
            ["旅行", "旅行"],
            ["治愈", "治愈"],
            ["怀旧", "怀旧"],
        ],
    },
];

async function fetchPlaylistDetail(sheetId) {
    const res = await axios.get(OFFICIAL + "/api/v6/playlist/detail", {
        params: { id: sheetId, n: 1000 },
        headers: authHeaders(),
        timeout: 20000,
    });
    const playlist = res.data && res.data.playlist;
    if (!playlist) {
        throw new Error("歌单不存在或不可见");
    }
    return playlist;
}

async function fetchSongsByIds(ids) {
    const items = [];
    for (let i = 0; i < ids.length; i += 100) {
        const chunk = ids.slice(i, i + 100);
        const body =
            "c=" +
            encodeURIComponent(JSON.stringify(chunk.map(id => ({ id }))));
        const res = await axios.post(OFFICIAL + "/api/v3/song/detail", body, {
            headers: {
                ...authHeaders(),
                "Content-Type": "application/x-www-form-urlencoded",
            },
            timeout: 20000,
        });
        (res.data && res.data.songs ? res.data.songs : []).forEach(song =>
            items.push(toItem(song)),
        );
    }
    return items;
}

function parseSheetId(input) {
    const text = String(input == null ? "" : input).trim();
    if (/^\d{5,}$/.test(text)) {
        return text;
    }
    const match =
        /[?&]id=(\d+)/.exec(text) ||
        /playlist\/(\d+)/.exec(text) ||
        /song\/(\d+)/.exec(text);
    if (match) {
        return match[1];
    }
    throw new Error("无法识别歌单链接，请粘贴 music.163.com/playlist?id=数字 或纯数字 ID");
}

// ===== 合并取链核心 =====
const TIER_RANK = { standard: 0, high: 1, lossless: 2, master: 3 };
const TIER_KEYS = ["standard", "high", "lossless", "master"];
const TIER_LABELS = {
    master: "master",
    lossless: "super",
    high: "high",
    standard: "standard",
};
const RELAY_LEVEL = {
    master: "jymaster",
    lossless: "lossless",
    high: "exhigh",
    standard: "standard",
};

function requestedTier(quality) {
    const q = String(quality || "").toLowerCase();
    if (q === "master" || q === "jymaster") return "master";
    if (q === "super" || q === "lossless" || q === "flac" || q === "hires") {
        return "lossless";
    }
    if (q === "high" || q === "exhigh" || q === "320k") return "high";
    return "standard";
}

// 把 axios 的 arraybuffer 结果统一成 Uint8Array（兼容 Node Buffer / RN ArrayBuffer）
function toBytes(data) {
    if (!data) return new Uint8Array(0);
    if (data instanceof Uint8Array) return data;
    if (typeof ArrayBuffer !== "undefined" && data instanceof ArrayBuffer) {
        return new Uint8Array(data);
    }
    if (data.buffer && typeof data.byteLength === "number") {
        return new Uint8Array(data.buffer, data.byteOffset || 0, data.byteLength);
    }
    return new Uint8Array(0);
}

function parseFlacHeader(b) {
    if (b.length < 42) return null;
    // "fLaC"
    if (!(b[0] === 0x66 && b[1] === 0x4c && b[2] === 0x61 && b[3] === 0x43)) {
        return null;
    }
    const sampleRate = (b[18] << 12) | (b[19] << 4) | (b[20] >> 4);
    const bitsPerSample = (((b[20] & 1) << 4) | (b[21] >> 4)) + 1;
    const totalSamples =
        (b[21] & 15) * 4294967296 +
        b[22] * 16777216 +
        b[23] * 65536 +
        b[24] * 256 +
        b[25];
    return {
        sampleRate,
        bitsPerSample,
        duration: sampleRate ? totalSamples / sampleRate : 0,
    };
}

// 抓前 64 字节判定真实档位：
//   返回 { ok:true, tier } / { ok:false }（不可播/加密/假档）；网络失败返回 null
async function probeTier(url, headers, timeout, durationSec) {
    try {
        const res = await axios.get(url, {
            responseType: "arraybuffer",
            headers: Object.assign(
                { Range: "bytes=0-63", "User-Agent": USER_AGENT },
                headers || {},
            ),
            timeout: Math.max(4000, Math.min(timeout || 8000, 10000)),
            validateStatus: () => true,
        });
        if (res.status !== 200 && res.status !== 206) return { ok: false };
        const b = toBytes(res.data);
        if (b.length < 4) return { ok: false };
        const cr = res.headers && res.headers["content-range"];
        const total = cr
            ? Number(String(cr).split("/")[1] || 0)
            : Number((res.headers && res.headers["content-length"]) || 0);
        const si = parseFlacHeader(b);
        if (si) {
            if (durationSec > 0 && si.duration > 0 && Math.abs(si.duration - durationSec) > 8) {
                return { ok: false }; // 时长对不上（错配/片段）
            }
            const hiRes = si.bitsPerSample >= 24 || si.sampleRate >= 96000;
            return {
                ok: true,
                tier: hiRes ? "master" : "lossless",
                kind: "flac",
                sampleRate: si.sampleRate,
                bitsPerSample: si.bitsPerSample,
                total,
            };
        }
        const isId3 = b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33;
        const isMp3 = isId3 || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);
        if (isMp3) {
            let tier = "high";
            if (durationSec > 0 && total > 0) {
                const kbps = (total * 8) / durationSec / 1000;
                if (kbps < 256) tier = "standard";
                if (total < Math.max(300, durationSec * 8)) return { ok: false }; // 片段
            } else if (total > 0 && total < 1024 * 200) {
                return { ok: false };
            }
            return { ok: true, tier, kind: "mp3", total };
        }
        // .mflac 或未知加密文件
        return { ok: false };
    } catch (e) {
        return null;
    }
}

async function candidateOfficial(id, tier, timeout) {
    if (tier === "master") return null;
    const br = tier === "lossless" ? 999000 : tier === "high" ? 320000 : 128000;
    try {
        const res = await axios.get(
            OFFICIAL + "/api/song/enhance/player/url",
            {
                params: { ids: "[" + id + "]", br },
                headers: HEADERS,
                timeout,
            },
        );
        const d = res.data && res.data.data && res.data.data[0];
        if (!d || !d.url || d.freeTrialInfo) return null;
        const actualBr = Number(d.br || 0);
        // 官方匿名接口会把高码率静默降级，必须核对实际码率
        const enough =
            tier === "lossless"
                ? actualBr >= 999000 || d.level === "lossless"
                : tier === "high"
                    ? actualBr >= 320000
                    : true;
        if (!enough) return null;
        return {
            url: d.url,
            headers: { Referer: OFFICIAL + "/" },
            source: "official",
            declared: tier,
        };
    } catch (e) {
        return null;
    }
}

async function candidateCxzja(id, tier, timeout) {
    try {
        const res = await axios.get(RELAY_CXZJA, {
            params: {
                token: RELAY_CXZJA_TOKEN,
                mode: "json",
                rid: id,
                br: RELAY_LEVEL[tier],
            },
            headers: { "User-Agent": USER_AGENT },
            timeout,
        });
        const d = res.data && res.data.data;
        if (!d || !d.url) return null;
        return {
            url: d.url,
            headers: { "User-Agent": USER_AGENT },
            source: "cxzja",
            declared: tier,
        };
    } catch (e) {
        return null;
    }
}

async function candidateDm(id, tier, timeout) {
    try {
        const res = await axios.post(
            RELAY_DM,
            { url: id, level: RELAY_LEVEL[tier], type: "json" },
            {
                headers: {
                    "Content-Type": "application/json",
                    Referer: RELAY_DM + "/",
                    "User-Agent": USER_AGENT,
                },
                timeout,
            },
        );
        const d = res.data && res.data.data;
        if (!res.data || !res.data.success || !d || !d.url) return null;
        return {
            url: d.url,
            headers: { "User-Agent": USER_AGENT },
            source: "dm",
            declared: tier,
        };
    } catch (e) {
        return null;
    }
}

async function candidateGd(id, tier, timeout) {
    if (tier === "master") return null;
    const br = tier === "lossless" ? 999 : tier === "high" ? 320 : 128;
    try {
        const res = await axios.get(RELAY_GD, {
            params: { types: "url", source: "netease", id, br },
            headers: { "User-Agent": USER_AGENT },
            timeout,
        });
        const d = res.data;
        if (!d || !d.url) return null;
        return {
            url: d.url,
            headers: { "User-Agent": USER_AGENT },
            source: "gd",
            declared: tier,
        };
    } catch (e) {
        return null;
    }
}

// 实测延迟：dm ~200ms，官方 ~60ms，gd ~500ms，cxzja ~1.5s；按速度排序，失败的自动跳下一个
const RELAY_SOURCES = {
    master: [candidateDm, candidateCxzja],
    lossless: [candidateOfficial, candidateDm, candidateCxzja, candidateGd],
    high: [candidateOfficial, candidateDm, candidateCxzja, candidateGd],
    standard: [candidateOfficial, candidateDm, candidateCxzja, candidateGd],
};

// 合并解析：从请求档位开始逐档降级；每个候选都用文件头验证真实档位
async function resolveMergedSource(id, quality, durationSec) {
    const wanted = requestedTier(quality);
    const wantedRank = TIER_RANK[wanted];
    const deadline = Date.now() + 24000;
    const tiers = TIER_KEYS.filter(t => TIER_RANK[t] <= wantedRank).sort(
        (a, b) => TIER_RANK[b] - TIER_RANK[a],
    );
    const unverified = [];
    const errors = [];
    for (const tier of tiers) {
        for (const fn of RELAY_SOURCES[tier]) {
            const remain = deadline - Date.now();
            if (remain < 1500) break;
            const cand = await fn(id, tier, Math.min(12000, remain));
            if (!cand || !cand.url) {
                errors.push(tier + ":" + fn.name + ":- ");
                continue;
            }
            const pr = await probeTier(
                cand.url,
                cand.headers,
                Math.min(8000, Math.max(2000, remain)),
                durationSec,
            );
            if (pr && pr.ok && TIER_RANK[pr.tier] >= TIER_RANK[tier]) {
                return {
                    url: cand.url,
                    headers: cand.headers,
                    quality: TIER_LABELS[pr.tier],
                    source: cand.source,
                };
            }
            if (pr === null) {
                unverified.push(cand);
            } else {
                errors.push(
                    tier + ":" + cand.source + ":" + (pr.ok ? "got-" + pr.tier : "bad"),
                );
            }
        }
    }
    if (unverified.length) {
        const u = unverified[0];
        return {
            url: u.url,
            headers: u.headers,
            quality: TIER_LABELS[wanted],
            source: u.source,
            unverified: true,
        };
    }
    throw new Error("网易云取链失败（官方与备源均不可用）");
}

module.exports = {
    platform: PLATFORM,
    version: "2.0.0",
    author: "local",
    srcUrl: PLUGIN_SELF_URL,
    cacheControl: "no-cache",
    supportedSearchType: ["music", "sheet", "artist", "album"],
    hints: {
        importMusicSheet: [
            "粘贴网易云歌单链接（music.163.com/playlist?id=xxx）或纯数字歌单 ID",
            "公开歌单可直接导入；私密歌单需要公开或另行处理",
        ],
    },

    async search(query, page, type) {
        if (
            type &&
            type !== "music" &&
            type !== "sheet" &&
            type !== "artist" &&
            type !== "album"
        ) {
            return { isEnd: true, data: [] };
        }
        const keyword = String(query || "").trim();
        if (!keyword) {
            return { isEnd: true, data: [] };
        }
        const limit = 30;
        const offset = (Math.max(1, Math.floor(Number(page) || 1)) - 1) * limit;
        const searchType =
            type === "sheet"
                ? 1000
                : type === "artist"
                    ? 100
                    : type === "album"
                        ? 10
                        : 1;
        const res = await axios.get(OFFICIAL + "/api/cloudsearch/pc", {
            params: {
                s: keyword,
                // 1=单曲 10=专辑 100=艺人 1000=歌单
                type: searchType,
                limit,
                offset,
            },
            headers: HEADERS,
            timeout: 15000,
        });
        const result = res.data && res.data.result;
        if (!result) {
            return { isEnd: true, data: [] };
        }
        if (type === "sheet") {
            const playlists = result.playlists || [];
            return {
                isEnd:
                    offset + playlists.length >=
                    Number(result.playlistCount || 0),
                data: playlists.map(toPlaylistItem),
            };
        }
        if (type === "artist") {
            const artists = result.artists || [];
            return {
                isEnd:
                    offset + artists.length >=
                    Number(result.artistCount || 0),
                data: artists.map(toArtistItem),
            };
        }
        if (type === "album") {
            const albums = result.albums || [];
            return {
                isEnd:
                    offset + albums.length >=
                    Number(result.albumCount || 0),
                data: albums.map(toAlbumItem),
            };
        }
        const songs = result.songs || [];
        return {
            isEnd: offset + songs.length >= Number(result.songCount || 0),
            data: songs.map(toItem),
        };
    },

    async getMusicSheetInfo(sheetItem, page) {
        const playlist = await fetchPlaylistDetail(String(sheetItem.id));
        const trackIds = (playlist.trackIds || [])
            .map(it => it && it.id)
            .filter(Boolean);
        const pageSize = 100;
        const current = Math.max(1, Math.floor(Number(page) || 1));
        const start = (current - 1) * pageSize;
        const ids = trackIds.slice(start, start + pageSize);
        const musicList = ids.length ? await fetchSongsByIds(ids) : [];
        return {
            isEnd: start + ids.length >= trackIds.length,
            sheetItem: toPlaylistItem(playlist),
            musicList,
        };
    },

    async getAlbumInfo(albumItem, page) {
        const id = String(albumItem.id);
        const res = await axios.get(OFFICIAL + "/api/v1/album/" + id, {
            headers: HEADERS,
            timeout: 20000,
        });
        const album = res.data && res.data.album;
        if (!album) {
            throw new Error("专辑不存在或不可见");
        }
        const songs = res.data && res.data.songs ? res.data.songs : [];
        const pageSize = 50;
        const current = Math.max(1, Math.floor(Number(page) || 1));
        const start = (current - 1) * pageSize;
        const slice = songs.slice(start, start + pageSize);
        return {
            isEnd: start + slice.length >= songs.length,
            albumItem: toAlbumItem(album),
            musicList: slice.map(toItem),
        };
    },

    async getArtistWorks(artistItem, page, type) {
        const id = String(artistItem.id);
        const current = Math.max(1, Math.floor(Number(page) || 1));
        if (type === "album") {
            const limit = 30;
            const offset = (current - 1) * limit;
            const res = await axios.get(
                OFFICIAL + "/api/artist/albums/" + id,
                {
                    params: { limit, offset },
                    headers: HEADERS,
                    timeout: 20000,
                },
            );
            const albums = (res.data && res.data.hotAlbums) || [];
            return {
                isEnd: !(res.data && res.data.more),
                data: albums.map(toAlbumItem),
            };
        }
        if (type === "music") {
            const limit = 100;
            const offset = (current - 1) * limit;
            const res = await axios.get(
                OFFICIAL + "/api/v1/artist/songs",
                {
                    params: { id, limit, offset, order: "hot" },
                    headers: HEADERS,
                    timeout: 20000,
                },
            );
            const songs = (res.data && res.data.songs) || [];
            return {
                isEnd: !(res.data && res.data.more),
                data: songs.map(toItem),
            };
        }
        return { isEnd: true, data: [] };
    },

    async getRecommendSheetTags() {
        return {
            pinned: [
                tagItem("全部", "全部"),
                tagItem("华语", "华语"),
                tagItem("欧美", "欧美"),
                tagItem("夜晚", "夜晚"),
            ],
            data: RECOMMEND_TAG_GROUPS.map(group => ({
                title: group.title,
                data: group.data.map(([id, title]) => tagItem(id, title)),
            })),
        };
    },

    async getRecommendSheetsByTag(tag, page) {
        const cat = String((tag && tag.id) || "全部");
        const limit = 30;
        const current = Math.max(1, Math.floor(Number(page) || 1));
        const offset = (current - 1) * limit;
        const res = await axios.get(OFFICIAL + "/api/playlist/list", {
            params: { cat, order: "hot", offset, limit, total: true },
            headers: HEADERS,
            timeout: 15000,
        });
        const playlists = (res.data && res.data.playlists) || [];
        return {
            isEnd: playlists.length < limit,
            data: playlists.map(toPlaylistItem),
        };
    },

    async getTopLists() {
        const res = await axios.get(OFFICIAL + "/api/toplist/detail", {
            headers: HEADERS,
            timeout: 15000,
        });
        const list = (res.data && res.data.list) || [];
        const data = list
            .filter(
                it =>
                    it &&
                    it.id &&
                    (TOP_LIST_WHITELIST.indexOf(it.name) >= 0 ||
                        String(it.name || "").startsWith("网易云")),
            )
            .map(it => ({
                id: String(it.id),
                platform: PLATFORM,
                title: it.name || "网易云榜单",
                artist: "",
                artwork: it.coverImgUrl || "",
                description: it.description || "",
                worksNum: Number(it.trackCount || 0),
                playCount: Number(it.playCount || 0),
            }));
        return data.length ? [{ title: "网易云音乐", data }] : [];
    },

    async getTopListDetail(topListItem, page) {
        const playlist = await fetchPlaylistDetail(String(topListItem.id));
        const trackIds = (playlist.trackIds || [])
            .map(it => it && it.id)
            .filter(Boolean);
        const pageSize = 50;
        const current = Math.max(1, Math.floor(Number(page) || 1));
        const start = (current - 1) * pageSize;
        const ids = trackIds.slice(start, start + pageSize);
        const musicList = ids.length ? await fetchSongsByIds(ids) : [];
        return {
            isEnd: start + ids.length >= trackIds.length,
            topListItem: toPlaylistItem(playlist),
            musicList,
        };
    },

    async getMediaSource(musicItem, quality) {
        const id = String(musicItem.id);
        const durationSec = Number(musicItem.duration || 0);
        return await resolveMergedSource(id, quality, durationSec);
    },

    async getLyric(musicItem) {
        const id = String(musicItem.id);
        const res = await axios.get(OFFICIAL + "/api/song/lyric", {
            params: { id, lv: -1, kv: -1, tv: -1 },
            headers: HEADERS,
            timeout: 12000,
        });
        const data = res.data || {};
        return {
            rawLrc: (data.lrc && data.lrc.lyric) || "",
            translation: (data.tlyric && data.tlyric.lyric) || undefined,
        };
    },

    async importMusicSheet(input) {
        const sheetId = parseSheetId(input);
        const playlist = await fetchPlaylistDetail(sheetId);
        const ids = (playlist.trackIds || [])
            .map(it => it && it.id)
            .filter(Boolean);
        if (!ids.length) {
            throw new Error("歌单为空（或私密歌单无法读取）");
        }
        const items = await fetchSongsByIds(ids);
        if (!items.length) {
            throw new Error("拉取歌曲失败");
        }
        return items;
    },
};
