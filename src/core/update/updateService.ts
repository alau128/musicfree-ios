/**
 * 应用内 APK 更新: 检查清单 / 下载 / 校验 / 调起系统安装器
 * 下载文件固定在 filesDir/updates/, 与 FileProvider 配置对应
 */
import axios from "axios";
import { Platform } from "react-native";
import DeviceInfo from "react-native-device-info";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { atom, getDefaultStore } from "jotai";
import RNFS from "react-native-fs";
import ApkInstaller from "@/native/apkInstaller";
import { errorLog } from "@/utils/log";
import {
    UPDATE_APK_PART_PATH,
    UPDATE_APK_PATH,
    UPDATE_DIR,
    UPDATE_MANIFEST_URLS,
} from "@/constants/updateConst";
import {
    ICurrentVersion,
    IUpdateManifest,
    parseUpdateManifest,
    shouldUpdate,
} from "./updateManifest";

const KEEP_AWAKE_TAG = "apk-update-download";

export type UpdateState =
    | "idle"
    | "downloading"
    | "verifying"
    | "ready"
    | "permission"
    | "installing"
    | "error";

export interface IUpdateStatus {
    state: UpdateState;
    version?: string;
    bytesWritten: number;
    totalBytes: number;
    error?: string;
}

let status: IUpdateStatus = {
    state: "idle",
    bytesWritten: 0,
    totalBytes: 0,
};

export const updateStatusAtom = atom<IUpdateStatus>(status);

function setStatus(patch: Partial<IUpdateStatus>) {
    status = { ...status, ...patch };
    getDefaultStore().set(updateStatusAtom, status);
}

let jobId: number | null = null;
let canceled = false;
let busy = false;

function getCurrentVersion(): ICurrentVersion {
    const buildNumber = Number(DeviceInfo.getBuildNumber());
    return {
        version: DeviceInfo.getVersion(),
        versionCode:
            Platform.OS === "android" &&
            Number.isInteger(buildNumber) &&
            buildNumber > 0
                ? buildNumber
                : undefined,
    };
}

export type CheckUpdateResult =
    | { status: "update"; manifest: IUpdateManifest }
    | { status: "latest" }
    | { status: "error"; message: string };

export async function checkForUpdate(): Promise<CheckUpdateResult> {
    if (!UPDATE_MANIFEST_URLS.length) {
        return { status: "error", message: "未配置更新地址" };
    }
    let lastError = "检查更新失败，请稍后重试";
    for (const url of UPDATE_MANIFEST_URLS) {
        try {
            const response = await axios.get(url, {
                timeout: 10000,
                params: { t: Date.now() },
            });
            const parsed = parseUpdateManifest(response.data);
            if (!parsed.ok) {
                errorLog("更新清单异常", parsed.reason);
                lastError = "更新清单异常，请稍后重试";
                continue;
            }
            if (shouldUpdate(parsed.manifest, getCurrentVersion())) {
                return { status: "update", manifest: parsed.manifest };
            }
            return { status: "latest" };
        } catch (e: any) {
            errorLog("检查更新失败", e?.message ?? String(e));
        }
    }
    return { status: "error", message: lastError };
}

/** 打开弹窗前准备状态, 同一版本的下载/已就绪状态保留 */
export function prepareUpdate(manifest: IUpdateManifest) {
    const reusableStates: UpdateState[] = [
        "downloading",
        "verifying",
        "ready",
        "permission",
        "installing",
    ];
    if (
        status.version === manifest.version &&
        reusableStates.includes(status.state)
    ) {
        return;
    }
    setStatus({
        state: "idle",
        version: manifest.version,
        bytesWritten: 0,
        totalBytes: manifest.sizeBytes,
        error: undefined,
    });
}

function failUpdate(manifest: IUpdateManifest, message: string) {
    setStatus({
        state: "error",
        version: manifest.version,
        error: message,
        bytesWritten: 0,
        totalBytes: manifest.sizeBytes,
    });
}

type DownloadAttemptResult =
    | { ok: true }
    | { ok: false; canceled?: boolean; error: string };

async function downloadFromUrl(
    manifest: IUpdateManifest,
    fromUrl: string,
): Promise<DownloadAttemptResult> {
    await RNFS.unlink(UPDATE_APK_PART_PATH).catch(() => {});
    setStatus({
        state: "downloading",
        version: manifest.version,
        bytesWritten: 0,
        totalBytes: manifest.sizeBytes,
        error: undefined,
    });

    const job = RNFS.downloadFile({
        fromUrl,
        toFile: UPDATE_APK_PART_PATH,
        progressDivider: 1,
        progress: res => {
            if (!canceled) {
                setStatus({
                    bytesWritten: res.bytesWritten,
                    totalBytes:
                        res.contentLength > 0
                            ? res.contentLength
                            : manifest.sizeBytes,
                });
            }
        },
    });
    jobId = job.jobId;
    const result = await job.promise.catch(() => null);
    if (canceled) {
        return { ok: false, canceled: true, error: "已取消" };
    }
    jobId = null;
    if (!result || result.statusCode < 200 || result.statusCode >= 400) {
        await RNFS.unlink(UPDATE_APK_PART_PATH).catch(() => {});
        return {
            ok: false,
            error: `下载失败（HTTP ${result?.statusCode ?? "网络错误"}），请重试`,
        };
    }

    setStatus({ state: "verifying" });
    const info = await RNFS.stat(UPDATE_APK_PART_PATH).catch(() => null);
    const size = Number(info?.size ?? 0);
    if (size !== manifest.sizeBytes) {
        await RNFS.unlink(UPDATE_APK_PART_PATH).catch(() => {});
        return { ok: false, error: "安装包大小校验失败，请重试" };
    }
    const hash = await RNFS.hash(UPDATE_APK_PART_PATH, "sha256").catch(
        () => "",
    );
    if (hash.toLowerCase() !== manifest.sha256) {
        await RNFS.unlink(UPDATE_APK_PART_PATH).catch(() => {});
        return { ok: false, error: "安装包校验失败（SHA-256 不一致），请重试" };
    }

    await RNFS.moveFile(UPDATE_APK_PART_PATH, UPDATE_APK_PATH);
    return { ok: true };
}

