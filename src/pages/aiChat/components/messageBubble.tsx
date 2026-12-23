import ThemeText from "@/components/base/themeText";
import useColors from "@/hooks/useColors";
import {
    SCENE_PRESS_OPACITY,
} from "@/pages/home/components/sceneHome/palette";
import rpx from "@/utils/rpx";
import React, { useMemo } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import SongCard from "./songCard";
import type { AiSource } from "../aiService";
import { useChatTheme } from "../chatTheme";

export interface IChatMessage {
    id: string;
    role: "user" | "assistant";
    text: string;
    songs?: IMusic.IMusicItem[];
    /** AI 回复来源 (调试可见) */
    source?: AiSource;
    /** 生成中 (显示加载状态) */
    pending?: boolean;
    /** 当前阶段文案: 模型加载进度 / 思考中 */
    status?: string;
    /** 生成失败, 可重试 */
    error?: boolean;
    retryInput?: string;
}

const SOURCE_LABELS: Record<AiSource, string> = {
    cloud: "云端 AI",
    local: "本地 AI",
    http: "电脑 AI",
    mock: "离线兜底",
    tool: "本机指令",
};

function songSignature(song: IMusic.IMusicItem) {
    const title = (song.title ?? "").toLowerCase().replace(/\s+/g, "");
    const artist = (song.artist ?? "").toLowerCase().replace(/\s+/g, "");
    return title ? `${title}|${artist}` : "";
}

