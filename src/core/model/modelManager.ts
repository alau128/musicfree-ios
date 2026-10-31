/**
 * 本地模型管理: 下载 / 校验 / 删除 / 状态机 / 入口门控
 * 状态持久化在 MMKV "ai.Model": ai.modelSetup / ai.activeModel
 */
import { Platform } from "react-native";
import RNFS from "react-native-fs";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { atom, getDefaultStore } from "jotai";
import getOrCreateMMKV from "@/utils/getOrCreateMMKV";
import Network from "@/utils/network";
import { errorLog } from "@/utils/log";
import {
    DEFAULT_MODEL,
    formatModelBytes,
    IModelInfo,
    MODEL_CATALOG,
    MODEL_STORAGE_FACTOR,
    ModelSetupEvent,
    ModelSetupState,
    transitionSetup,
    validateModelFile,
} from "./modelCatalog";

const store = getOrCreateMMKV("ai.Model");
const STATE_KEY = "ai.modelSetup";
const ACTIVE_KEY = "ai.activeModel";
const ERROR_KEY = "ai.modelError";
const KEEP_AWAKE_TAG = "model-download";

export interface IModelStatus {
    setup: ModelSetupState;
    modelId: string;
    /** 正在下载的目标档位 (下载期间 activeModel 仍是旧模型) */
    targetModelId?: string;
    bytesWritten: number;
    totalBytes: number;
    cancelable: boolean;
    error?: string;
}

export type StartDownloadReason =
    | "busy"
    | "cellular"
    | "storage"
    | "failed"
    | "canceled";
export interface IStartDownloadResult {
    started: boolean;
    reason?: StartDownloadReason;
    error?: string;
}

const VALID_SETUPS: ModelSetupState[] = [
    "none",
    "downloading",
    "verifying",
    "installed",
    "skipped",
    "failed",
];

export function getActiveModelId(): string {
    const id = store.getString(ACTIVE_KEY);
    return id && MODEL_CATALOG.some(it => it.id === id)
        ? id
        : DEFAULT_MODEL.id;
}

export function getActiveModel(): IModelInfo {
    return (
        MODEL_CATALOG.find(it => it.id === getActiveModelId()) ?? DEFAULT_MODEL
    );
}

export function setActiveModel(id: string) {
    if (MODEL_CATALOG.some(it => it.id === id)) {
        store.set(ACTIVE_KEY, id);
    }
}

function readSetup(): ModelSetupState {
    const raw = store.getString(STATE_KEY) as ModelSetupState | undefined;
    return raw && VALID_SETUPS.includes(raw) ? raw : "none";
}

function readStatus(): IModelStatus {
    const model = getActiveModel();
    const setup = readSetup();
    return {
        setup,
        modelId: model.id,
        bytesWritten: setup === "installed" ? model.sizeBytes : 0,
        totalBytes: model.sizeBytes,
        cancelable: false,
        error: store.getString(ERROR_KEY) || undefined,
    };
}

let status = readStatus();
let jobId: number | null = null;
let busy = false;
let canceled = false;
let syncPromise: Promise<void> | null = null;

export const modelStatusAtom = atom<IModelStatus>(status);
export const modelSetupVisibleAtom = atom<boolean>(false);

function setStatus(patch: Partial<IModelStatus>, persist = true) {
    status = { ...status, ...patch };
    if (persist) {
        if (patch.setup) {
            store.set(STATE_KEY, patch.setup);
        }
        if (patch.modelId) {
            store.set(ACTIVE_KEY, patch.modelId);
        }
        if ("error" in patch) {
            if (patch.error) {
                store.set(ERROR_KEY, patch.error);
            } else {
                store.delete(ERROR_KEY);
            }
        }
    }
    getDefaultStore().set(modelStatusAtom, status);
}

function applyEvent(
    event: ModelSetupEvent,
    patch: Partial<IModelStatus> = {},
) {
    setStatus({ ...patch, setup: transitionSetup(status.setup, event) });
}

export function getModelStatus(): IModelStatus {
    return status;
}