/** 依次尝试清单里的镜像, 全部失败才报错 */
export async function downloadUpdate(
    manifest: IUpdateManifest,
): Promise<boolean> {
    if (busy) {
        return false;
    }
    busy = true;
    canceled = false;
    try {
        const fsInfo = await RNFS.getFSInfo().catch(() => null);
        if (
            fsInfo &&
            fsInfo.freeSpace > 0 &&
            fsInfo.freeSpace < manifest.sizeBytes * 2
        ) {
            failUpdate(manifest, "存储空间不足，请清理后重试");
            return false;
        }

        await RNFS.mkdir(UPDATE_DIR).catch(() => {});
        await RNFS.unlink(UPDATE_APK_PART_PATH).catch(() => {});
        await RNFS.unlink(UPDATE_APK_PATH).catch(() => {});
        activateKeepAwakeAsync(KEEP_AWAKE_TAG).catch(() => {});

        let lastError = "下载失败，请检查网络后重试";
        for (const url of manifest.download) {
            if (canceled) {
                return false;
            }
            const attempt = await downloadFromUrl(manifest, url);
            if (attempt.ok) {
                setStatus({
                    state: "ready",
                    bytesWritten: manifest.sizeBytes,
                    totalBytes: manifest.sizeBytes,
                    error: undefined,
                });
                return true;
            }
            if (attempt.canceled) {
                return false;
            }
            lastError = attempt.error;
        }
        failUpdate(manifest, lastError);
        return false;
    } catch (e: any) {
        errorLog("更新包下载失败", e?.message ?? String(e));
        await RNFS.unlink(UPDATE_APK_PART_PATH).catch(() => {});
        failUpdate(manifest, e?.message ?? "下载失败，请重试");
        return false;
    } finally {
        busy = false;
        jobId = null;
        deactivateKeepAwake(KEEP_AWAKE_TAG).catch(() => {});
    }
}

export async function cancelUpdate() {
    canceled = true;
    if (jobId != null) {
        try {
            RNFS.stopDownload(jobId);
        } catch {
            // 下载任务可能已结束
        }
        jobId = null;
    }
    await RNFS.unlink(UPDATE_APK_PART_PATH).catch(() => {});
    setStatus({
        state: "idle",
        bytesWritten: 0,
        error: undefined,
    });
}

/** 调起系统安装器; 无未知来源权限时进入 permission 状态 */
export async function installDownloadedApk(
    manifest: IUpdateManifest,
): Promise<boolean> {
    try {
        const exists = await RNFS.exists(UPDATE_APK_PATH).catch(() => false);
        if (!exists) {
            failUpdate(manifest, "安装包不存在，请重新下载");
            return false;
        }
        const canInstall = await ApkInstaller.canInstallPackages().catch(
            () => false,
        );
        if (!canInstall) {
            setStatus({ state: "permission", error: undefined });
            return false;
        }
        setStatus({ state: "installing", error: undefined });
        await ApkInstaller.installApk(UPDATE_APK_PATH);
        return true;
    } catch (e: any) {
        const message = e?.message ?? "无法启动系统安装器";
        if (e?.code === "E_NO_PERMISSION" || /未知应用/.test(message)) {
            setStatus({ state: "permission", error: undefined });
            return false;
        }
        failUpdate(manifest, message);
        return false;
    }
}

export async function openInstallPermissionSettings(): Promise<boolean> {
    return ApkInstaller.openInstallPermissionSettings().catch(() => false);
}

export type ResumeUpdateResult =
    | "updated"
    | "ready"
    | "permission"
    | "unchanged";

/** 从安装器/设置页返回后刷新状态 */
export async function recheckUpdateAfterResume(
    manifest: IUpdateManifest,
): Promise<ResumeUpdateResult> {
    if (status.state === "permission") {
        const canInstall = await ApkInstaller.canInstallPackages().catch(
            () => false,
        );
        if (canInstall) {
            setStatus({ state: "ready", error: undefined });
            return "ready";
        }
        return "permission";
    }
    if (status.state === "installing") {
        const installedCode = Number(DeviceInfo.getBuildNumber());
        if (
            Number.isInteger(manifest.versionCode) &&
            Number.isInteger(installedCode) &&
            installedCode >= manifest.versionCode!
        ) {
            await cleanupStaleUpdateFiles();
            setStatus({
                state: "idle",
                version: manifest.version,
                bytesWritten: 0,
                error: undefined,
            });
            return "updated";
        }
        setStatus({ state: "ready", error: undefined });
        return "ready";
    }
    return "unchanged";
}

export async function cleanupStaleUpdateFiles() {
    await RNFS.unlink(UPDATE_APK_PART_PATH).catch(() => {});
    await RNFS.unlink(UPDATE_APK_PATH).catch(() => {});
}
