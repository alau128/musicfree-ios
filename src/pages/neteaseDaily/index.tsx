import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    ScrollView,
    StyleSheet,
    View,
} from "react-native";
import { useAtomValue } from "jotai";
import { useNavigation } from "@react-navigation/native";
import FastImage from "@/components/base/fastImage";
import Icon from "@/components/base/icon";
import StatusBar from "@/components/base/statusBar";
import ThemeText from "@/components/base/themeText";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import MusicBar from "@/components/musicBar";
import globalStyle from "@/constants/globalStyle";
import { ImgAsset } from "@/constants/assetsConst";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import { neteaseAccountAtom } from "@/core/netease/session";
import {
    loadNeteaseDaily,
    neteaseDailyAtom,
    saveNeteaseDailyAsSheet,
} from "@/core/netease/state";
import TrackPlayer, { useCurrentMusic } from "@/core/trackPlayer";
import {
    SCENE_COLORS,
    SCENE_PRESS_OPACITY,
    SCENE_RADIUS,
    SCENE_TYPE,
} from "@/pages/home/components/sceneHome/palette";
import htmlPx from "@/utils/htmlPx";

function SongRow({
    index,
    item,
    current,
    onPress,
}: {
    index: number;
    item: IMusic.IMusicItem;
    current: boolean;
    onPress: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.title} - ${item.artist}`}
            onPress={onPress}
            style={({ pressed }) => [
                styles.songRow,
                current && styles.songRowActive,
                pressed && styles.pressed,
            ]}>
            <ThemeText
                color={current ? SCENE_COLORS.lime : SCENE_COLORS.text3}
                style={styles.songIndex}>
                {`${index + 1}`.padStart(2, "0")}
            </ThemeText>
            <FastImage
                style={styles.songCover}
                source={item.artwork}
                placeholderSource={ImgAsset.albumDefault}
            />
            <View style={styles.songMeta}>
                <ThemeText
                    color={current ? SCENE_COLORS.lime : SCENE_COLORS.text}
                    fontWeight="semibold"
                    numberOfLines={1}
                    style={styles.songTitle}>
                    {item.title}
                </ThemeText>
                <ThemeText
                    color={SCENE_COLORS.text3}
                    numberOfLines={1}
                    style={styles.songSub}>
                    {[item.artist, item.album].filter(Boolean).join(" · ") ||
                        "未知歌手"}
                </ThemeText>
            </View>
            {current ? (
                <Icon
                    name="play"
                    size={htmlPx(12)}
                    color={SCENE_COLORS.lime}
                />
            ) : null}
        </Pressable>
    );
}

export default function NeteaseDaily() {
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const account = useAtomValue(neteaseAccountAtom);
    const status = useAtomValue(neteaseDailyAtom);
    const currentMusic = useCurrentMusic();

    const [saving, setSaving] = useState(false);
    const [saveMessage, setSaveMessage] = useState("");
    const [savedSheetId, setSavedSheetId] = useState("");

    useEffect(() => {
        loadNeteaseDaily().catch(() => {});
    }, []);

    useEffect(() => {
        setSaveMessage("");
        setSavedSheetId("");
    }, [status.date, status.uid]);

    const songs = status.songs;
    const loading = status.state === "loading";

    const refresh = () => {
        if (loading) {
            return;
        }
        loadNeteaseDaily(true).catch(() => {});
    };

    const playAll = () => {
        if (songs.length) {
            TrackPlayer.playWithReplacePlayList(songs[0], songs);
        }
    };

    const saveAsSheet = async () => {
        if (saving || !songs.length) {
            return;
        }
        setSaving(true);
        setSaveMessage("");
        try {
            const res = await saveNeteaseDailyAsSheet(songs, status.date);
            setSavedSheetId(res.sheetId);
            setSaveMessage(
                res.addedCount > 0
                    ? `已保存 ${res.addedCount} 首到本地歌单「网易云日推 ${status.date}」`
                    : "今天的日推已经保存过了，歌单里已是最新",
            );
        } catch (e: any) {
            setSaveMessage(e?.message || "保存失败");
        } finally {
            setSaving(false);
        }
    };

    const renderBody = () => {
        if (status.state === "need-login") {
            return (
                <View style={styles.emptyBox}>
                    <Icon
                        name="user"
                        size={htmlPx(30)}
                        color={SCENE_COLORS.text3}
                    />
                    <ThemeText
                        color={SCENE_COLORS.text}
                        fontWeight="semibold"
                        style={styles.emptyTitle}>
                        需要登录网易云账号
                    </ThemeText>
                    <ThemeText
                        color={SCENE_COLORS.text3}
                        style={styles.emptyNote}>
                        {status.error ||
                            "每日推荐按账号生成，登录后即可在这里查看。登录不影响播放取链，非会员同样可用高音质与无损备源。"}
                    </ThemeText>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="去登录网易云账号"
                        onPress={() => navigate(ROUTE_PATH.NETEASE_ACCOUNT)}
                        style={({ pressed }) => [
                            styles.primaryBtn,
                            pressed && styles.pressed,
                        ]}>
                        <ThemeText
                            color={SCENE_COLORS.limeInk}
                            fontWeight="semibold"
                            style={styles.primaryBtnText}>
                            去登录
                        </ThemeText>
                    </Pressable>
                </View>
            );
        }
        if (status.state === "error") {
            return (
                <View style={styles.emptyBox}>
                    <Icon
                        name="exclamation-circle"
                        size={htmlPx(30)}
                        color={SCENE_COLORS.danger}
                    />
                    <ThemeText
                        color={SCENE_COLORS.text}
                        fontWeight="semibold"
                        style={styles.emptyTitle}>
                        每日推荐加载失败
                    </ThemeText>
                    <ThemeText
                        color={SCENE_COLORS.text3}
                        style={styles.emptyNote}>
                        {status.error || "请检查网络后重试"}
                    </ThemeText>
                    <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="重试加载每日推荐"
                        onPress={refresh}
                        style={({ pressed }) => [
                            styles.primaryBtn,
                            pressed && styles.pressed,
                        ]}>
                        <ThemeText
                            color={SCENE_COLORS.limeInk}
                            fontWeight="semibold"
                            style={styles.primaryBtnText}>
                            重试
                        </ThemeText>
                    </Pressable>
                </View>
            );
        }
        if (!songs.length) {
            return (
                <View style={styles.emptyBox}>
                    <ActivityIndicator color={SCENE_COLORS.lime} />
                    <ThemeText
                        color={SCENE_COLORS.text3}
                        style={styles.emptyNote}>
                        {loading ? "正在读取今日推荐…" : "暂无今日推荐"}
                    </ThemeText>
                </View>
            );
        }
        return (
            <>
                <View style={styles.hero}>
                    <ThemeText
                        color={SCENE_COLORS.text3}
                        style={styles.heroEyebrow}>
                        {`${status.date} · 每日推荐`}
                    </ThemeText>
                    <ThemeText
                        color={SCENE_COLORS.text}
                        fontWeight="semibold"
                        style={styles.heroTitle}>
                        {`${songs.length} 首 · ${
                            account?.nickname || "网易云用户"
                        }的今日推荐`}
                    </ThemeText>
                    {status.stale ? (
                        <ThemeText
                            color={SCENE_COLORS.danger}
                            style={styles.heroWarn}>
                            {`网络不可用，正在展示今日缓存${
                                status.error ? `（${status.error}）` : ""
                            }`}
                        </ThemeText>
                    ) : null}
                    <View style={styles.heroActions}>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="播放全部"
                            onPress={playAll}
                            style={({ pressed }) => [
                                styles.playBtn,
                                pressed && styles.pressed,
                            ]}>
                            <Icon
                                name="play"
                                size={htmlPx(12)}
                                color={SCENE_COLORS.limeInk}
                            />
                            <ThemeText
                                color={SCENE_COLORS.limeInk}
                                fontWeight="semibold"
                                style={styles.playBtnText}>
                                播放全部
                            </ThemeText>
                        </Pressable>
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="存为本地歌单"
                            onPress={saveAsSheet}
                            disabled={saving}
                            style={({ pressed }) => [
                                styles.saveBtn,
                                saving && styles.btnDisabled,
                                pressed && styles.pressed,
                            ]}>
                            {saving ? (
                                <ActivityIndicator
                                    size="small"
                                    color={SCENE_COLORS.text}
                                />
                            ) : (
                                <Icon
                                    name="folder-plus"
                                    size={htmlPx(13)}
                                    color={SCENE_COLORS.text}
                                />
                            )}
                            <ThemeText
                                color={SCENE_COLORS.text}
                                fontWeight="medium"
                                style={styles.saveBtnText}>
                                存为本地歌单
                            </ThemeText>
                        </Pressable>
                    </View>
                    {saveMessage ? (
                        <View style={styles.saveResult}>
                            <ThemeText
                                color={SCENE_COLORS.text2}
                                style={styles.saveResultText}>
                                {saveMessage}
                            </ThemeText>
                            {savedSheetId ? (
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="查看刚保存的本地歌单"
                                    onPress={() =>
                                        navigate(
                                            ROUTE_PATH.LOCAL_SHEET_DETAIL,
                                            { id: savedSheetId },
                                        )
                                    }
                                    style={({ pressed }) =>
                                        pressed && styles.pressed
                                    }>
                                    <ThemeText
                                        color={SCENE_COLORS.lime}
                                        fontWeight="semibold"
                                        style={styles.saveResultLink}>
                                        查看歌单
                                    </ThemeText>
                                </Pressable>
                            ) : null}
                        </View>
                    ) : null}
                </View>

                <View style={styles.listCard}>
                    {songs.map((item, index) => (
                        <SongRow
                            key={`${item.platform}-${item.id}-${index}`}
                            index={index}
                            item={item}
                            current={
                                !!currentMusic &&
                                currentMusic.id === item.id &&
                                currentMusic.platform === item.platform
                            }
                            onPress={() =>
                                TrackPlayer.playWithReplacePlayList(
                                    item,
                                    songs,
                                )
                            }
                        />
                    ))}
                </View>
            </>
        );
    };

    return (
        <VerticalSafeAreaView style={[globalStyle.fwflex1, styles.page]}>
            <StatusBar backgroundColor={SCENE_COLORS.bg} />
            <View style={styles.topBar}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="返回"
                    onPress={() => navigation.goBack()}
                    style={({ pressed }) => [
                        styles.glassBtn,
                        pressed && styles.pressed,
                    ]}>
                    <Icon
                        name="arrow-left"
                        size={htmlPx(18)}
                        color={SCENE_COLORS.text}
                    />
                </Pressable>
                <View style={styles.topTitle}>
                    <ThemeText
                        color={SCENE_COLORS.text3}
                        style={styles.topEyebrow}>
                        网易云音乐
                    </ThemeText>
                    <ThemeText
                        color={SCENE_COLORS.text}
                        fontWeight="semibold"
                        style={styles.topName}>
                        每日推荐
                    </ThemeText>
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="刷新每日推荐"
                    onPress={refresh}
                    disabled={loading}
                    style={({ pressed }) => [
                        styles.glassBtn,
                        loading && styles.btnDisabled,
                        pressed && styles.pressed,
                    ]}>
                    {loading ? (
                        <ActivityIndicator
                            size="small"
                            color={SCENE_COLORS.text}
                        />
                    ) : (
                        <Icon
                            name="arrow-path"
                            size={htmlPx(16)}
                            color={SCENE_COLORS.text}
                        />
                    )}
                </Pressable>
            </View>

            <ScrollView
                style={globalStyle.flex1}
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}>
                {renderBody()}
            </ScrollView>
            <MusicBar scene />
        </VerticalSafeAreaView>
    );
}

const styles = StyleSheet.create({
    page: {
        backgroundColor: SCENE_COLORS.bg,
    },
    topBar: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: htmlPx(16),
        paddingVertical: htmlPx(8),
    },
    glassBtn: {
        width: htmlPx(40),
        height: htmlPx(40),
        borderRadius: SCENE_RADIUS.full,
        backgroundColor: SCENE_COLORS.surface,
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        alignItems: "center",
        justifyContent: "center",
    },
    topTitle: {
        flex: 1,
        alignItems: "center",
        marginHorizontal: htmlPx(8),
    },
    topEyebrow: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        letterSpacing: 0.6,
    },
    topName: {
        fontSize: htmlPx(SCENE_TYPE.title),
        lineHeight: htmlPx(24),
    },
    content: {
        paddingHorizontal: htmlPx(16),
        paddingTop: htmlPx(6),
        paddingBottom: htmlPx(32),
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
    btnDisabled: {
        opacity: 0.45,
    },
    emptyBox: {
        marginTop: htmlPx(60),
        paddingHorizontal: htmlPx(24),
        alignItems: "center",
        gap: htmlPx(10),
    },
    emptyTitle: {
        fontSize: htmlPx(16),
    },
    emptyNote: {
        fontSize: htmlPx(SCENE_TYPE.small),
        lineHeight: htmlPx(20),
        textAlign: "center",
    },
    primaryBtn: {
        marginTop: htmlPx(8),
        height: htmlPx(44),
        paddingHorizontal: htmlPx(26),
        borderRadius: SCENE_RADIUS.full,
        backgroundColor: SCENE_COLORS.lime,
        alignItems: "center",
        justifyContent: "center",
    },
    primaryBtnText: {
        fontSize: htmlPx(14),
    },
    hero: {
        padding: htmlPx(14),
        borderRadius: SCENE_RADIUS.md,
        backgroundColor: SCENE_COLORS.surface,
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        marginBottom: htmlPx(12),
    },
    heroEyebrow: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        letterSpacing: 0.4,
    },
    heroTitle: {
        marginTop: htmlPx(4),
        fontSize: htmlPx(17),
        lineHeight: htmlPx(24),
    },
    heroWarn: {
        marginTop: htmlPx(6),
        fontSize: htmlPx(SCENE_TYPE.caption),
        lineHeight: htmlPx(17),
    },
    heroActions: {
        marginTop: htmlPx(12),
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(10),
    },
    playBtn: {
        flex: 1,
        height: htmlPx(42),
        borderRadius: SCENE_RADIUS.full,
        backgroundColor: SCENE_COLORS.lime,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: htmlPx(6),
    },
    playBtnText: {
        fontSize: htmlPx(13),
    },
    saveBtn: {
        flex: 1.2,
        height: htmlPx(42),
        borderRadius: SCENE_RADIUS.full,
        borderWidth: 1,
        borderColor: SCENE_COLORS.lineStrong,
        backgroundColor: SCENE_COLORS.raised,
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: htmlPx(6),
    },
    saveBtnText: {
        fontSize: htmlPx(13),
    },
    saveResult: {
        marginTop: htmlPx(10),
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        gap: htmlPx(8),
    },
    saveResultText: {
        flexShrink: 1,
        fontSize: htmlPx(SCENE_TYPE.caption),
        lineHeight: htmlPx(17),
    },
    saveResultLink: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        textDecorationLine: "underline",
    },
    listCard: {
        borderRadius: SCENE_RADIUS.md,
        backgroundColor: SCENE_COLORS.surface,
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        overflow: "hidden",
    },
    songRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: htmlPx(12),
        paddingVertical: htmlPx(9),
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: SCENE_COLORS.line,
    },
    songRowActive: {
        backgroundColor: SCENE_COLORS.limeSubtle,
    },
    songIndex: {
        width: htmlPx(24),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    songCover: {
        width: htmlPx(42),
        height: htmlPx(42),
        borderRadius: htmlPx(10),
        backgroundColor: SCENE_COLORS.raised2,
    },
    songMeta: {
        flex: 1,
        marginLeft: htmlPx(10),
        marginRight: htmlPx(8),
    },
    songTitle: {
        fontSize: htmlPx(13),
    },
    songSub: {
        marginTop: htmlPx(3),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
});