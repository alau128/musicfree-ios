/**
 * 本地模型目录与纯规则 (无 RN 依赖, 可直接单测)
 * MVP 只维护标准模型; 后续新增型号通过发版更新, 不接服务端 manifest
 */

export type ModelSetupState =
    | "none"
    | "downloading"
    | "verifying"
    | "installed"
    | "skipped"
    | "failed";

export type ModelSetupEvent =
    | "start"
    | "verifying"
    | "ready"
    | "fail"
    | "cancel"
    | "skip"
    | "delete";

export interface IModelInfo {
    id: string;
    name: string;
    fileName: string;
    sizeBytes: number;
    sha256: string;
    downloadUrl: string;
    minRamGB: number;
    licenseUrl: string;
    /** 质量档位, 数字越大越清晰; 用于按配置推荐 */
    quality: number;
    description: string;
}

export const MODEL_CATALOG: IModelInfo[] = [
    {
        id: "qwen2.5-3b-music-q6_k",
        name: "Qwen2.5-3B 音乐版 · 高清（Q6_K）",
        fileName: "qwen2.5-3b-music-q6_k.gguf",
        sizeBytes: 2538158400,
        sha256: "91d623796aa678dafee85b8b7a49f675616cc495b35b8ca0713021fcf406b5f8",
        downloadUrl:
            "https://modelscope.cn/models/again121212/qwen2.5-3b-music-gguf/resolve/master/qwen2.5-3b-music-q6_k.gguf",
        minRamGB: 12,
        licenseUrl: "https://www.apache.org/licenses/LICENSE-2.0",
        quality: 3,
        description: "效果更好，适合 12GB 以上内存",
    },
    {
        id: "qwen2.5-3b-music-q4_k_m",
        name: "Qwen2.5-3B 音乐版 · 标准（Q4_K_M）",
        fileName: "qwen2.5-3b-music-q4_k_m.gguf",
        sizeBytes: 1929902400,
        sha256: "2eaaa26e9db9713f80f0add2ba6b2c2e4624b4a8d12381a13c7449ac17343f11",
        downloadUrl:
            "https://modelscope.cn/models/again121212/qwen2.5-3b-music-gguf/resolve/master/qwen2.5-3b-music-q4_k_m.gguf",
        minRamGB: 8,
        licenseUrl: "https://www.apache.org/licenses/LICENSE-2.0",
        quality: 2,
        description: "平衡之选：体积与效果均衡，适合 8GB 以上内存",
    },
    {
        id: "qwen2.5-3b-music-q2_k",
        name: "Qwen2.5-3B 音乐版 · 轻量（Q2_K）",
        fileName: "qwen2.5-3b-music-q2_k.gguf",
        sizeBytes: 1274755392,
        sha256: "3a8a9c46f4988f1c71b134567ad5b599140580d5246d602368dc5d0779b372bc",
        downloadUrl:
            "https://modelscope.cn/models/again121212/qwen2.5-3b-music-gguf/resolve/master/qwen2.5-3b-music-q2_k.gguf",
        minRamGB: 6,
        licenseUrl: "https://www.apache.org/licenses/LICENSE-2.0",
        quality: 1,
        description: "体积最小，适合 6GB 内存或存储紧张的设备",
    },
];

export const DEFAULT_MODEL =
    MODEL_CATALOG.find(it => it.id === "qwen2.5-3b-music-q4_k_m") ??
    MODEL_CATALOG[0];

/** 安装需要的空间倍数 (模型 + 临时/解压/系统余量) */
export const MODEL_STORAGE_FACTOR = 2.5;

/** 标称 8GB 的机型实际总内存约 7.4GiB, 比较时留 10% 容差 */
const RAM_TOLERANCE = 0.9;

export function formatModelBytes(bytes: number): string {
    if (!bytes || bytes <= 0 || !Number.isFinite(bytes)) {
        return "0 MB";
    }
    // 与系统/网盘口径一致，用十进制 GB (1.93GB = 1.93e9 字节)
    const gb = bytes / 1e9;
    if (gb >= 1) {
        return `${gb.toFixed(2)}GB`;
    }
    return `${Math.round(bytes / 1e6)}MB`;
}

export interface IModelRecommendInput {
    totalRamBytes: number;
    freeStorageBytes: number;
}

