/**
 * 设备能力检测: 只读 RAM / 可用存储 / 系统版本 / 64 位
 * 复用已有 react-native-device-info, 不读任何设备唯一标识
 */
import { Platform } from "react-native";
import DeviceInfo from "react-native-device-info";
import RNFS from "react-native-fs";
import {
    IModelInfo,
    IModelRecommendation,
    MODEL_CATALOG,
    recommendModel,
} from "./modelCatalog";

export interface IDeviceCapability {
    platform: "android" | "ios";
    totalRamBytes: number;
    freeStorageBytes: number;
    systemVersion: string;
    is64Bit: boolean;
    modelName: string;
}

function safeModelName() {
    try {
        return DeviceInfo.getModel();
    } catch {
        return "";
    }
}

function safeSystemVersion() {
    try {
        return DeviceInfo.getSystemVersion();
    } catch {
        return "";
    }
}

export async function detectDeviceCapability(): Promise<IDeviceCapability> {
    let totalRamBytes = await DeviceInfo.getTotalMemory().catch(() => 0);
    if (!totalRamBytes) {
        try {
            totalRamBytes = DeviceInfo.getTotalMemorySync();
        } catch {}
    }

    let freeStorageBytes = 0;
    try {
        freeStorageBytes = await DeviceInfo.getFreeDiskStorage();
    } catch {}
    if (!freeStorageBytes) {
        const fsInfo = await RNFS.getFSInfo().catch(() => null);
        freeStorageBytes = Number(fsInfo?.freeSpace ?? 0);
    }

    // iOS 15.1+ 设备均为 64 位; Android 读 ABI 列表
    let is64Bit = true;
    if (Platform.OS === "android") {
        try {
            is64Bit = DeviceInfo.supported64BitAbisSync().length > 0;
        } catch {
            is64Bit = true;
        }
    }

    return {
        platform: Platform.OS === "ios" ? "ios" : "android",
        totalRamBytes,
        freeStorageBytes,
        systemVersion: safeSystemVersion(),
        is64Bit,
        modelName: safeModelName(),
    };
}

export function getModelRecommendation(
    capability: IDeviceCapability,
    models: IModelInfo[] = MODEL_CATALOG,
): IModelRecommendation {
    return recommendModel(
        {
            totalRamBytes: capability.totalRamBytes,
            freeStorageBytes: capability.freeStorageBytes,
        },
        models,
    );
}