export function getModelSetupState(): ModelSetupState {
    return status.setup;
}

export function isModelInstalled(): boolean {
    return status.setup === "installed";
}

export function openModelSetup() {
    getDefaultStore().set(modelSetupVisibleAtom, true);
}

export function closeModelSetup() {
    getDefaultStore().set(modelSetupVisibleAtom, false);
}

export function markModelSkipped() {
    applyEvent("skip", { bytesWritten: 0, error: undefined });
}

function modelPath(model: IModelInfo) {
    return `${RNFS.DocumentDirectoryPath}/${model.fileName}`;
}

function partPath(model: IModelInfo) {
    return `${modelPath(model)}.part`;
}

/** 启动时同步磁盘/内置资产与 MMKV 状态 (幂等, 并发合并) */
export function ensureModelSynced(): Promise<void> {
    if (!syncPromise) {
        syncPromise = syncModelState().finally(() => {
            syncPromise = null;
        });
    }
    return syncPromise;
}

async function syncModelState(): Promise<void> {
    if (busy) {
        return;
    }
    await removePartFiles();
    const entries = await RNFS.readDir(
        RNFS.DocumentDirectoryPath,
    ).catch(() => []);
    const model = getActiveModel();
    const findFile = (name: string) =>
        entries.find(it => it.isFile() && it.name === name);

    const activeFile = findFile(model.fileName);
    if (activeFile && Number(activeFile.size) === model.sizeBytes) {
        if (status.setup !== "installed" || status.modelId !== model.id) {
            restoreInstalled(model);
        }
        return;
    }
    // 已存在其它档位时自动接管 (例如升级前下载的模型)
    for (const item of MODEL_CATALOG) {
        const hit = findFile(item.fileName);
        if (hit && Number(hit.size) === item.sizeBytes) {
            restoreInstalled(item);
            return;
        }
    }
    if (activeFile) {
        setStatus({
            setup: "failed",
            bytesWritten: 0,
            error: "模型文件不完整，请重新下载或校验",
        });
        return;
    }
    if (status.setup === "downloading" || status.setup === "verifying") {
        setStatus({
            setup: "failed",
            bytesWritten: 0,
            error: "上次下载未完成，请重试",
        });
        return;
    }
    if (Platform.OS === "ios") {
        // iOS 支持用「文件」App 手动导入任意文件名的 gguf
        const manual = entries.find(
            it => it.isFile() && it.name.toLowerCase().endsWith(".gguf"),
        );
        if (manual) {
            setStatus({
                setup: "installed",
                modelId: model.id,
                bytesWritten: model.sizeBytes,
                totalBytes: model.sizeBytes,
                error: undefined,
            });
            return;
        }
    }
    if (status.setup === "installed") {
        setStatus({
            setup: "failed",
            bytesWritten: 0,
            error: "未检测到模型文件，请重新安装",
        });
    }
}

async function fileUsable(model: IModelInfo): Promise<boolean> {
    const info = await RNFS.stat(modelPath(model)).catch(() => null);
    return !!info && Number(info.size) === model.sizeBytes;
}

async function removeOtherModelFiles(keepId: string) {
    for (const item of MODEL_CATALOG) {
        if (item.id === keepId) {
            continue;
        }
        await RNFS.unlink(modelPath(item)).catch(() => {});
        await RNFS.unlink(partPath(item)).catch(() => {});
    }
}

async function removePartFiles() {
    for (const item of MODEL_CATALOG) {
        await RNFS.unlink(partPath(item)).catch(() => {});
    }
}

interface IDownloadOutcome {
    ok: boolean;
    canceled?: boolean;
    error?: string;
}

