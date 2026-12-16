// 自建网易云插件：无混淆，搜索/歌词/歌单导入走网易云官方接口，
// 播放取链先官方后海棠备源（支持 VIP 歌）。
const axios = require("axios");

const PLATFORM = "网易云音乐自建";
const OFFICIAL = "https://music.163.com";
const USER_AGENT =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const HEADERS = {
    "User-Agent": USER_AGENT,
    Referer: OFFICIAL + "/",
};
const RELAY = "https://musicapi.haitangw.net/music/wy_song_kw.php";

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

module.exports = {
    platform: PLATFORM,
    version: "1.5.1",
    author: "local",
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
        const isMaster = quality === "master" || quality === "jymaster";
        const isLossless =
            quality === "super" ||
            quality === "lossless" ||
            quality === "flac";
        const isHigh =
            quality === "high" ||
            quality === "exhigh" ||
            quality === "320k";
        const br = isLossless ? 999000 : isHigh ? 320000 : 128000;

        // 母带（24bit/192kHz）只有第三方 relay 提供，官方匿名接口不支持
        if (!isMaster) {
            try {
                const res = await axios.get(
                    OFFICIAL + "/api/song/enhance/player/url",
                    {
                        params: { ids: "[" + id + "]", br },
                        headers: HEADERS,
                        timeout: 12000,
                    },
                );
                const data = res.data && res.data.data && res.data.data[0];
                const actualBr = Number((data && data.br) || 0);
                // 官方匿名接口会把 999000 静默降级成 320k，必须校验实际码率
                const brEnough = isLossless
                    ? actualBr >= 999000 || data.level === "lossless"
                    : isHigh
                        ? actualBr >= 320000
                        : true;
                if (data && data.url && !data.freeTrialInfo && brEnough) {
                    return {
                        url: data.url,
                        headers: { Referer: OFFICIAL + "/" },
                    };
                }
            } catch (e) {}
        }

        // 官方匿名接口没取到（VIP 曲 / 无版权 / 码率不足）时走 relay 兜底
        // （与是否登录、是否会员无关）
        const level = isMaster
            ? "jymaster"
            : isLossless
                ? "lossless"
                : isHigh
                    ? "exhigh"
                    : "standard";
        let relay = null;
        try {
            relay = await axios.get(RELAY, {
                params: { type: "json", level, id },
                headers: { "User-Agent": USER_AGENT },
                timeout: 15000,
            });
        } catch (e) {
            relay = null;
        }
        const payload = relay && relay.data && relay.data.data;
        // relay 可能把不可用的音质降级返回；母带/无损必须核对返回的档位描述
        const relayQuality = String((payload && payload.quality) || "");
        const relayQualityOk = isMaster
            ? /母带|master/i.test(relayQuality)
            : isLossless
                ? /无损|hi-?res|flac/i.test(relayQuality)
                : true;
        if (
            relay &&
            relay.data &&
            relay.data.code === 200 &&
            payload &&
            payload.url &&
            relayQualityOk
        ) {
            return { url: payload.url, headers: { "User-Agent": USER_AGENT } };
        }
        throw new Error(
            isMaster
                ? "网易云母带取链失败（该曲可能无母带版本）"
                : "网易云取链失败（可能无版权或需 VIP）",
        );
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
