import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Linking,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import { useAtomValue } from "jotai";
import bootstrapAtom from "@/entry/bootstrap/bootstrap.atom";
import ThemeText from "@/components/base/themeText";
import Toast from "@/utils/toast";
import Network from "@/utils/network";
import useColors from "@/hooks/useColors";
import { SCENE_COLORS, SCENE_PRESS_OPACITY } from "@/pages/home/components/sceneHome/palette";
import rpx from "@/utils/rpx";
import {
    detectDeviceCapability,
    getModelRecommendation,
    IDeviceCapability,
} from "@/core/model/deviceCapability";
import {
    formatModelBytes,
    IModelInfo,
    modelFitsDevice,
    MODEL_CATALOG,
} from "@/core/model/modelCatalog";
import { releaseLocalLlama } from "../llamaService";
import {
    cancelModelDownload,
    closeModelSetup,
    deleteInstalledModel,
    ensureModelSynced,
    getActiveModel,
    getActiveModelId,
    getModelSetupState,
    installModel,
    isModelInstalled,
    markModelSkipped,
    modelSetupVisibleAtom,
    modelStatusAtom,
    openModelSetup,
    verifyInstalledModel,
} from "@/core/model/modelManager";

type OverlayView = "main" | "skipConfirm" | "picker";

function formatGb(bytes: number) {
    if (!bytes || bytes <= 0) {
        return "未知";
    }
    return `${Math.round(bytes / 1e9)}GB`;
}