async function downloadModelFile(
    model: IModelInfo,
): Promise<IDownloadOutcome> {
    const finalPath = modelPath(model);
    const part = partPath(model);
    busy = true;
    canceled = false;
    try {
        await RNFS.unlink(part).catch(() => {});
        setStatus({
            setup: "downloading",
            targetModelId: model.id,
            bytesWritten: 0,
            totalBytes: model.sizeBytes,
            cancelable: true,
            error: undefined,
        });
        activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});
        const job = RNFS.downloadFile({
            fromUrl: model.downloadUrl,
            toFile: part,
            progressDivider: 1,
            progress: res => {
                if (!canceled) {
                    setStatus(
                        {
                            bytesWritten: res.bytesWritten,
                            totalBytes:
                                res.contentLength > 0
                                    ? res.contentLength
                                    : model.sizeBytes,
                        },
                        false,
                    );
                }
            },
        });
        jobId = job.jobId;
        const result = await job.promise.catch(() => null);
        if (canceled) {
            return { ok: false, canceled: true };
        }
        jobId = null;
        if (
            !result ||
            result.statusCode < 200 ||
            result.statusCode >= 400
        ) {
            await RNFS.unlink(part).catch(() => {});
            return {
                ok: false,
                error: `下载失败（HTTP ${
                    result?.statusCode ?? "网络错误"
                }），请重试`,
            };
        }
        setStatus({
            setup: "verifying",
            cancelable: false,
            bytesWritten: model.sizeBytes,
            totalBytes: model.sizeBytes,
        });
        const info = await RNFS.stat(part).catch(() => null);
        const size = Number(info?.size ?? 0);
        if (size !== model.sizeBytes) {
            await RNFS.unlink(part).catch(() => {});
            return {
                ok: false,
                error: validateModelFile(size, null, model) ?? "文件校验失败",
            };
        }
        const hash = await RNFS.hash(part, "sha256").catch(() => "");
        const verifyError = validateModelFile(size, hash, model);
        if (verifyError) {
            await RNFS.unlink(part).catch(() => {});
            return { ok: false, error: verifyError };
        }
        await RNFS.moveFile(part, finalPath);
        return { ok: true };
    } catch (e: any) {
        errorLog("模型下载失败", e?.message ?? String(e));
        jobId = null;
        await RNFS.unlink(part).catch(() => {});
        return { ok: false, error: e?.message ?? "下载失败，请重试" };
    } finally {
        busy = false;
        deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    }
}

function restoreInstalled(model: IModelInfo) {
    setActiveModel(model.id);
    setStatus({
        setup: "installed",
        modelId: model.id,
        targetModelId: undefined,
        bytesWritten: model.sizeBytes,
        totalBytes: model.sizeBytes,
        cancelable: false,
        error: undefined,
    });
}

/** 下载并启用指定档位; 旧模型在下载成功前保留, 失败时继续可用 */
export async function installModel(
    modelId: string,
    options: { allowCellular?: boolean } = {},
): Promise<IStartDownloadResult> {
    if (busy) {
        return { started: false, reason: "busy" };
    }
    const target = MODEL_CATALOG.find(it => it.id === modelId);
    if (!target) {
        return { started: false, reason: "failed", error: "模型不存在" };
    }
    if (await fileUsable(target)) {
        await removeOtherModelFiles(target.id);
        restoreInstalled(target);
        return { started: true };
    }
    const existing = await RNFS.stat(modelPath(target)).catch(() => null);
    if (existing) {
        await RNFS.unlink(modelPath(target)).catch(() => {});
    }
    if (Network.isCellular && !options.allowCellular) {
        return { started: false, reason: "cellular" };
    }
    const fsInfo = await RNFS.getFSInfo().catch(() => null);
    const freeSpace = Number(fsInfo?.freeSpace ?? 0);
    const required = Math.ceil(target.sizeBytes * MODEL_STORAGE_FACTOR);
    if (freeSpace > 0 && freeSpace < required) {
        return { started: false, reason: "storage" };
    }
    if (!target.downloadUrl) {
        return { started: false, reason: "failed", error: "下载源尚未配置" };
    }

    const previous = getActiveModel();
    const previousUsable =
        previous.id !== target.id && (await fileUsable(previous));

    const outcome = await downloadModelFile(target);
    if (outcome.ok) {
        await removeOtherModelFiles(target.id);
        restoreInstalled(target);
        return { started: true };
    }
    if (outcome.canceled) {
        if (previousUsable) {
            restoreInstalled(previous);
        } else {
            applyEvent("cancel", {
                bytesWritten: 0,
                cancelable: false,
                error: undefined,
            });
        }
        return { started: false, reason: "canceled" };
    }
    if (previousUsable) {
        restoreInstalled(previous);
    } else {
        setStatus({
            setup: "failed",
            modelId: previous.id,
            targetModelId: undefined,
            bytesWritten: 0,
            totalBytes: previous.sizeBytes,
            cancelable: false,
            error: outcome.error ?? "下载失败，请重试",
        });
    }
    return { started: false, reason: "failed", error: outcome.error };
}