export interface IModelRecommendation {
    level: "recommended" | "low_ram" | "insufficient_storage";
    model: IModelInfo;
    requiredBytes: number;
    message: string;
}

function requiredBytesFor(model: IModelInfo) {
    return Math.ceil(model.sizeBytes * MODEL_STORAGE_FACTOR);
}

function ramFits(input: IModelRecommendInput, model: IModelInfo) {
    return (
        Number.isFinite(input.totalRamBytes) &&
        input.totalRamBytes >= model.minRamGB * RAM_TOLERANCE * 1e9
    );
}

function storageFits(input: IModelRecommendInput, model: IModelInfo) {
    if (
        !Number.isFinite(input.freeStorageBytes) ||
        input.freeStorageBytes <= 0
    ) {
        return true;
    }
    return input.freeStorageBytes >= requiredBytesFor(model);
}

/**
 * 多档模型推荐: 先排除存储不够的档位, 再排除内存不够的档位,
 * 在剩余档位里选质量最高的; 都装不了时给出对应提示
 */
export function recommendModel(
    input: IModelRecommendInput,
    models: IModelInfo[] = MODEL_CATALOG,
): IModelRecommendation {
    const candidates = models.length ? models : [DEFAULT_MODEL];
    const smallest = [...candidates].sort(
        (a, b) => a.sizeBytes - b.sizeBytes,
    )[0];
    const storageOk = candidates.filter(model =>
        storageFits(input, model),
    );
    if (!storageOk.length) {
        const requiredBytes = requiredBytesFor(smallest);
        return {
            level: "insufficient_storage",
            model: smallest,
            requiredBytes,
            message: `可用存储不足：至少需要约 ${formatModelBytes(
                requiredBytes,
            )}，当前可用 ${formatModelBytes(
                input.freeStorageBytes,
            )}，请先清理空间。`,
        };
    }
    const ramOk = storageOk.filter(model => ramFits(input, model));
    if (!ramOk.length) {
        const lightest = [...storageOk].sort(
            (a, b) => a.quality - b.quality,
        )[0];
        return {
            level: "low_ram",
            model: lightest,
            requiredBytes: requiredBytesFor(lightest),
            message: `设备内存较小，建议先体验基础功能（最轻量模型需 ${lightest.minRamGB}GB 内存）。`,
        };
    }
    const best = [...ramOk].sort((a, b) => b.quality - a.quality)[0];
    return {
        level: "recommended",
        model: best,
        requiredBytes: requiredBytesFor(best),
        message: `推荐 ${best.name}（${formatModelBytes(
            best.sizeBytes,
        )}，需 ${best.minRamGB}GB 内存）`,
    };
}

/** 单个模型是否适配当前设备 (选择列表用) */
export function modelFitsDevice(
    input: IModelRecommendInput,
    model: IModelInfo,
) {
    return {
        ram: ramFits(input, model),
        storage: storageFits(input, model),
    };
}

/** 状态机: 纯函数, 所有状态变更必须经过这里 */
export function transitionSetup(
    state: ModelSetupState,
    event: ModelSetupEvent,
): ModelSetupState {
    switch (event) {
    case "start":
        return "downloading";
    case "verifying":
        return state === "downloading" ? "verifying" : state;
    case "ready":
        return "installed";
    case "fail":
        return "failed";
    case "cancel":
        return state === "installed" ? "installed" : "none";
    case "skip":
        return state === "installed" ? "installed" : "skipped";
    case "delete":
        return "skipped";
    default:
        return state;
    }
}

/** 下载产物校验: 返回 null 表示通过, 否则为可展示的错误文案 */
export function validateModelFile(
    actualSize: number,
    actualSha256: string | null | undefined,
    model: IModelInfo = DEFAULT_MODEL,
): string | null {
    if (Number(actualSize) !== model.sizeBytes) {
        return `文件大小校验失败（${formatModelBytes(
            Number(actualSize),
        )} / ${formatModelBytes(model.sizeBytes)}），请重试`;
    }
    if (
        !actualSha256 ||
        actualSha256.toLowerCase() !== model.sha256.toLowerCase()
    ) {
        return "文件校验失败（SHA-256 不一致），请重试";
    }
    return null;
}
