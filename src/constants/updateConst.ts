import RNFS from "react-native-fs";

const RELEASE_BASE =
    "https://github.com/alau128/musicfree-ios/releases/download/app-updates";

/** ModelScope 国内直连优先; GitHub 代理/直连仅作备用 */
export const UPDATE_MANIFEST_URLS = [
    "https://modelscope.cn/models/again121212/musicfree-android-builds/resolve/master/version.json",
    `https://gh-proxy.com/${RELEASE_BASE}/version.json`,
    `${RELEASE_BASE}/version.json`,
];

export const UPDATE_DIR = `${RNFS.DocumentDirectoryPath}/updates`;
export const UPDATE_APK_PATH = `${UPDATE_DIR}/update.apk`;
export const UPDATE_APK_PART_PATH = `${UPDATE_APK_PATH}.part`;