/** 首启/设置里的模型选择与下载弹窗 (不新增路由) */
export default function ModelSetupOverlay() {
    const bootstrap = useAtomValue(bootstrapAtom);
    const visible = useAtomValue(modelSetupVisibleAtom);
    const status = useAtomValue(modelStatusAtom);
    const colors = useColors();
    const [capability, setCapability] = useState<IDeviceCapability | null>(
        null,
    );
    const [detecting, setDetecting] = useState(false);
    const [selectedId, setSelectedId] = useState(getActiveModelId());
    const [view, setView] = useState<OverlayView>("main");

    const activeModel = getActiveModel();
    const installed = status.setup === "installed";
    const downloading =
        status.setup === "downloading" || status.setup === "verifying";
    const selectedModel =
        MODEL_CATALOG.find(it => it.id === selectedId) ?? activeModel;
    const downloadingModel = status.targetModelId
        ? MODEL_CATALOG.find(it => it.id === status.targetModelId) ??
          selectedModel
        : selectedModel;
    const recommendation = capability
        ? getModelRecommendation(capability)
        : null;
    const selectedFit = capability
        ? modelFitsDevice(
            {
                totalRamBytes: capability.totalRamBytes,
                freeStorageBytes: capability.freeStorageBytes,
            },
            selectedModel,
        )
        : null;
    const canInstall =
        !!capability &&
        !detecting &&
        !!selectedFit?.ram &&
        !!selectedFit?.storage;
    const percent =
        status.totalBytes > 0
            ? Math.min(
                100,
                Math.floor(
                    (status.bytesWritten / status.totalBytes) * 100,
                ),
            )
            : 0;

    useEffect(() => {
        if (bootstrap.state !== "Done") {
            return;
        }
        let cancelled = false;
        ensureModelSynced()
            .then(() => {
                if (!cancelled && getModelSetupState() === "none") {
                    openModelSetup();
                }
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, [bootstrap.state]);

    useEffect(() => {
        if (!visible) {
            return;
        }
        setView(isModelInstalled() ? "main" : "picker");
        setDetecting(true);
        let cancelled = false;
        detectDeviceCapability()
            .then(cap => {
                if (cancelled) {
                    return;
                }
                setCapability(cap);
                if (isModelInstalled()) {
                    setSelectedId(getActiveModelId());
                } else {
                    setSelectedId(getModelRecommendation(cap).model.id);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setCapability(null);
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setDetecting(false);
                }
            });
        return () => {
            cancelled = true;
        };
    }, [visible]);

    function openLicense(model: IModelInfo) {
        Linking.openURL(model.licenseUrl).catch(() =>
            Toast.warn("无法打开许可链接"),
        );
    }

    function confirmSkip() {
        markModelSkipped();
        closeModelSetup();
        Toast.warn("已跳过，可在 设置 → 本地模型 安装");
    }

    async function startInstall(allowCellular: boolean) {
        const switching =
            isModelInstalled() && getActiveModelId() !== selectedModel.id;
        if (switching) {
            // 先释放旧模型, 避免切换后仍占用旧上下文
            await releaseLocalLlama().catch(() => {});
        }
        const result = await installModel(selectedModel.id, {
            allowCellular,
        });
        if (getModelSetupState() === "installed") {
            Toast.success(
                switching
                    ? `已切换到 ${getActiveModel().name}`
                    : "离线 AI 已就绪",
            );
            setView("main");
            closeModelSetup();
            return;
        }
        if (result.reason === "storage") {
            Toast.warn("可用存储不足，请先清理空间");
        } else if (result.reason === "failed") {
            setView(isModelInstalled() ? "main" : "picker");
            Toast.warn(result.error ?? "模型下载失败");
        } else if (result.reason === "canceled") {
            setView(isModelInstalled() ? "main" : "picker");
        }
    }

    function beginInstall() {
        if (!canInstall) {
            return;
        }
        const proceed = () => {
            if (Network.isCellular) {
                Alert.alert(
                    "使用移动网络下载？",
                    `将消耗约 ${formatModelBytes(
                        selectedModel.sizeBytes,
                    )} 流量，建议连接 Wi-Fi。`,
                    [
                        { text: "取消", style: "cancel" },
                        {
                            text: "继续下载",
                            onPress: () => {
                                startInstall(true).catch(() => {});
                            },
                        },
                    ],
                );
                return;
            }
            startInstall(false).catch(() => {});
        };

        if (isModelInstalled() && getActiveModelId() !== selectedModel.id) {
            Alert.alert(
                "更换模型？",
                "新模型下载完成前会继续使用当前模型；下载成功后旧模型会被删除。",
                [
                    { text: "取消", style: "cancel" },
                    { text: "下载并更换", onPress: proceed },
                ],
            );
            return;
        }
        proceed();
    }

    async function onVerify() {
        const error = await verifyInstalledModel().catch(
            e => e?.message ?? "校验失败",
        );
        if (error) {
            Toast.warn(error);
        } else {
            Toast.success("模型校验通过");
        }
    }

    function onDelete() {
        Alert.alert(
            "删除本地模型？",
            `将释放约 ${formatModelBytes(
                activeModel.sizeBytes,
            )} 空间，AI 聊天和日推会暂停。`,
            [
                { text: "取消", style: "cancel" },
                {
                    text: "删除",
                    style: "destructive",
                    onPress: () => {
                        (async () => {
                            await releaseLocalLlama().catch(() => {});
                            try {
                                await deleteInstalledModel();
                                Toast.success("模型已删除");
                            } catch {
                                Toast.warn("删除失败，请重试");
                            }
                        })().catch(() => {});
                    },
                },
            ],
        );
    }

    function handleClose() {
        if (view === "skipConfirm") {
            setView(installed ? "main" : "picker");
            return;
        }
        if (downloading) {
            if (status.cancelable) {
                Toast.warn("下载会在后台继续，可在「本地模型」查看进度");
            }
            closeModelSetup();
            return;
        }
        if (installed) {
            if (view === "picker") {
                setView("main");
                return;
            }
            closeModelSetup();
            return;
        }
        if (status.setup === "failed") {
            closeModelSetup();
            return;
        }
        // 首次引导不能通过返回键绕过, 必须走二次确认
        setView("skipConfirm");
    }

    const highlight = colors.textHighlight ?? colors.primary;
    const cardBackground = colors.pageBackground ?? colors.background;

    let content: React.ReactNode = null;

    if (view === "skipConfirm" && !installed && !downloading) {
        content = (
            <>
                <ThemeText fontSize="subTitle" fontWeight="bold">
                    暂不安装离线模型？
                </ThemeText>
                <ThemeText
                    fontSize="description"
                    fontColor="textSecondary"
                    style={styles.hint}>
                    不安装离线模型，AI 点歌和 AI 日推将不可用。你可以稍后在「设置
                    → 本地模型」安装。
                </ThemeText>
                <View style={styles.actions}>
                    <Pressable style={({ pressed }) => [
                        styles.button,
                        pressed ? styles.pressed : null,
                    ]} onPress={confirmSkip}>
                        <ThemeText
                            fontSize="content"
                            fontColor="textSecondary">
                            仍要跳过
                        </ThemeText>
                    </Pressable>
                    <Pressable
                        style={({ pressed }) => [
                            styles.button,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={() =>
                            setView(isModelInstalled() ? "main" : "picker")
                        }>
                        <ThemeText
                            fontSize="content"
                            fontColor="textHighlight">
                            返回安装
                        </ThemeText>
                    </Pressable>
                </View>
            </>
        );
    } else if (downloading) {
        const verifying = status.setup === "verifying";
        content = (
            <>
                <ThemeText fontSize="subTitle" fontWeight="bold">
                    {verifying ? "正在校验模型…" : "正在下载模型…"}
                </ThemeText>
                <ThemeText
                    fontSize="description"
                    fontColor="textSecondary"
                    style={styles.hint}>
                    {downloadingModel.name}（
                    {formatModelBytes(downloadingModel.sizeBytes)}）
                </ThemeText>
                {verifying ? (
                    <ActivityIndicator
                        style={styles.spinner}
                        color={highlight}
                    />
                ) : (
                    <>
                        <ThemeText
                            fontSize="description"
                            fontColor="textSecondary"
                            style={styles.hint}>
                            {formatModelBytes(status.bytesWritten)} /{" "}
                            {formatModelBytes(status.totalBytes)}（{percent}%）
                        </ThemeText>
                        <View
                            style={[
                                styles.progressTrack,
                                { backgroundColor: colors.placeholder },
                            ]}>
                            <View
                                style={[
                                    styles.progressBar,
                                    {
                                        backgroundColor: highlight,
                                        width: `${percent}%`,
                                    },
                                ]}
                            />
                        </View>
                    </>
                )}
                <ThemeText
                    fontSize="tag"
                    fontColor="textSecondary"
                    style={styles.hint}>
                    可锁屏下载；关闭窗口后仍会继续
                </ThemeText>
                {status.cancelable ? (
                    <View style={styles.actions}>
                        <Pressable
                            style={({ pressed }) => [
                                styles.button,
                                pressed ? styles.pressed : null,
                            ]}
                            onPress={() => {
                                cancelModelDownload()
                                    .then(() =>
                                        Toast.warn("已取消下载"),
                                    )
                                    .catch(() => {});
                            }}>
                            <ThemeText
                                fontSize="content"
                                fontColor="textSecondary">
                                取消下载
                            </ThemeText>
                        </Pressable>
                    </View>
                ) : null}
            </>
        );
    } else if (installed && view !== "picker") {
        content = (
            <>
                <ThemeText fontSize="subTitle" fontWeight="bold">
                    本地模型
                </ThemeText>
                <ThemeText
                    fontSize="description"
                    fontColor="textSecondary"
                    style={styles.hint}>
                    已安装 · {activeModel.name}（
                    {formatModelBytes(activeModel.sizeBytes)}）
                </ThemeText>
                <View style={styles.actionsWrap}>
                    <Pressable
                        style={({ pressed }) => [
                            styles.linkButton,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={() => onVerify().catch(() => {})}>
                        <ThemeText
                            fontSize="content"
                            fontColor="textHighlight">
                            重新校验
                        </ThemeText>
                    </Pressable>
                    <Pressable
                        style={({ pressed }) => [
                            styles.linkButton,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={() => {
                            setSelectedId(
                                recommendation?.model.id ??
                                    getActiveModelId(),
                            );
                            setView("picker");
                        }}>
                        <ThemeText
                            fontSize="content"
                            fontColor="textHighlight">
                            更换模型
                        </ThemeText>
                    </Pressable>
                    <Pressable
                        style={({ pressed }) => [
                            styles.linkButton,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={() => openLicense(activeModel)}>
                        <ThemeText
                            fontSize="content"
                            fontColor="textSecondary">
                            查看许可
                        </ThemeText>
                    </Pressable>
                    <Pressable
                        style={({ pressed }) => [
                            styles.linkButton,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={onDelete}>
                        <ThemeText
                            fontSize="content"
                            fontColor="textSecondary">
                            删除模型
                        </ThemeText>
                    </Pressable>
                </View>
                <View style={styles.actions}>
                    <Pressable style={({ pressed }) => [
                        styles.button,
                        pressed ? styles.pressed : null,
                    ]} onPress={closeModelSetup}>
                        <ThemeText
                            fontSize="content"
                            fontColor="textHighlight">
                            关闭
                        </ThemeText>
                    </Pressable>
                </View>
            </>
        );
    } else if (status.setup === "failed" && !installed) {
        content = (
            <>
                <ThemeText fontSize="subTitle" fontWeight="bold">
                    安装失败
                </ThemeText>
                <ThemeText
                    fontSize="description"
                    fontColor="textSecondary"
                    style={styles.hint}>
                    {status.error ?? "网络异常或文件校验未通过，请重试。"}
                </ThemeText>
                <View style={styles.actions}>
                    <Pressable
                        style={({ pressed }) => [
                            styles.button,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={closeModelSetup}>
                        <ThemeText
                            fontSize="content"
                            fontColor="textSecondary">
                            关闭
                        </ThemeText>
                    </Pressable>
                    <Pressable
                        style={({ pressed }) => [
                            styles.button,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={() => setView("skipConfirm")}>
                        <ThemeText
                            fontSize="content"
                            fontColor="textSecondary">
                            暂不安装
                        </ThemeText>
                    </Pressable>
                    <Pressable
                        style={({ pressed }) => [
                            styles.button,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={() => beginInstall()}>
                        <ThemeText
                            fontSize="content"
                            fontColor="textHighlight">
                            重试
                        </ThemeText>
                    </Pressable>
                </View>
            </>
        );
    } else {
        const switching =
            isModelInstalled() && getActiveModelId() !== selectedModel.id;
        content = (
            <>
                <ThemeText fontSize="subTitle" fontWeight="bold">
                    {switching ? "更换模型" : "启用离线 AI"}
                </ThemeText>
                <ThemeText
                    fontSize="description"
                    fontColor="textSecondary"
                    style={styles.hint}>
                    离线 AI
                    需要模型文件，按设备配置选择一档在线下载（国内 ModelScope
                    直连），下载后完全离线运行。
                </ThemeText>
                <ThemeText
                    fontSize="tag"
                    fontColor="textSecondary"
                    style={styles.hint}>
                    {detecting
                        ? "正在检测设备…"
                        : capability
                            ? `设备：${
                                capability.modelName ||
                                (capability.platform === "ios"
                                    ? "iPhone"
                                    : "Android")
                            } · 内存 ${formatGb(
                                capability.totalRamBytes,
                            )} · 可用存储 ${formatGb(
                                capability.freeStorageBytes,
                            )} · ${capability.platform === "ios" ? "iOS" : "Android"} ${
                                capability.systemVersion
                            }${Platform.OS === "android" ? (capability.is64Bit ? " · 64 位" : " · 32 位") : ""}`
                            : "设备信息读取失败，可稍后重试"}
                </ThemeText>
                {recommendation ? (
                    <ThemeText
                        fontSize="description"
                        fontColor={
                            recommendation.level === "recommended"
                                ? "textHighlight"
                                : "textSecondary"
                        }
                        style={styles.hint}>
                        {recommendation.message}
                    </ThemeText>
                ) : null}
                <View style={styles.modelList}>
                    {MODEL_CATALOG.map(model => {
                        const fit = capability
                            ? modelFitsDevice(
                                {
                                    totalRamBytes:
                                          capability.totalRamBytes,
                                    freeStorageBytes:
                                          capability.freeStorageBytes,
                                },
                                model,
                            )
                            : null;
                        const isSelected = model.id === selectedModel.id;
                        const isRecommended =
                            recommendation?.model.id === model.id;
                        const isCurrent =
                            isModelInstalled() &&
                            getActiveModelId() === model.id;
                        return (
                            <Pressable
                                key={model.id}
                                style={({ pressed }) => [
                                    styles.modelCard,
                                    {
                                        borderColor: isSelected
                                            ? highlight
                                            : colors.placeholder,
                                        backgroundColor: isSelected
                                            ? colors.placeholder
                                            : "transparent",
                                    },
                                    pressed ? styles.pressed : null,
                                ]}
                                onPress={() => setSelectedId(model.id)}>
                                <View style={styles.modelTitleRow}>
                                    <ThemeText
                                        fontSize="content"
                                        fontWeight={
                                            isSelected ? "bold" : "regular"
                                        }>
                                        {model.name}
                                    </ThemeText>
                                    {isRecommended ? (
                                        <ThemeText
                                            fontSize="tag"
                                            fontColor="textHighlight"
                                            style={styles.modelBadge}>
                                            推荐
                                        </ThemeText>
                                    ) : null}
                                    {isCurrent ? (
                                        <ThemeText
                                            fontSize="tag"
                                            fontColor="textSecondary"
                                            style={styles.modelBadge}>
                                            已安装
                                        </ThemeText>
                                    ) : null}
                                </View>
                                <ThemeText
                                    fontSize="tag"
                                    fontColor="textSecondary"
                                    style={styles.modelDesc}>
                                    {model.description}
                                </ThemeText>
                                <ThemeText
                                    fontSize="tag"
                                    fontColor="textSecondary">
                                    {formatModelBytes(model.sizeBytes)} · 需{" "}
                                    {model.minRamGB}GB 内存
                                    {fit && !fit.ram ? " · 内存不足" : ""}
                                    {fit && !fit.storage
                                        ? " · 存储不足"
                                        : ""}
                                </ThemeText>
                            </Pressable>
                        );
                    })}
                </View>
                <ThemeText
                    fontSize="tag"
                    fontColor="textSecondary"
                    style={styles.hint}>
                    {Network.isCellular
                        ? "当前为移动网络，下载会消耗对应流量。"
                        : "建议在 Wi-Fi 下下载，下载期间请保持 App 在前台。"}
                </ThemeText>
                <Pressable
                    accessibilityRole="button"
                    style={({ pressed }) => [
                        styles.primaryButton,
                        {
                            backgroundColor: highlight,
                            opacity: canInstall ? 1 : 0.5,
                        },
                        pressed ? styles.pressed : null,
                    ]}
                    disabled={!canInstall}
                    onPress={() => beginInstall()}>
                    <ThemeText
                        fontSize="content"
                        fontWeight="semibold"
                        color={colors.onPrimary}>
                        {switching
                            ? "下载并更换模型"
                            : "下载并启用离线 AI"}
                    </ThemeText>
                </Pressable>
                {switching ? (
                    <Pressable
                        style={({ pressed }) => [
                            styles.skipButton,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={() => setView("main")}>
                        <ThemeText
                            fontSize="description"
                            fontColor="textSecondary">
                            取消更换
                        </ThemeText>
                    </Pressable>
                ) : (
                    <Pressable
                        style={({ pressed }) => [
                            styles.skipButton,
                            pressed ? styles.pressed : null,
                        ]}
                        onPress={() => setView("skipConfirm")}>
                        <ThemeText
                            fontSize="description"
                            fontColor="textSecondary">
                            暂不安装，先体验基础功能
                        </ThemeText>
                    </Pressable>
                )}
                <Pressable
                    style={({ pressed }) => [
                        styles.licenseButton,
                        pressed ? styles.pressed : null,
                    ]}
                    onPress={() => openLicense(selectedModel)}>
                    <ThemeText
                        fontSize="tag"
                        fontColor="textSecondary"
                        style={styles.license}>
                        模型许可
                    </ThemeText>
                </Pressable>
            </>
        );
    }

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            onRequestClose={handleClose}>
            <View style={styles.mask}>
                <View style={[styles.card, { backgroundColor: cardBackground }]}>
                    <ScrollView showsVerticalScrollIndicator={false}>
                        {content}
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    mask: {
        flex: 1,
        backgroundColor: SCENE_COLORS.scrim,
        justifyContent: "center",
        alignItems: "center",
    },
    card: {
        width: "86%",
        maxHeight: "86%",
        borderRadius: rpx(20),
        padding: rpx(28),
    },
    hint: {
        marginTop: rpx(12),
        lineHeight: rpx(36),
    },
    actions: {
        flexDirection: "row",
        justifyContent: "flex-end",
        marginTop: rpx(20),
    },
    actionsWrap: {
        flexDirection: "row",
        flexWrap: "wrap",
        marginTop: rpx(20),
    },
    button: {
        paddingHorizontal: rpx(24),
        paddingVertical: rpx(26),
    },
    linkButton: {
        paddingVertical: rpx(26),
        paddingRight: rpx(32),
    },
    primaryButton: {
        marginTop: rpx(24),
        borderRadius: rpx(44),
        alignItems: "center",
        paddingVertical: rpx(26),
    },
    skipButton: {
        marginTop: rpx(16),
        alignItems: "center",
        paddingVertical: rpx(30),
    },
    license: {
        marginTop: rpx(8),
        textAlign: "center",
    },
    licenseButton: {
        paddingVertical: rpx(28),
    },
    progressTrack: {
        height: rpx(8),
        borderRadius: rpx(4),
        marginTop: rpx(20),
        overflow: "hidden",
    },
    progressBar: {
        height: rpx(8),
        borderRadius: rpx(4),
    },
    spinner: {
        marginTop: rpx(24),
    },
    modelList: {
        marginTop: rpx(16),
    },
    modelCard: {
        borderWidth: 1,
        borderRadius: rpx(14),
        paddingHorizontal: rpx(20),
        paddingVertical: rpx(16),
        marginBottom: rpx(12),
    },
    modelTitleRow: {
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
    },
    modelBadge: {
        marginLeft: rpx(12),
    },
    modelDesc: {
        marginTop: rpx(4),
        marginBottom: rpx(4),
        lineHeight: rpx(32),
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
});
