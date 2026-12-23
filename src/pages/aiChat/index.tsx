import StatusBar from "@/components/base/statusBar";
import ThemeText from "@/components/base/themeText";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import globalStyle from "@/constants/globalStyle";
import useColors from "@/hooks/useColors";
import { SCENE_COLORS, SCENE_PRESS_OPACITY } from "@/pages/home/components/sceneHome/palette";
import getOrCreateMMKV from "@/utils/getOrCreateMMKV";
import { safeParse, safeStringify } from "@/utils/jsonUtil";
import rpx from "@/utils/rpx";
import Toast from "@/utils/toast";
import React, { useEffect, useRef, useState } from "react";
import {
    FlatList,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import InputBar from "./components/inputBar";
import MessageBubble, { IChatMessage } from "./components/messageBubble";
import ChatHeader from "./components/chatHeader";
import { MiniPlayer as PodMiniPlayer } from "@/pages/themes/pod/components";
import { useChatTheme } from "./chatTheme";
import { aiReply, IChatTurn, testCloudConnection } from "./aiService";
import { detectToolCalls } from "./toolRouter";
import {
    formatStatusLabel,
    modelStatusAtom,
    openModelSetup,
} from "@/core/model/modelManager";
import {
    CLOUD_PRESETS,
    getCloudConfig,
    saveCloudConfig,
} from "./cloudConfig";
import { useAtomValue } from "jotai";

let tempId = 0;
/** 跨页面实例的生成锁: 离开聊天页后旧任务仍在跑时, 不让新实例并发启动模型 */
let chatBusy = false;

const CHAT_STORE = getOrCreateMMKV("ai.Chat");
const MESSAGES_KEY = "messages";
const MAX_PERSISTED = 40;
const MAX_HISTORY_CONTENT = 240;
/** 本地生成上限: native 卡死时释放 busy, 让用户能重试 */
const GENERATE_TIMEOUT = 120_000;

const WELCOME: IChatMessage = {
    id: "welcome",
    role: "assistant",
    text: "你好，我是你的 AI 点歌助手～ 告诉我你的心情或想听的歌，我来为你推荐。",
};

const QUICK_PROMPTS = [
    "深夜开车听什么",
    "适合专注学习的纯音乐",
    "雨天一个人听",
    "健身燃脂歌单",
    "最近流行的华语说唱",
];

function nextId(prefix: string) {
    tempId += 1;
    return `${prefix}-${Date.now()}-${tempId}`;
}

function loadMessages(): IChatMessage[] {
    const parsed = safeParse<IChatMessage[]>(
        CHAT_STORE.getString(MESSAGES_KEY),
    );
    if (Array.isArray(parsed)) {
        const valid = parsed.filter(
            it =>
                it &&
                (it.role === "user" || it.role === "assistant") &&
                (it.text || it.songs?.length),
        );
        if (valid.length) {
            // 重新编号, 防止跨重启 id 冲突导致消息被覆盖
            const stamp = Date.now();
            return valid.map((it, index) => ({
                ...it,
                id: it.id === "welcome" ? "welcome" : `h-${stamp}-${index}`,
                pending: false,
                status: undefined,
            }));
        }
    }
    return [WELCOME];
}

function buildHistory(messages: IChatMessage[]): IChatTurn[] {
    return messages
        .filter(m => m.id !== "welcome" && !m.pending && !m.error && !!m.text)
        .slice(-6)
        .map(m => {
            let content = m.text.slice(0, MAX_HISTORY_CONTENT);
            if (m.role === "assistant" && m.songs?.length) {
                const songText = m.songs
                    .slice(0, 3)
                    .map(s => `《${s.title}》-${s.artist}`)
                    .join("，");
                content = `${content}\n推荐过：${songText}`.slice(
                    0,
                    MAX_HISTORY_CONTENT,
                );
            }
            return { role: m.role, content };
        });
}

/** AIChat 页面: 自然语言点歌 (本地模型流式 + 多轮上下文) */
export default function AiChat() {
    const colors = useColors();
    const navigation = useNavigation<any>();
    const { variant, scene } = useChatTheme();
    const modelStatus = useAtomValue(modelStatusAtom);
    const modelReady = modelStatus.setup === "installed";
    const [messages, setMessages] = useState<IChatMessage[]>(loadMessages);
    const [loading, setLoading] = useState(false);
    const [cloudOpen, setCloudOpen] = useState(false);
    const [cloudDraft, setCloudDraft] = useState(getCloudConfig);
    const [cloudEnabled, setCloudEnabled] = useState(
        () => getCloudConfig().enabled,
    );
    const runningRef = useRef(false);
    const mountedRef = useRef(true);
    const abortRef = useRef<AbortController | null>(null);
    const listRef = useRef<FlatList<IChatMessage>>(null);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
            // 页面离开时停掉本地生成, 释放模型队列
            abortRef.current?.abort();
            abortRef.current = null;
        };
    }, []);

    useEffect(() => {
        if (loading) {
            return;
        }
        CHAT_STORE.set(
            MESSAGES_KEY,
            safeStringify(messages.slice(-MAX_PERSISTED)),
        );
    }, [messages, loading]);

    function clearChat() {
        if (loading) {
            return;
        }
        setMessages([WELCOME]);
        CHAT_STORE.delete(MESSAGES_KEY);
        Toast.success("已清空对话");
    }

    function openCloudSettings() {
        setCloudDraft(getCloudConfig());
        setCloudOpen(true);
    }

    function saveCloudSettings() {
        saveCloudConfig(cloudDraft);
        setCloudEnabled(cloudDraft.enabled);
        setCloudOpen(false);
        Toast.success(cloudDraft.enabled ? "云端增强已开启" : "已保存");
    }

    async function testCloud() {
        if (!cloudDraft.apiKey.trim() || !cloudDraft.baseUrl.trim()) {
            Toast.warn("请先填写 API Key 和接口地址");
            return;
        }
        try {
            await testCloudConnection(cloudDraft);
            Toast.success("云端连接成功");
        } catch (e: any) {
            Toast.warn(`连接失败：${e?.message ?? "未知错误"}`);
        }
    }

    async function runReply(text: string, appendUser: boolean) {
        if (runningRef.current || chatBusy) {
            return;
        }
        if (!modelReady) {
            const command = detectToolCalls(text);
            const needsModel =
                !command ||
                command.some(
                    call => call.tool === "play" || call.tool === "search",
                );
            if (needsModel) {
                Toast.warn("需先安装离线模型");
                openModelSetup();
                return;
            }
        }
        runningRef.current = true;
        chatBusy = true;
        const controller = new AbortController();
        abortRef.current = controller;
        const generateTimer = setTimeout(
            () => controller.abort(),
            GENERATE_TIMEOUT,
        );
        const history = buildHistory(messages);
        const assistantId = nextId("a");
        const newMessages: IChatMessage[] = [];
        if (appendUser) {
            newMessages.push({ id: nextId("u"), role: "user", text });
        }
        newMessages.push({
            id: assistantId,
            role: "assistant",
            text: "",
            pending: true,
            status: "准备本地模型…",
        });
        setMessages(prev => [...prev, ...newMessages]);
        setLoading(true);

        const patch = (updater: (m: IChatMessage) => IChatMessage) => {
            if (!mountedRef.current) {
                return;
            }
            setMessages(prev =>
                prev.map(m => (m.id === assistantId ? updater(m) : m)),
            );
        };

        try {
            const { reply, source } = await aiReply(text, {
                history,
                signal: controller.signal,
                onStatus: status => patch(m => ({ ...m, status })),
                onToken: token =>
                    patch(m => ({
                        ...m,
                        text: m.text + token,
                        pending: false,
                        status: undefined,
                    })),
            });
            if (controller.signal.aborted) {
                if (mountedRef.current) {
                    patch(m => ({
                        ...m,
                        pending: false,
                        status: undefined,
                        error: true,
                        retryInput: text,
                        text: "本地模型生成超时，请重试",
                    }));
                }
                return;
            }
            const finalText = reply.text?.trim() ?? "";
            if (!finalText) {
                patch(m => ({
                    ...m,
                    pending: false,
                    status: undefined,
                    error: true,
                    retryInput: text,
                    text: "这次没听清，点「重试」再来一次～",
                }));
            } else {
                patch(m => ({
                    ...m,
                    text: finalText,
                    songs: reply.songs,
                    source,
                    pending: false,
                    status: undefined,
                }));
            }
        } catch (e: any) {
            if (!mountedRef.current) {
                return;
            }
            patch(m => ({
                ...m,
                pending: false,
                status: undefined,
                error: true,
                retryInput: text,
                text: controller.signal.aborted
                    ? "本地模型生成超时，请重试"
                    : `出了点问题：${e?.message ?? "未知错误"}`,
            }));
        } finally {
            clearTimeout(generateTimer);
            if (abortRef.current === controller) {
                abortRef.current = null;
            }
            runningRef.current = false;
            chatBusy = false;
            if (mountedRef.current) {
                setLoading(false);
            }
        }
    }

    function onSend(text: string) {
        runReply(text, true).catch(() => {});
    }

    function onRetry(input: string) {
        if (runningRef.current || chatBusy) {
            Toast.warn("正在生成中，请稍候");
            return;
        }
        setMessages(prev =>
            prev.filter(m => !(m.error && m.retryInput === input)),
        );
        runReply(input, false).catch(() => {});
    }

    const showQuickPrompts = messages.length <= 1 && !loading;

    return (
        <VerticalSafeAreaView
            style={[
                globalStyle.fwflex1,
                variant === "mono" ? null : { backgroundColor: scene.bg },
            ]}>
            <StatusBar />
            <ChatHeader
                onBack={() => navigation.goBack()}
                onSettings={openCloudSettings}
                onClear={messages.length > 1 ? clearChat : undefined}
                canClear={messages.length > 1}
                cloudEnabled={cloudEnabled}
            />
            <KeyboardAvoidingView
                style={globalStyle.flex1}
                behavior={Platform.OS === "ios" ? "padding" : undefined}>
                {modelReady ? (
                    <>
                        <FlatList
                            ref={listRef}
                            style={globalStyle.flex1}
                            contentContainerStyle={{
                                paddingHorizontal:
                                    variant === "paper"
                                        ? rpx(30)
                                        : rpx(24),
                                paddingTop: rpx(24),
                                paddingBottom: rpx(24),
                            }}
                            data={messages}
                            keyExtractor={it => it.id}
                            renderItem={({ item }) => (
                                <MessageBubble
                                    message={item}
                                    onRetry={onRetry}
                                />
                            )}
                            onContentSizeChange={() =>
                                listRef.current?.scrollToEnd({
                                    animated: true,
                                })
                            }
                        />
                        {showQuickPrompts ? (
                            <View
                                style={[
                                    styles.chips,
                                    variant === "paper" && styles.chipsPaper,
                                ]}>
                                {QUICK_PROMPTS.map(prompt => (
                                    <Pressable
                                        key={prompt}
                                        style={({ pressed }) => [
                                            styles.chip,
                                            variant === "cupertino" &&
                                                styles.chipCupertino,
                                            variant === "orbit" &&
                                                styles.chipOrbit,
                                            variant === "cinema" &&
                                                styles.chipCinema,
                                            variant === "paper" &&
                                                styles.chipPaper,
                                            {
                                                backgroundColor:
                                                    variant === "mono"
                                                        ? colors.placeholder
                                                        : variant ===
                                                            "cupertino"
                                                            ? scene.surface
                                                            : variant ===
                                                                "orbit"
                                                                ? "transparent"
                                                                : scene.raised,
                                                borderColor:
                                                    variant === "mono"
                                                        ? "transparent"
                                                        : variant === "orbit"
                                                            ? scene.line
                                                            : variant ===
                                                                "cinema"
                                                                ? scene.lineStrong
                                                                : scene.line,
                                            },
                                            pressed
                                                ? styles.pressed
                                                : null,
                                        ]}
                                        onPress={() => onSend(prompt)}>
                                        <Text
                                            style={[
                                                styles.chipText,
                                                {
                                                    color:
                                                        variant === "mono"
                                                            ? colors.textSecondary
                                                            : variant ===
                                                                "paper"
                                                                ? scene.text
                                                                : scene.text2,
                                                    fontFamily:
                                                        variant === "orbit" ||
                                                        variant === "cinema"
                                                            ? "monospace"
                                                            : variant ===
                                                                "paper"
                                                                ? "NotoSerifSC"
                                                                : undefined,
                                                },
                                            ]}>
                                            {prompt}
                                        </Text>
                                    </Pressable>
                                ))}
                            </View>
                        ) : null}
                        <InputBar onSend={onSend} disabled={loading} />
                        {variant === "pod" ? (
                            <View style={styles.podMiniWrap}>
                                <PodMiniPlayer />
                            </View>
                        ) : null}
                    </>
                ) : (
                    <View style={globalStyle.fullCenter}>
                        <ThemeText
                            fontSize="subTitle"
                            color={variant === "mono" ? undefined : scene.text}
                            fontColor={
                                variant === "mono" ? "textSecondary" : undefined
                            }
                            style={[
                                styles.gateText,
                                variant === "paper" ||
                                variant === "cinema"
                                    ? { fontFamily: "NotoSerifSC" }
                                    : null,
                            ]}>
                            {modelStatus.setup === "downloading" ||
                            modelStatus.setup === "verifying"
                                ? "正在准备离线模型…"
                                : modelStatus.setup === "failed"
                                    ? "模型安装失败"
                                    : "需先安装离线模型"}
                        </ThemeText>
                        <ThemeText
                            fontSize="description"
                            color={variant === "mono" ? undefined : scene.text2}
                            fontColor={
                                variant === "mono" ? "textSecondary" : undefined
                            }
                            style={[
                                styles.gateHint,
                                variant === "paper"
                                    ? { fontFamily: "NotoSerifSC" }
                                    : null,
                            ]}>
                            AI
                            聊天依赖本机模型；普通播放、搜索和插件导入不受影响。
                        </ThemeText>
                        <Pressable
                            style={({ pressed }) => [
                                styles.gateButton,
                                {
                                    backgroundColor:
                                        variant === "mono"
                                            ? colors.primary
                                            : scene.lime,
                                },
                                variant === "orbit" && {
                                    borderRadius: rpx(2),
                                },
                                variant === "cinema" && {
                                    borderRadius: rpx(6),
                                },
                                variant === "paper" && {
                                    borderRadius: rpx(2),
                                },
                                pressed ? styles.pressed : null,
                            ]}
                            onPress={openModelSetup}>
                            <ThemeText
                                fontSize="content"
                                fontWeight="semibold"
                                color={
                                    variant === "mono"
                                        ? colors.onPrimary
                                        : scene.limeInk
                                }>
                                去安装
                            </ThemeText>
                        </Pressable>
                    </View>
                )}
            </KeyboardAvoidingView>
            <Modal
                visible={cloudOpen}
                transparent
                animationType="fade"
                onRequestClose={() => setCloudOpen(false)}>
                <View style={styles.modalMask}>
                    <View
                        style={[
                            styles.modalCard,
                            {
                                backgroundColor:
                                    variant === "mono"
                                        ? colors.pageBackground ??
                                          colors.background
                                        : scene.surface,
                                borderWidth: variant === "mono" ? 0 : 1,
                                borderColor:
                                    variant === "cinema"
                                        ? scene.lineStrong
                                        : scene.line,
                                borderRadius:
                                    variant === "cupertino"
                                        ? rpx(20)
                                        : variant === "cinema"
                                            ? rpx(8)
                                            : rpx(2),
                            },
                        ]}>
                        {variant !== "mono" ? (
                            <Text
                                style={[
                                    styles.modalKicker,
                                    {
                                        color: scene.lime,
                                        fontFamily:
                                            variant === "paper"
                                                ? "NotoSerifSC"
                                                : "monospace",
                                    },
                                ]}>
                                {variant === "paper"
                                    ? "AI COUNTER · SETTINGS"
                                    : variant === "orbit"
                                        ? "ORBIT AI · CONFIG"
                                        : variant === "cinema"
                                            ? "CONCIERGE · SETTINGS"
                                            : "AI · SETTINGS"}
                            </Text>
                        ) : null}
                        <ScrollView
                            keyboardShouldPersistTaps="handled"
                            showsVerticalScrollIndicator={false}>
                            <Pressable
                                style={({ pressed }) => [
                                    styles.modelRow,
                                    pressed ? styles.pressed : null,
                                ]}
                                onPress={() => {
                                    setCloudOpen(false);
                                    // 等待当前 Modal 关闭后再打开, 避免 iOS 连续 present
                                    setTimeout(openModelSetup, 300);
                                }}>
                                <View>
                                    <ThemeText fontSize="content">
                                        本地模型
                                    </ThemeText>
                                    <ThemeText
                                        fontSize="tag"
                                        fontColor="textSecondary"
                                        style={styles.modelHint}>
                                        {formatStatusLabel(modelStatus)}
                                    </ThemeText>
                                </View>
                                <ThemeText
                                    fontSize="content"
                                    fontColor="textHighlight">
                                    管理
                                </ThemeText>
                            </Pressable>
                            <ThemeText fontSize="subTitle" fontWeight="bold">
                            云端 AI（可选）
                            </ThemeText>
                            <ThemeText
                                fontSize="description"
                                fontColor="textSecondary"
                                style={styles.modalHint}>
                            支持 OpenAI 兼容接口：智谱免费 / DeepSeek / 自定义（硅基流动、OpenRouter、Ollama 等）。开启后优先云端，失败自动回落本地。
                            </ThemeText>
                            <View style={styles.providerRow}>
                                {([
                                    ["zhipu", CLOUD_PRESETS.zhipu.label],
                                    ["deepseek", CLOUD_PRESETS.deepseek.label],
                                    ["custom", "自定义"],
                                ] as Array<[string, string]>).map(
                                    ([value, label]) => {
                                        const active =
                                        cloudDraft.provider === value;
                                        return (
                                            <Pressable
                                                key={value}
                                                style={({ pressed }) => [
                                                    styles.providerChip,
                                                    {
                                                        borderColor: active
                                                            ? colors.textHighlight ??
                                                          colors.primary
                                                            : colors.placeholder,
                                                        backgroundColor: active
                                                            ? colors.placeholder
                                                            : "transparent",
                                                    },
                                                    pressed
                                                        ? styles.pressed
                                                        : null,
                                                ]}
                                                onPress={() => {
                                                    if (value === "custom") {
                                                        setCloudDraft(draft => ({
                                                            ...draft,
                                                            provider: "custom",
                                                        }));
                                                        return;
                                                    }
                                                    const preset =
                                                    CLOUD_PRESETS[
                                                        value as
                                                            | "zhipu"
                                                            | "deepseek"
                                                    ];
                                                    setCloudDraft(draft => ({
                                                        ...draft,
                                                        provider: value as
                                                        | "zhipu"
                                                        | "deepseek",
                                                        baseUrl: preset.baseUrl,
                                                        model: preset.model,
                                                    }));
                                                }}>
                                                <ThemeText
                                                    fontSize="description"
                                                    fontColor={
                                                        active
                                                            ? "textHighlight"
                                                            : "textSecondary"
                                                    }>
                                                    {label}
                                                </ThemeText>
                                            </Pressable>
                                        );
                                    },
                                )}
                            </View>
                            <ThemeText
                                fontSize="tag"
                                fontColor="textSecondary"
                                style={styles.fieldLabel}>
                            模型
                            </ThemeText>
                            <TextInput
                                value={cloudDraft.model}
                                onChangeText={value =>
                                    setCloudDraft(draft => ({
                                        ...draft,
                                        model: value,
                                    }))
                                }
                                placeholder="glm-4.5-flash / deepseek-chat"
                                placeholderTextColor={colors.textSecondary}
                                autoCapitalize="none"
                                autoCorrect={false}
                                style={[
                                    styles.keyInput,
                                    styles.fieldInput,
                                    {
                                        color: colors.text,
                                        backgroundColor: colors.placeholder,
                                    },
                                ]}
                            />
                            {cloudDraft.provider === "custom" ? (
                                <>
                                    <ThemeText
                                        fontSize="tag"
                                        fontColor="textSecondary"
                                        style={styles.fieldLabel}>
                                    接口地址（Base URL）
                                    </ThemeText>
                                    <TextInput
                                        value={cloudDraft.baseUrl}
                                        onChangeText={value =>
                                            setCloudDraft(draft => ({
                                                ...draft,
                                                baseUrl: value,
                                            }))
                                        }
                                        placeholder="https://api.deepseek.com/v1"
                                        placeholderTextColor={colors.textSecondary}
                                        autoCapitalize="none"
                                        autoCorrect={false}
                                        style={[
                                            styles.keyInput,
                                            styles.fieldInput,
                                            {
                                                color: colors.text,
                                                backgroundColor:
                                                colors.placeholder,
                                            },
                                        ]}
                                    />
                                </>
                            ) : null}
                            <View style={styles.switchRow}>
                                <ThemeText fontSize="content">
                                启用云端增强
                                </ThemeText>
                                <Switch
                                    value={cloudDraft.enabled}
                                    onValueChange={value =>
                                        setCloudDraft(draft => ({
                                            ...draft,
                                            enabled: value,
                                        }))
                                    }
                                />
                            </View>
                            <TextInput
                                value={cloudDraft.apiKey}
                                onChangeText={value =>
                                    setCloudDraft(draft => ({
                                        ...draft,
                                        apiKey: value,
                                    }))
                                }
                                placeholder="粘贴智谱 API Key（open.bigmodel.cn）"
                                placeholderTextColor={colors.textSecondary}
                                secureTextEntry
                                autoCapitalize="none"
                                autoCorrect={false}
                                style={[
                                    styles.keyInput,
                                    {
                                        color: colors.text,
                                        backgroundColor: colors.placeholder,
                                    },
                                ]}
                            />
                            <View style={styles.modalActions}>
                                <Pressable
                                    style={({ pressed }) => [
                                        styles.modalButton,
                                        styles.testButton,
                                        pressed ? styles.pressed : null,
                                    ]}
                                    onPress={testCloud}>
                                    <ThemeText
                                        fontSize="content"
                                        fontColor="textSecondary">
                                    测试连接
                                    </ThemeText>
                                </Pressable>
                                <Pressable
                                    style={({ pressed }) => [
                                        styles.modalButton,
                                        pressed ? styles.pressed : null,
                                    ]}
                                    onPress={() => setCloudOpen(false)}>
                                    <ThemeText
                                        fontSize="content"
                                        fontColor="textSecondary">
                                    取消
                                    </ThemeText>
                                </Pressable>
                                <Pressable
                                    style={({ pressed }) => [
                                        styles.modalButton,
                                        pressed ? styles.pressed : null,
                                    ]}
                                    onPress={saveCloudSettings}>
                                    <ThemeText
                                        fontSize="content"
                                        fontColor="textHighlight">
                                    保存
                                    </ThemeText>
                                </Pressable>
                            </View>
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </VerticalSafeAreaView>
    );
}