export async function startModelDownload(
    options: { allowCellular?: boolean } = {},
): Promise<IStartDownloadResult> {
    return installModel(getActiveModelId(), options);
}

export async function cancelModelDownload(): Promise<void> {
    canceled = true;
    if (jobId != null) {
        RNFS.stopDownload(jobId);
        jobId = null;
    }
    busy = false;
    deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    await removePartFiles();
    if (status.setup !== "downloading" && status.setup !== "verifying") {
        return;
    }
    const active = getActiveModel();
    if (await fileUsable(active)) {
        restoreInstalled(active);
    } else {
        applyEvent("cancel", {
            targetModelId: undefined,
            bytesWritten: 0,
            cancelable: false,
            error: undefined,
        });
    }
}

/** 重新校验已安装模型; 返回 null 表示通过 */
export async function verifyInstalledModel(): Promise<string | null> {
    const model = getActiveModel();
    const path = modelPath(model);
    const info = await RNFS.stat(path).catch(() => null);
    if (!info) {
        if (Platform.OS === "ios") {
            const entries = await RNFS.readDir(
                RNFS.DocumentDirectoryPath,
            ).catch(() => []);
            if (
                entries.some(
                    it =>
                        it.isFile() &&
                        it.name.toLowerCase().endsWith(".gguf"),
                )
            ) {
                return "已检测到手动导入的模型文件，无需校验";
            }
        }
        const message = "模型文件不存在，请重新安装";
        setStatus({
            setup: "failed",
            bytesWritten: 0,
            error: message,
        });
        return message;
    }
    const size = Number(info.size);
    if (size !== model.sizeBytes) {
        const message = validateModelFile(size, null, model) ?? "文件校验失败";
        setStatus({ setup: "failed", bytesWritten: 0, error: message });
        return message;
    }
    setStatus({
        setup: "verifying",
        cancelable: false,
        bytesWritten: model.sizeBytes,
        totalBytes: model.sizeBytes,
    });
    const hash = await RNFS.hash(path, "sha256").catch(() => "");
    const verifyError = validateModelFile(size, hash, model);
    if (verifyError) {
        setStatus({
            setup: "failed",
            bytesWritten: 0,
            error: verifyError,
        });
        return verifyError;
    }
    setStatus({
        setup: "installed",
        bytesWritten: model.sizeBytes,
        totalBytes: model.sizeBytes,
        error: undefined,
    });
    return null;
}

export async function deleteInstalledModel(): Promise<void> {
    await cancelModelDownload();
    const model = getActiveModel();
    await RNFS.unlink(modelPath(model)).catch(() => {});
    await RNFS.unlink(partPath(model)).catch(() => {});
    applyEvent("delete", {
        bytesWritten: 0,
        totalBytes: model.sizeBytes,
        cancelable: false,
        error: undefined,
    });
}

export function formatStatusLabel(current: IModelStatus = status): string {
    switch (current.setup) {
    case "installed":
        return `已安装 · ${formatModelBytes(current.totalBytes)}`;
    case "downloading":
        return current.bytesWritten > 0
            ? `下载中 ${Math.floor(
                (current.bytesWritten / current.totalBytes) * 100,
            )}%`
            : "正在准备模型";
    case "verifying":
        return "校验中";
    case "failed":
        return "安装失败";
    case "skipped":
        return "未安装（已跳过）";
    default:
        return "未安装";
    }
}