/** 聊天气泡: 用户靠右(主色), AI 靠左(卡片色), AI 消息下方可挂歌单卡片 */
export default function MessageBubble(props: {
    message: IChatMessage;
    onRetry?: (input: string) => void;
}) {
    const { message, onRetry } = props;
    const colors = useColors();
    const { variant, scene } = useChatTheme();
    const isUser = message.role === "user";
    const showLoading = !isUser && message.pending && !message.text;

    const songs = useMemo(() => {
        const seen = new Set<string>();
        return (message.songs ?? []).filter(song => {
            const signature = songSignature(song);
            if (!signature || seen.has(signature)) {
                return false;
            }
            seen.add(signature);
            return true;
        });
    }, [message.songs]);

    const bubbleStyle = useMemo(() => {
        if (variant === "cupertino") {
            return isUser
                ? {
                    backgroundColor: scene.lime,
                    borderBottomRightRadius: rpx(6),
                }
                : {
                    backgroundColor: scene.surface,
                    borderWidth: 1,
                    borderColor: scene.line,
                    borderBottomLeftRadius: rpx(6),
                };
        }
        if (variant === "orbit") {
            return isUser
                ? {
                    backgroundColor: scene.limeSubtle,
                    borderWidth: 1,
                    borderColor: scene.limeLine,
                    borderBottomRightRadius: 0,
                }
                : {
                    backgroundColor: "transparent",
                    borderWidth: 1,
                    borderColor: scene.line,
                    borderBottomLeftRadius: 0,
                };
        }
        if (variant === "cinema") {
            return isUser
                ? {
                    backgroundColor: scene.limeSubtle,
                    borderWidth: 1,
                    borderColor: scene.limeLine,
                    borderBottomRightRadius: rpx(2),
                }
                : {
                    backgroundColor: scene.raised,
                    borderWidth: 1,
                    borderColor: scene.line,
                    borderBottomLeftRadius: rpx(2),
                };
        }
        if (variant === "paper") {
            return isUser
                ? {
                    backgroundColor: scene.lime,
                    borderBottomRightRadius: 0,
                }
                : {
                    backgroundColor: scene.surface,
                    borderWidth: 1,
                    borderColor: scene.line,
                    borderLeftWidth: rpx(5),
                    borderLeftColor: scene.lime,
                    borderBottomLeftRadius: 0,
                };
        }
        if (variant === "disc") {
            return isUser
                ? {
                    backgroundColor: "#3D474E",
                    borderBottomRightRadius: rpx(8),
                }
                : {
                    backgroundColor: "rgba(255,255,255,0.58)",
                    borderWidth: 1,
                    borderColor: "rgba(255,255,255,0.7)",
                    borderBottomLeftRadius: rpx(8),
                };
        }
        if (variant === "pod") {
            return isUser
                ? {
                    backgroundColor: "#2E6BE6",
                    borderBottomRightRadius: rpx(10),
                }
                : {
                    backgroundColor: "#FFFFFF",
                    borderWidth: 1,
                    borderColor: "rgba(86,78,64,0.09)",
                    borderBottomLeftRadius: rpx(10),
                };
        }
        return isUser
            ? {
                backgroundColor: colors.primary,
                borderBottomRightRadius: rpx(8),
            }
            : {
                backgroundColor: colors.placeholder,
                borderBottomLeftRadius: rpx(8),
            };
    }, [colors, isUser, scene, variant]);

    const bubblePadding = useMemo(() => {
        switch (variant) {
        case "cupertino":
            return { paddingHorizontal: rpx(24), paddingVertical: rpx(18) };
        case "orbit":
            return { paddingHorizontal: rpx(20), paddingVertical: rpx(14) };
        case "cinema":
            return { paddingHorizontal: rpx(22), paddingVertical: rpx(16) };
        case "paper":
            return { paddingHorizontal: rpx(20), paddingVertical: rpx(14) };
        case "disc":
        case "pod":
            return { paddingHorizontal: rpx(24), paddingVertical: rpx(18) };
        default:
            return { paddingHorizontal: rpx(24), paddingVertical: rpx(16) };
        }
    }, [variant]);

    const userTextColor =
        variant === "cupertino" || variant === "paper"
            ? scene.limeInk
            : variant === "disc"
                ? "#DFE7EA"
                : variant === "pod"
                    ? "#FFFFFF"
                    : variant === "mono"
                        ? colors.onPrimary
                        : scene.text;
    const aiTextColor = variant === "mono" ? colors.text : scene.text;
    const textFont =
        variant === "paper" && !isUser ? "NotoSerifSC" : undefined;

    const sourceTag = (
        <Text
            style={[
                styles.sourceTag,
                variant === "orbit" || variant === "cinema"
                    ? styles.sourceTagMono
                    : null,
                {
                    color:
                        variant === "orbit"
                            ? scene.lime
                            : variant === "cinema"
                                ? scene.lime
                                : variant === "disc"
                                    ? "#B8430A"
                                    : variant === "pod"
                                        ? "#245BD0"
                                        : variant === "paper"
                                            ? scene.text3
                                            : colors.textSecondary,
                },
            ]}>
            {variant === "orbit"
                ? `SIGNAL IN · ${SOURCE_LABELS[message.source!]}`
                : variant === "cinema"
                    ? `CONCIERGE · ${SOURCE_LABELS[message.source!]}`
                    : variant === "paper"
                        ? `回信 · ${SOURCE_LABELS[message.source!]}`
                        : SOURCE_LABELS[message.source!]}
        </Text>
    );

    return (
        <View
            style={[
                styles.row,
                isUser ? styles.rowRight : styles.rowLeft,
                variant === "orbit" || variant === "cinema"
                    ? styles.rowTight
                    : null,
            ]}>
            <View style={[styles.bubble, bubblePadding, bubbleStyle]}>
                {!isUser && message.source ? sourceTag : null}
                {showLoading ? (
                    <View style={styles.statusRow}>
                        <ActivityIndicator
                            size="small"
                            color={
                                variant === "mono"
                                    ? colors.textHighlight ?? colors.primary
                                    : scene.lime
                            }
                        />
                        <ThemeText
                            fontSize="content"
                            fontColor="textSecondary"
                            style={[
                                styles.statusText,
                                variant === "paper"
                                    ? { fontFamily: "NotoSerifSC" }
                                    : null,
                                variant === "orbit" || variant === "cinema"
                                    ? styles.statusTextMono
                                    : null,
                            ]}>
                            {message.status ?? "思考中…"}
                        </ThemeText>
                    </View>
                ) : (
                    <>
                        <Text
                            style={[
                                styles.messageText,
                                {
                                    color: isUser ? userTextColor : aiTextColor,
                                },
                                textFont ? { fontFamily: textFont } : null,
                                variant === "orbit" || variant === "cinema"
                                    ? styles.messageTextMono
                                    : null,
                            ]}>
                            {message.text}
                        </Text>
                        {!isUser && message.pending && message.text ? (
                            <View style={[styles.statusRow, styles.statusInline]}>
                                <ActivityIndicator
                                    size="small"
                                    color={
                                        variant === "mono"
                                            ? colors.textHighlight ?? colors.primary
                                            : scene.lime
                                    }
                                />
                                <ThemeText
                                    fontSize="tag"
                                    fontColor="textSecondary"
                                    style={[
                                        styles.statusText,
                                        variant === "orbit" || variant === "cinema"
                                            ? styles.statusTextMono
                                            : null,
                                    ]}>
                                    {message.status ?? "正在生成歌曲…"}
                                </ThemeText>
                            </View>
                        ) : null}
                        {message.error && message.retryInput ? (
                            <Pressable
                                style={({ pressed }) => [
                                    styles.retry,
                                    {
                                        borderColor:
                                            variant === "mono"
                                                ? colors.textHighlight ?? colors.primary
                                                : scene.lime,
                                    },
                                    variant === "orbit" || variant === "cinema"
                                        ? styles.retrySquare
                                        : null,
                                    pressed ? styles.pressed : null,
                                ]}
                                onPress={() => onRetry?.(message.retryInput!)}>
                                <ThemeText
                                    fontSize="description"
                                    fontColor={
                                        variant === "mono"
                                            ? "textHighlight"
                                            : undefined
                                    }
                                    color={
                                        variant === "mono" ? undefined : scene.lime
                                    }>
                                    重试
                                </ThemeText>
                            </Pressable>
                        ) : null}
                    </>
                )}
            </View>
            {!isUser && songs.length ? (
                <View style={styles.cardWrapper}>
                    <SongCard songs={songs} />
                </View>
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    row: {
        marginBottom: rpx(24),
        alignItems: "flex-start",
    },
    rowTight: {
        marginBottom: rpx(14),
    },
    rowLeft: {
        alignItems: "flex-start",
    },
    rowRight: {
        alignItems: "flex-end",
    },
    bubble: {
        maxWidth: "80%",
        borderRadius: rpx(24),
    },
    sourceTag: {
        fontSize: rpx(18),
        fontWeight: "600",
        letterSpacing: 0.6,
        marginBottom: rpx(6),
        includeFontPadding: false,
    },
    sourceTagMono: {
        fontFamily: "monospace",
        letterSpacing: 1.6,
    },
    messageText: {
        fontSize: rpx(29),
        lineHeight: rpx(46),
        includeFontPadding: false,
    },
    messageTextMono: {
        fontFamily: "monospace",
        fontSize: rpx(27),
        lineHeight: rpx(44),
    },
    statusRow: {
        flexDirection: "row",
        alignItems: "center",
    },
    statusText: {
        marginLeft: rpx(12),
    },
    statusTextMono: {
        fontFamily: "monospace",
        letterSpacing: 0.8,
    },
    statusInline: {
        marginTop: rpx(10),
    },
    retry: {
        marginTop: rpx(14),
        alignSelf: "flex-start",
        borderWidth: 1,
        borderRadius: rpx(44),
        paddingHorizontal: rpx(20),
        paddingVertical: rpx(30),
    },
    retrySquare: {
        borderRadius: rpx(2),
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
    cardWrapper: {
        width: "100%",
        marginTop: rpx(12),
    },
});