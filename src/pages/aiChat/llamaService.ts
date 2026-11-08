// Phase 5: 手机端本地推理 (llama.rn, 0 流量)
// 模型: Qwen2.5-3B-Instruct Q4_K_M, APK assets 内打包, 首启复制到 filesDir
import { initLlama, LlamaContext } from "llama.rn";
import RNFS from "react-native-fs";
import { Platform } from "react-native";
import { getActiveModel } from "@/core/model/modelManager";

// 强制模型输出该 JSON 结构 (llama.rn 原生 schema → grammar 约束)
export const AI_JSON_SCHEMA = {
    type: "object",
    properties: {
        text: { type: "string" },
        songs: {
            type: "array",
            items: {
                type: "object",
                properties: {
                    title: { type: "string" },
                    artist: { type: "string" },
                    album: { type: "string" },
                    aiComment: { type: "string" },
                },
                required: ["title", "artist"],
            },
        },
        keywords: {
            type: "array",
            items: { type: "string" },
        },
    },
    required: ["text", "songs", "keywords"],
};

let context: LlamaContext | null = null;
let initPromise: Promise<boolean> | null = null;
let lastInitError: string | null = null;

/** 全局初始化进度订阅 (日推卡片/聊天页都可监听) */
type InitProgressListener = (progress: number) => void;
const initProgressListeners = new Set<InitProgressListener>();

export function subscribeLlamaInitProgress(listener: InitProgressListener) {
    initProgressListeners.add(listener);
    return () => {
        initProgressListeners.delete(listener);
    };
}

function emitInitProgress(progress: number) {
    initProgressListeners.forEach(listener => {
        try {
            listener(progress);
        } catch {}
    });
}

export function getLastInitError() {
    return lastInitError;
}

/**
 * 清理 files 目录里除当前模型外的历史 gguf (改动模型文件名后旧文件会残留数 GB)
 * 清理前后清单写入外部目录 model_cleanup.json, 便于 adb 排查
 */
async function cleanupLegacyModels(activeFileName: string) {
    // iOS 模型由用户手动导入, 不能按文件名清理 (可能被换成任意 gguf)
    if (Platform.OS !== "android") {
        return;
    }
    try {
        const listModels = async () =>
            (await RNFS.readDir(RNFS.DocumentDirectoryPath))
                .filter(
                    it =>
                        it.isFile() &&
                        it.name.toLowerCase().endsWith(".gguf"),
                )
                .map(it => ({ name: it.name, size: it.size }));
        const before = await listModels();
        const stale = before.filter(it => it.name !== activeFileName);
        const deleted: Array<{ name: string; size?: number }> = [];
        for (const item of stale) {
            try {
                await RNFS.unlink(
                    `${RNFS.DocumentDirectoryPath}/${item.name}`,
                );
                deleted.push(item);
            } catch {}
        }
        await RNFS.writeFile(
            `${RNFS.ExternalDirectoryPath}/model_cleanup.json`,
            JSON.stringify({
                ts: Date.now(),
                before,
                deleted,
                after: await listModels(),
            }),
            "utf8",
        ).catch(() => {});
    } catch {}
}

/** iOS: 模型不内置, 扫描沙盒 Documents 里用户导入的 gguf */
async function discoverIosModelPath(
    preferredFileName: string,
): Promise<string | null> {
    try {
        const entries = await RNFS.readDir(RNFS.DocumentDirectoryPath);
        const exact = entries.find(
            it => it.isFile() && it.name === preferredFileName,
        );
        if (exact) {
            return exact.path;
        }
        for (const entry of entries) {
            if (entry.isFile() && entry.name.toLowerCase().endsWith(".gguf")) {
                return entry.path;
            }
            if (entry.isDirectory()) {
                try {
                    const hit = (await RNFS.readDir(entry.path)).find(
                        it =>
                            it.isFile() &&
                            it.name.toLowerCase().endsWith(".gguf"),
                    );
                    if (hit) {
                        return hit.path;
                    }
                } catch {}
            }
        }
    } catch {}
    return null;
}

