import { NativeModule, NativeModules } from "react-native";

interface IApkInstaller extends NativeModule {
    canInstallPackages: () => Promise<boolean>;
    openInstallPermissionSettings: () => Promise<boolean>;
    installApk: (path: string) => Promise<boolean>;
}

const NativeApkInstaller = NativeModules.ApkInstaller as
    | IApkInstaller
    | undefined;

const fallbackApkInstaller = {
    canInstallPackages: async () => false,
    openInstallPermissionSettings: async () => false,
    installApk: async () => {
        throw new Error("当前平台不支持应用内安装");
    },
} as unknown as IApkInstaller;

export const isApkInstallerAvailable = !!NativeApkInstaller;

export default NativeApkInstaller ?? fallbackApkInstaller;