const styles = StyleSheet.create({
    podMiniWrap: {
        paddingHorizontal: 16,
        paddingTop: 6,
        paddingBottom: 8,
    },
    chips: {
        flexDirection: "row",
        flexWrap: "wrap",
        paddingHorizontal: rpx(24),
        paddingBottom: rpx(4),
    },
    chipsPaper: {
        paddingHorizontal: rpx(30),
    },
    chip: {
        borderRadius: rpx(44),
        paddingHorizontal: rpx(20),
        paddingVertical: rpx(30),
        marginRight: rpx(12),
        marginBottom: rpx(12),
    },
    chipCupertino: {
        borderWidth: 1,
        paddingVertical: rpx(24),
    },
    chipOrbit: {
        borderWidth: 1,
        borderRadius: rpx(2),
        paddingVertical: rpx(20),
    },
    chipCinema: {
        borderWidth: 1,
        borderRadius: rpx(6),
        paddingVertical: rpx(22),
    },
    chipPaper: {
        borderWidth: 1,
        borderStyle: "dashed",
        borderRadius: rpx(2),
        paddingVertical: rpx(22),
    },
    chipText: {
        fontSize: rpx(22),
        includeFontPadding: false,
    },
    modalMask: {
        flex: 1,
        backgroundColor: SCENE_COLORS.scrim,
        justifyContent: "center",
        alignItems: "center",
    },
    modalCard: {
        width: "86%",
        maxHeight: "82%",
        borderRadius: rpx(20),
        padding: rpx(28),
    },
    modalKicker: {
        fontSize: rpx(18),
        fontWeight: "700",
        letterSpacing: 1.6,
        marginBottom: rpx(12),
        includeFontPadding: false,
    },
    modalHint: {
        marginTop: rpx(10),
        lineHeight: rpx(36),
    },
    switchRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginTop: rpx(24),
    },
    keyInput: {
        marginTop: rpx(16),
        borderRadius: rpx(12),
        paddingHorizontal: rpx(16),
        height: rpx(80),
    },
    modalActions: {
        flexDirection: "row",
        justifyContent: "flex-end",
        marginTop: rpx(24),
    },
    modalButton: {
        paddingHorizontal: rpx(24),
        paddingVertical: rpx(26),
    },
    testButton: {
        marginRight: "auto",
    },
    providerRow: {
        flexDirection: "row",
        marginTop: rpx(20),
    },
    providerChip: {
        borderRadius: rpx(44),
        borderWidth: 1,
        paddingHorizontal: rpx(16),
        paddingVertical: rpx(30),
        marginRight: rpx(12),
    },
    fieldLabel: {
        marginTop: rpx(16),
    },
    fieldInput: {
        height: rpx(72),
        marginTop: rpx(8),
    },
    modelRow: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: rpx(12),
        marginBottom: rpx(16),
    },
    modelHint: {
        marginTop: rpx(4),
    },
    gateText: {
        textAlign: "center",
        paddingHorizontal: rpx(48),
    },
    gateHint: {
        textAlign: "center",
        marginTop: rpx(12),
        paddingHorizontal: rpx(48),
        lineHeight: rpx(36),
    },
    gateButton: {
        marginTop: rpx(28),
        paddingHorizontal: rpx(40),
        paddingVertical: rpx(26),
        borderRadius: rpx(44),
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
});