async function getModelFilePath(): Promise<string | null> {
    const model = getActiveModel();
    if (Platform.OS === "ios") {
        return discoverIosModelPath(model.fileName);
    }
    await cleanupLegacyModels(model.fileName);
    const dest = `${RNFS.DocumentDirectoryPath}/${model.fileName}`;
    return (await RNFS.exists(dest)) ? dest : null;
}

/** 初始化本地模型 (幂等, 带进度回调) */
export function initLocalLlama(
    onProgress?: (progress: number) => void,
): Promise<boolean> {
    if (context) {
        return Promise.resolve(true);
    }
    if (!initPromise) {
        initPromise = (async () => {
            try {
                const modelPath = await getModelFilePath();
                if (!modelPath) {
                    lastInitError =
                        Platform.OS === "ios"
                            ? "未检测到本地模型：请在「设置 → 本地模型」下载，或用「文件」App 导入 .gguf"
                            : "模型文件缺失，请在「设置 → 本地模型」安装";
                    return false;
                }
                context = await initLlama(
                    {
                        model: `file://${modelPath}`,
                        n_ctx: 4096,
                        n_threads: 8,
                    },
                    progress => {
                        emitInitProgress(progress);
                        onProgress?.(progress);
                    },
                );
                lastInitError = null;
                return true;
            } catch (e: any) {
                lastInitError = e?.message ?? String(e);
                throw e;
            }
        })().catch(() => {
            initPromise = null;
            return false;
        });
    }
    return initPromise;
}

export function isLocalLlamaReady() {
    return context !== null;
}

export async function releaseLocalLlama() {
    if (context) {
        await context.release().catch(() => {});
        context = null;
    }
    initPromise = null;
}

/**
 * llama context 是单例: 所有 completion 串行进 FIFO 队列,
 * 避免聊天与日推并发写 KV cache 导致上下文错乱/死锁
 */
let llamaChain: Promise<void> = Promise.resolve();
let llamaQueueCount = 0;

export function runInLlamaQueue<T>(task: () => Promise<T>): Promise<T> {
    llamaQueueCount += 1;
    const result = llamaChain.then(task, task);
    llamaChain = result.then(
        () => {
            llamaQueueCount -= 1;
        },
        () => {
            llamaQueueCount -= 1;
        },
    );
    return result;
}

export function getLlamaQueueCount() {
    return llamaQueueCount;
}

export interface ILocalCompletionResult {
  fullText: string;
}

export interface ILocalCompletionOptions {
    maxTokens?: number;
    temperature?: number;
    /** 自定义输出 schema (语法约束), 缺省为聊天用的 AI_JSON_SCHEMA */
    schema?: object;
    onToken?: (text: string) => void;
    /** 取消生成 (页面离开 / 用户停止), 会调用 native stopCompletion */
    signal?: AbortSignal;
}

/**
 * 本地流式补全: onToken 每生成一个 token 回调一次
 * 返回完整文本 (json_schema 约束下必为合法 JSON)
 */
export async function localCompletion(
    messages: Array<{ role: string; content: string }>,
    options: ILocalCompletionOptions = {},
): Promise<ILocalCompletionResult> {
    const {
        maxTokens = 512,
        temperature = 0.7,
        schema = AI_JSON_SCHEMA,
        onToken,
        signal,
    } = options;

    return runInLlamaQueue(async () => {
        if (!context) {
            throw new Error("llama context not initialized");
        }
        if (signal?.aborted) {
            throw new Error("生成已取消");
        }
        const ctx = context;
        let fullText = "";
        const handleAbort = () => {
            ctx.stopCompletion().catch(() => {});
        };
        signal?.addEventListener("abort", handleAbort);

        try {
            await ctx.completion(
                {
                    messages,
                    n_predict: maxTokens,
                    temperature,
                    response_format: {
                        type: "json_schema",
                        json_schema: {
                            schema,
                        },
                    },
                },
                data => {
                    if (data.token && !signal?.aborted) {
                        fullText += data.token;
                        onToken?.(data.token);
                    }
                },
            );
        } finally {
            signal?.removeEventListener("abort", handleAbort);
        }
        if (signal?.aborted) {
            throw new Error("生成已取消");
        }

        return { fullText };
    });
}
