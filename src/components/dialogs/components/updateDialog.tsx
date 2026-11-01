import React, { useEffect, useState } from "react";
import {
    AppState,
    Platform,
    StyleSheet,
    TouchableOpacity,
    View,
} from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import Clipboard from "@react-native-clipboard/clipboard";
import { useAtomValue } from "jotai";
import Dialog from "./base";
import ThemeText from "@/components/base/themeText";
import Checkbox from "@/components/base/checkbox";
import useColors from "@/hooks/useColors";
import rpx from "@/utils/rpx";
import openUrl from "@/utils/openUrl";
import Toast from "@/utils/toast";
import PersistStatus from "@/utils/persistStatus";
import { hideDialog } from "../useDialog";
import {
    cancelUpdate,
    downloadUpdate,
    installDownloadedApk,
    openInstallPermissionSettings,
    recheckUpdateAfterResume,
    updateStatusAtom,
} from "@/core/update/updateService";
import { formatBytes, IUpdateManifest } from "@/core/update/updateManifest";

interface IUpdateDialogProps {
    manifest: IUpdateManifest;
}

export default function UpdateDialog(props: IUpdateDialogProps) {
    const { manifest } = props;
    const status = useAtomValue(updateStatusAtom);
    const colors = useColors();
    const [skipChecked, setSkipChecked] = useState(false);

    const busy =
        status.state === "downloading" ||
        status.state === "verifying" ||
        status.state === "installing";

    function persistSkipIfNeeded() {
        if (skipChecked) {
            PersistStatus.set("app.skipVersion", manifest.version);
        }
    }

    function dismiss() {
        if (busy) {
            return;
        }
        persistSkipIfNeeded();
        hideDialog();
    }

    function openBrowserDownload() {
        PersistStatus.set("app.skipVersion", undefined);
        openUrl(manifest.download[0]);
        Clipboard.setString(manifest.download[0]);
        hideDialog();
    }

    function startDownload() {
        setSkipChecked(false);
        PersistStatus.set("app.skipVersion", undefined);
        downloadUpdate(manifest);
    }

    function install() {
        installDownloadedApk(manifest);
    }

    async function goToPermissionSettings() {
        const opened = await openInstallPermissionSettings();
        if (!opened) {
            Toast.warn("无法打开系统设置，请手动允许安装未知应用");
        }
    }

    useEffect(() => {
        if (Platform.OS !== "android") {
            return;
        }
        const subscription = AppState.addEventListener("change", next => {
            if (next === "active") {
                recheckUpdateAfterResume(manifest).then(result => {
                    if (result === "updated") {
                        hideDialog();
                        Toast.success("更新完成");
                    }
                });
            }
        });
        return () => subscription.remove();
    }, [manifest]);

    const totalBytes = status.totalBytes || manifest.sizeBytes;
    const percent =
        totalBytes > 0
            ? Math.max(0, Math.min(1, status.bytesWritten / totalBytes))
            : 0;

    let stateNode: React.ReactNode = null;
    if (status.state === "downloading") {
        stateNode = (
            <>
                <View
                    style={[
                        styles.progressTrack,
                        {
                            backgroundColor:
                                colors.divider ?? "rgba(128,128,128,0.25)",
                        },
                    ]}>
                    <View
                        style={[
                            styles.progressFill,
                            {
                                backgroundColor: colors.primary,
                                width: `${Math.round(percent * 100)}%`,
                            },
                        ]}
                    />
                </View>
                <ThemeText
                    fontSize="tag"
                    fontColor="textSecondary"
                    style={styles.stateText}>
                    {Math.round(percent * 100)}% ·{" "}
                    {formatBytes(status.bytesWritten)} /{" "}
                    {formatBytes(totalBytes)}
                </ThemeText>
            </>
        );
    } else if (status.state === "verifying") {
        stateNode = (
            <ThemeText
                fontSize="tag"
                fontColor="textSecondary"
                style={styles.stateText}>
                正在校验安装包…
            </ThemeText>
        );
    } else if (status.state === "ready") {
        stateNode = (
            <ThemeText
                fontSize="tag"
                fontColor="textSecondary"
                style={styles.stateText}>
                安装包已校验，可安装
            </ThemeText>
        );
    } else if (status.state === "permission") {
        stateNode = (
            <ThemeText
                fontSize="tag"
                fontColor="textSecondary"
                style={styles.stateText}>
                需要允许「安装未知应用」才能完成更新，授权返回后会自动继续。
            </ThemeText>
        );
    } else if (status.state === "installing") {
        stateNode = (
            <ThemeText
                fontSize="tag"
                fontColor="textSecondary"
                style={styles.stateText}>
                请在系统安装界面完成更新。
            </ThemeText>
        );
    } else if (status.state === "error") {
        stateNode = (
            <ThemeText
                fontSize="tag"
                fontColor="textSecondary"
                style={styles.stateText}>
                {status.error ?? "更新失败，请重试"}
            </ThemeText>
        );
    }

    const actions =
        Platform.OS !== "android"
            ? [
                { title: "取消", onPress: dismiss },
                {
                    title: "浏览器下载",
                    type: "primary" as const,
                    onPress: openBrowserDownload,
                },
            ]
            : status.state === "downloading"
                ? [{ title: "取消", onPress: () => cancelUpdate() }]
                : status.state === "verifying" ||
                status.state === "installing"
                    ? undefined
                    : status.state === "permission"
                        ? [
                            { title: "稍后", onPress: dismiss },
                            {
                                title: "去设置",
                                type: "primary" as const,
                                onPress: goToPermissionSettings,
                            },
                        ]
                        : status.state === "ready"
                            ? [
                                { title: "稍后", onPress: dismiss },
                                {
                                    title: "安装",
                                    type: "primary" as const,
                                    onPress: install,
                                },
                            ]
                            : status.state === "error"
                                ? [
                                    { title: "稍后", onPress: dismiss },
                                    {
                                        title: "重试",
                                        type: "primary" as const,
                                        onPress: startDownload,
                                    },
                                ]
                                : [
                                    { title: "稍后", onPress: dismiss },
                                    {
                                        title: "立即更新",
                                        type: "primary" as const,
                                        onPress: startDownload,
                                    },
                                ];

    return (
        <Dialog onDismiss={dismiss}>
            <Dialog.Title stringContent>
                {`发现新版本 ${manifest.version}`}
            </Dialog.Title>
            <Dialog.Content>
                <ScrollView style={styles.logContainer}>
                    {manifest.changeLog.map(item => (
                        <ThemeText key={item} fontSize="content" style={styles.logItem}>
                            {item}
                        </ThemeText>
                    ))}
                </ScrollView>
                <ThemeText
                    fontSize="tag"
                    fontColor="textSecondary"
                    style={styles.meta}>
                    {`安装包 ${formatBytes(manifest.sizeBytes)}`}
                </ThemeText>
                {stateNode}
                {status.state === "idle" ? (
                    <TouchableOpacity
                        style={styles.skipRow}
                        onPress={() => setSkipChecked(value => !value)}>
                        <Checkbox checked={skipChecked} />
                        <ThemeText
                            fontSize="tag"
                            fontColor="textSecondary"
                            style={styles.skipHint}>
                            跳过此版本
                        </ThemeText>
                    </TouchableOpacity>
                ) : null}
                {status.state === "error" ? (
                    <TouchableOpacity onPress={openBrowserDownload}>
                        <ThemeText
                            fontSize="tag"
                            fontColor="textSecondary"
                            style={styles.browserHint}>
                            下载失败？用浏览器打开下载链接
                        </ThemeText>
                    </TouchableOpacity>
                ) : null}
            </Dialog.Content>
            {actions ? <Dialog.Actions actions={actions} /> : null}
        </Dialog>
    );
}

const styles = StyleSheet.create({
    logContainer: {
        maxHeight: rpx(280),
    },
    logItem: {
        lineHeight: rpx(40),
        marginBottom: rpx(8),
    },
    meta: {
        marginTop: rpx(12),
    },
    stateText: {
        marginTop: rpx(16),
    },
    progressTrack: {
        height: rpx(10),
        borderRadius: rpx(5),
        marginTop: rpx(24),
        overflow: "hidden",
    },
    progressFill: {
        height: "100%",
        borderRadius: rpx(5),
    },
    skipRow: {
        flexDirection: "row",
        alignItems: "center",
        marginTop: rpx(24),
        alignSelf: "flex-start",
    },
    skipHint: {
        marginLeft: rpx(12),
    },
    browserHint: {
        marginTop: rpx(20),
        textDecorationLine: "underline",
    },
});
