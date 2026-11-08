import Icon from "@/components/base/icon";
import PluginManager from "@/core/pluginManager";
import TrackPlayer from "@/core/trackPlayer";
import useColors from "@/hooks/useColors";
import { SCENE_PRESS_OPACITY } from "@/pages/home/components/sceneHome/palette";
import rpx from "@/utils/rpx";
import Toast from "@/utils/toast";
import React, { useMemo, useState } from "react";
import {
    ActivityIndicator,
    Image,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useChatTheme } from "../chatTheme";

interface ISongCardProps {
    songs: IMusic.IMusicItem[];
}

function songSignature(song: IMusic.IMusicItem) {
    const title = (song.title ?? "").toLowerCase().replace(/\s+/g, "");
    const artist = (song.artist ?? "").toLowerCase().replace(/\s+/g, "");
    return title ? `${title}|${artist}` : "";
}

/** 歌单卡片: 展示 AI 推荐的歌曲 (已接地为真实音源条目) */
export default function SongCard(props: ISongCardProps) {
    const { songs } = props;
    const colors = useColors();
    const { variant, scene } = useChatTheme();
    const [busyId, setBusyId] = useState<string | null>(null);
    const [playingId, setPlayingId] = useState<string | null>(null);

    const uniqueSongs = useMemo(() => {
        const seen = new Set<string>();
        return songs.filter(song => {
            const signature = songSignature(song);
            if (!signature || seen.has(signature)) {
                return false;
            }
            seen.add(signature);
            return true;
        });
    }, [songs]);

    /** 旧消息/离线兜底: 当时的歌可能还是模型虚构条目, 点播时再搜真实音源 */
    async function resolvePlayable(song: IMusic.IMusicItem) {
        const plugins = PluginManager.getSearchablePlugins("music");
        const queries = [`${song.title} ${song.artist}`, song.title];
        for (const query of queries) {
            for (const plugin of plugins) {
                const res = await plugin.methods
                    .search(query, 1, "music")
                    .catch(() => null);
                const candidates = (
                    (res?.data ?? []) as unknown as IMusic.IMusicItem[]
                ).slice(0, 10);
                for (const candidate of candidates) {
                    const source = await plugin.methods
                        .getMediaSource(candidate, "standard")
                        .catch(() => null);
                    if (source?.url) {
                        return { item: candidate, list: candidates };
                    }
                }
            }
        }
        return null;
    }

    async function onPlay(song: IMusic.IMusicItem) {
        if (busyId) {
            return;
        }
        setBusyId(song.id);
        try {
            let target = song;
            let list = uniqueSongs;
            if (song.platform === "MusicAI") {
                const found = await resolvePlayable(song);
                if (!found) {
                    Toast.warn(`没找到《${song.title}》的可播放音源`);
                    return;
                }
                target = found.item;
                list = found.list;
            }
            setPlayingId(song.id);
            await TrackPlayer.playWithReplacePlayList(target, list);
        } catch {
            Toast.warn("播放失败，换首试试");
        } finally {
            setBusyId(null);
        }
    }

    const accent = variant === "mono" ? colors.textHighlight ?? colors.primary : scene.lime;
    const cardStyle =
        variant === "cupertino"
            ? {
                backgroundColor: scene.surface,
                borderRadius: rpx(28),
                padding: rpx(22),
                shadowColor: scene.text,
                shadowOpacity: 0.06,
                shadowRadius: rpx(18),
                shadowOffset: { width: 0, height: rpx(6) },
                elevation: 2,
            }
            : variant === "orbit"
                ? {
                    backgroundColor: "transparent",
                    borderWidth: 1,
                    borderColor: scene.line,
                    borderRadius: rpx(2),
                    padding: rpx(14),
                }
                : variant === "cinema"
                    ? {
                        backgroundColor: scene.raised,
                        borderWidth: 1,
                        borderColor: scene.lineStrong,
                        borderRadius: rpx(6),
                        padding: rpx(18),
                    }
                    : variant === "paper"
                        ? {
                            backgroundColor: scene.surface,
                            borderWidth: 1,
                            borderColor: scene.line,
                            borderRadius: rpx(2),
                            padding: rpx(18),
                        }
                        : {
                            backgroundColor: colors.placeholder,
                            borderRadius: rpx(16),
                            padding: rpx(20),
                        };

    const headerLabel =
        variant === "orbit"
            ? "ORBIT SELECTS"
            : variant === "cinema"
                ? "FEATURE SELECTS"
                : variant === "paper"
                    ? "推荐歌单 · AL CLERK"
                    : "推荐歌单";
    const headerFont =
        variant === "orbit" || variant === "cinema"
            ? "monospace"
            : variant === "paper"
                ? "NotoSerifSC"
                : undefined;

    const coverSize = variant === "orbit" ? rpx(64) : rpx(72);

    return (
        <View style={[styles.card, cardStyle]}>
            <View style={styles.header}>
                {variant === "paper" ? (
                    <View
                        style={[
                            styles.paperSquare,
                            { backgroundColor: accent },
                        ]}
                    />
                ) : (
                    <Icon
                        name="playlist"
                        size={rpx(30)}
                        color={accent}
                    />
                )}
                <Text
                    style={[
                        styles.headerText,
                        {
                            color:
                                variant === "orbit" || variant === "cinema"
                                    ? accent
                                    : variant === "paper"
                                        ? scene.text
                                        : colors.text,
                            fontFamily: headerFont,
                            letterSpacing:
                                variant === "orbit" || variant === "cinema"
                                    ? 1.8
                                    : 0,
                        },
                    ]}>
                    {headerLabel}
                </Text>
                {variant === "paper" ? (
                    <Text style={[styles.paperCount, { color: scene.text3 }]}>
                        {uniqueSongs.length} TRACKS
                    </Text>
                ) : null}
            </View>
            {uniqueSongs.map((song, index) => (
                <Pressable
                    key={`${song.id}-${index}`}
                    style={({ pressed }) => [
                        styles.songRow,
                        (variant === "orbit" || variant === "cinema" ||
                            variant === "paper") &&
                            index > 0 && {
                            borderTopWidth: 1,
                            borderTopColor:
                                variant === "paper"
                                    ? "rgba(25,19,9,0.12)"
                                    : scene.line,
                            borderStyle:
                                variant === "paper" ? "dashed" : "solid",
                        },
                        pressed ? styles.pressed : null,
                    ]}
                    onPress={() => onPlay(song)}>
                    {variant === "orbit" ? (
                        <Text style={[styles.indexMono, { color: scene.text3 }]}>
                            {String(index + 1).padStart(2, "0")}
                        </Text>
                    ) : null}
                    {song.artwork ? (
                        <Image
                            source={{ uri: song.artwork }}
                            style={[
                                styles.cover,
                                variant === "cupertino" && styles.coverCupertino,
                                variant === "orbit" && styles.coverOrbit,
                                variant === "cinema" && styles.coverCinema,
                                variant === "paper" && styles.coverPaper,
                                { width: coverSize, height: coverSize },
                            ]}
                        />
                    ) : (
                        <View
                            style={[
                                styles.cover,
                                styles.coverPlaceholder,
                                variant === "cupertino" && styles.coverCupertino,
                                variant === "orbit" && styles.coverOrbit,
                                variant === "cinema" && styles.coverCinema,
                                variant === "paper" && styles.coverPaper,
                                {
                                    width: coverSize,
                                    height: coverSize,
                                    backgroundColor:
                                        variant === "mono"
                                            ? colors.pageBackground ??
                                              colors.background
                                            : scene.raised2,
                                },
                            ]}>
                            <Icon
                                name="musical-note"
                                size={rpx(26)}
                                color={
                                    variant === "mono"
                                        ? colors.textSecondary
                                        : scene.text3
                                }
                            />
                        </View>
                    )}
                    <View style={styles.songInfo}>
                        <Text
                            numberOfLines={1}
                            style={[
                                styles.songTitle,
                                {
                                    color:
                                        variant === "mono"
                                            ? colors.text
                                            : scene.text,
                                    fontFamily:
                                        variant === "paper"
                                            ? "NotoSerifSC"
                                            : variant === "orbit" ||
                                                variant === "cinema"
                                                ? "monospace"
                                                : undefined,
                                },
                            ]}>
                            {song.title} - {song.artist}
                        </Text>
                        {!!song.aiComment && (
                            <Text
                                numberOfLines={1}
                                style={[
                                    styles.songComment,
                                    {
                                        color:
                                            variant === "mono"
                                                ? colors.textSecondary
                                                : scene.text3,
                                        fontFamily:
                                            variant === "paper"
                                                ? "NotoSerifSC"
                                                : variant === "orbit" ||
                                                    variant === "cinema"
                                                    ? "monospace"
                                                    : undefined,
                                    },
                                ]}>
                                {song.aiComment}
                            </Text>
                        )}
                    </View>
                    {busyId === song.id ? (
                        <ActivityIndicator size="small" color={accent} />
                    ) : (
                        <Icon
                            name={
                                playingId === song.id
                                    ? "motion-play"
                                    : "play-circle-outline"
                            }
                            size={rpx(38)}
                            color={accent}
                        />
                    )}
                </Pressable>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    card: {
        width: "100%",
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        marginBottom: rpx(12),
    },
    headerText: {
        marginLeft: rpx(10),
        fontSize: rpx(24),
        fontWeight: "700",
        includeFontPadding: false,
        flex: 1,
    },
    paperSquare: {
        width: rpx(14),
        height: rpx(14),
    },
    paperCount: {
        fontFamily: "monospace",
        fontSize: rpx(17),
        letterSpacing: 1.2,
    },
    songRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingVertical: rpx(12),
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
    indexMono: {
        fontFamily: "monospace",
        fontSize: rpx(18),
        width: rpx(34),
        includeFontPadding: false,
    },
    cover: {
        width: rpx(72),
        height: rpx(72),
        borderRadius: rpx(10),
        marginRight: rpx(16),
    },
    coverCupertino: {
        borderRadius: rpx(14),
    },
    coverOrbit: {
        borderRadius: rpx(2),
    },
    coverCinema: {
        borderRadius: 0,
    },
    coverPaper: {
        borderRadius: rpx(2),
    },
    coverPlaceholder: {
        alignItems: "center",
        justifyContent: "center",
    },
    songInfo: {
        flex: 1,
        marginRight: rpx(16),
    },
    songTitle: {
        fontSize: rpx(26),
        fontWeight: "500",
        includeFontPadding: false,
    },
    songComment: {
        fontSize: rpx(20),
        marginTop: rpx(4),
        includeFontPadding: false,
    },
});