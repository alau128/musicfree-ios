/**
 * 本地快捷指令路由（工具调用 MVP）
 *
 * 纯函数：只把中文短指令映射成工具调用，不触碰播放器/网络。
 * 复杂或模糊的请求返回 null，继续交给本地模型处理。
 */

export type AiToolName =
    | "play"
    | "search"
    | "pause"
    | "resume"
    | "next"
    | "previous"
    | "set_timer"
    | "cancel_timer"
    | "favorite"
    | "download";

export interface IAiToolCall {
    tool: AiToolName;
    /** play/search 的查询词 */
    arg?: string;
    /** set_timer 的分钟数 */
    minutes?: number;
}

const EDGE_PUNCT = /^[\s，,。！!？?；;~～]+|[\s，,。！!？?；;~～]+$/g;

const PAUSE_RE = /^(暂停(?:一下|播放)?|停一下|停一停|先停(?:一下)?|别放了|pause)$/i;
const RESUME_RE =
    /^(继续(?:播放)?|接着放|接着播放|恢复播放|播放(?:这首歌|当前歌曲|这首)?|resume)$/i;
const NEXT_RE = /^(下一首|下一曲|切歌|换一首|next)$/i;
const PREV_RE = /^(上一首|上一曲|previous|prev)$/i;
const CANCEL_TIMER_RE =
    /^(取消定时(?:关闭)?|关闭定时|取消倒计时|不要定时了?)$/;
const FAVORITE_RE = /^(收藏(?:这首歌|当前歌曲|这首)?|喜欢这首歌)$/;
const DOWNLOAD_RE = /^(下载(?:这首歌|当前歌曲|这首)?)$/;

const PLAY_RE =
    /^(?:播放|放一首|放首|来一首|来首|我想听|想听|听一下|听)\s*(.+)$/;
const SEARCH_RE = /^(?:搜一下|搜索|搜|找一下|找找)\s*(.+)$/;

/** 这些词说明用户在描述场景/问功能，交给模型，不要当成精确点歌 */
const MODEL_INTENT_RE =
    /(适合|心情|氛围|歌单|列表|几首|一些|怎么|如何|为什么|什么|教程|设置|功能|按钮|界面)/;
/** “想听点/放点/听一些”属于氛围描述，交给模型推荐 */
const MOOD_PREFIX_RE =
    /^(?:我想听|想听|听|播放|放)(?:点|一些|一点|几首)/;
/** 只有泛称、没有具体对象时交给模型 */
const GENERIC_QUERY_RE = /^(音乐|歌曲|歌|点歌|首歌|好听的歌|一些歌)$/;

function clean(input: string) {
    return (input ?? "").replace(EDGE_PUNCT, "").trim();
}

function detectTimer(text: string): IAiToolCall | null {
    if (!/(定时|倒计时|关闭|停止|关掉|结束|以后|之后)/.test(text)) {
        return null;
    }
    const match = /(\d{1,3})\s*(?:分钟|min(?:ute)?s?)/i.exec(text);
    if (!match) {
        return null;
    }
    const minutes = Number(match[1]);
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 600) {
        return null;
    }
    return { tool: "set_timer", minutes };
}

function parseQuery(text: string, regex: RegExp): string | null {
    const match = regex.exec(text);
    if (!match) {
        return null;
    }
    const query = (match[1] ?? "").replace(EDGE_PUNCT, "").trim();
    if (!query || query.length > 40 || MODEL_INTENT_RE.test(query)) {
        return null;
    }
    if (GENERIC_QUERY_RE.test(query)) {
        return null;
    }
    return query;
}

/**
 * 识别明确的高频指令；返回 null 表示“不是短指令”，走正常 AI 对话。
 */
export function detectToolCalls(input: string): IAiToolCall[] | null {
    const text = clean(input);
    if (!text) {
        return null;
    }

    if (PAUSE_RE.test(text)) {
        return [{ tool: "pause" }];
    }
    if (CANCEL_TIMER_RE.test(text)) {
        return [{ tool: "cancel_timer" }];
    }
    if (RESUME_RE.test(text)) {
        return [{ tool: "resume" }];
    }
    if (NEXT_RE.test(text)) {
        return [{ tool: "next" }];
    }
    if (PREV_RE.test(text)) {
        return [{ tool: "previous" }];
    }
    if (FAVORITE_RE.test(text)) {
        return [{ tool: "favorite" }];
    }
    if (DOWNLOAD_RE.test(text)) {
        return [{ tool: "download" }];
    }

    const timer = detectTimer(text);
    if (timer) {
        return [timer];
    }

    if (MOOD_PREFIX_RE.test(text)) {
        return null;
    }

    const searchQuery = parseQuery(text, SEARCH_RE);
    if (searchQuery) {
        return [{ tool: "search", arg: searchQuery }];
    }

    const playQuery = parseQuery(text, PLAY_RE);
    if (playQuery) {
        return [{ tool: "play", arg: playQuery }];
    }

    return null;
}