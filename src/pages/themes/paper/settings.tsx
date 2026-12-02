import React, { useRef, useState } from "react";
import {
    LayoutChangeEvent,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import Icon from "@/components/base/icon";
import { showDialog } from "@/components/dialogs/useDialog";
import { showPanel } from "@/components/panels/usePanel";
import Config, { useAppConfig } from "@/core/appConfig";
import { SortType } from "@/constants/commonConst";
import { ROUTE_PATH } from "@/core/router";
import Theme from "@/core/theme";
import { getThemePreset } from "@/core/themePresets";
import { clearCache } from "@/utils/fileUtils";
import Toast from "@/utils/toast";
import {
    PRESSED,
    PaperSwitch,
    R,
    Screen,
} from "./components";

interface ISetRow {
    key: string;
    title: string;
    value?: string;
    toggle?: boolean;
    checked?: boolean;
    onPress?: () => void;
}

const TABS = [
    "常用",
    "歌单与专辑",
    "插件",
    "播放",
    "下载",
    "网络",
    "歌词",
    "缓存",
    "开发者",
];

const HISTORY_OPTIONS = [20, 50, 100, 200, 500];
const QUALITY_OPTIONS: Array<[IMusic.IQualityKey, string]> = [
    ["low", "低"],
    ["standard", "标准"],
    ["high", "高"],
    ["super", "超高"],
    ["master", "母带"],
];
const SORT_OPTIONS = [
    SortType.Title,
    SortType.Artist,
    SortType.Album,
    SortType.Newest,
    SortType.Oldest,
];
const SORT_LABELS: Record<string, string> = {
    [SortType.Title]: "标题",
    [SortType.Artist]: "歌手",
    [SortType.Album]: "专辑",
    [SortType.Newest]: "最新",
    [SortType.Oldest]: "最早",
    [SortType.None]: "默认",
};

function nextOf<T>(options: readonly T[], current: T | undefined, fallback: T) {
    const index = options.indexOf(current ?? fallback);
    return options[(index + 1) % options.length];
}

function qualityLabel(value?: IMusic.IQualityKey) {
    return QUALITY_OPTIONS.find(([key]) => key === value)?.[1] ?? "标准";
}

type BooleanConfigKey =
    | "basic.musicDetailAwake"
    | "basic.showExitOnNotification"
    | "basic.autoUpdatePlugin"
    | "basic.notCheckPluginVersion"
    | "basic.lazyLoadPlugin"
    | "basic.notInterrupt"
    | "basic.autoPlayWhenAppStart"
    | "basic.tryChangeSourceWhenPlayFail"
    | "basic.useCelluarNetworkPlay"
    | "basic.useCelluarNetworkDownload"
    | "lyric.autoSearchLyric"
    | "lyric.showStatusBarLyric"
    | "debug.errorLog"
    | "debug.traceLog"
    | "debug.devLog";

function Group({
    no,
    title,
    en,
    rows,
    onLayout,
}: {
    no: string;
    title: string;
    en: string;
    rows: ISetRow[];
    onLayout?: (event: LayoutChangeEvent) => void;
}) {
    return (
        <View style={styles.group} onLayout={onLayout}>
            <View style={styles.groupHead}>
                <Text style={styles.groupNo}>{no}</Text>
                <View style={styles.groupCopy}>
                    <Text style={styles.groupTitle}>{title}</Text>
                    <Text style={styles.groupEn}>{en}</Text>
                </View>
                <View style={styles.groupRule} />
            </View>
            {rows.map(row => (
                <Pressable
                    key={row.key}
                    accessibilityRole="button"
                    accessibilityLabel={row.title}
                    onPress={row.onPress}
                    style={({ pressed }) => [
                        styles.row,
                        pressed && PRESSED,
                    ]}>
                    <Text style={styles.rowTitle}>{row.title}</Text>
                    {row.value ? (
                        <Text style={styles.rowValue}>{row.value}</Text>
                    ) : null}
                    {row.toggle ? (
                        <PaperSwitch
                            value={!!row.checked}
                            onValueChange={() => row.onPress?.()}
                        />
                    ) : (
                        <Icon
                            name="arrow-right-end-on-rectangle"
                            size={11}
                            color={R.text3}
                        />
                    )}
                </Pressable>
            ))}
        </View>
    );
}

export default function PaperSettings() {
    const navigation = useNavigation<any>();
    const theme = Theme.useTheme();
    const themeName = getThemePreset(theme.id)?.name ?? "自定义主题";

    const maxHistoryLen = useAppConfig("basic.maxHistoryLen") ?? 50;
    const musicDetailDefault =
        useAppConfig("basic.musicDetailDefault") ?? "album";
    const musicDetailAwake = useAppConfig("basic.musicDetailAwake") ?? false;
    const associateLyricType =
        useAppConfig("basic.associateLyricType") ?? "search";
    const showExitOnNotification =
        useAppConfig("basic.showExitOnNotification") ?? false;
    const clickMusicInSearch =
        useAppConfig("basic.clickMusicInSearch") ?? "playMusic";
    const clickMusicInAlbum =
        useAppConfig("basic.clickMusicInAlbum") ?? "playAlbum";
    const musicOrderInLocalSheet =
        useAppConfig("basic.musicOrderInLocalSheet") ?? SortType.Title;
    const autoUpdatePlugin = useAppConfig("basic.autoUpdatePlugin") ?? false;
    const notCheckPluginVersion =
        useAppConfig("basic.notCheckPluginVersion") ?? false;
    const lazyLoadPlugin = useAppConfig("basic.lazyLoadPlugin") ?? false;
    const notInterrupt = useAppConfig("basic.notInterrupt") ?? false;
    const autoPlayWhenAppStart =
        useAppConfig("basic.autoPlayWhenAppStart") ?? false;
    const tryChangeSourceWhenPlayFail =
        useAppConfig("basic.tryChangeSourceWhenPlayFail") ?? false;
    const defaultPlayQuality = useAppConfig("basic.defaultPlayQuality");
    const downloadPath = useAppConfig("basic.downloadPath");
    const maxDownload = useAppConfig("basic.maxDownload") ?? 3;
    const defaultDownloadQuality = useAppConfig("basic.defaultDownloadQuality");
    const useCelluarNetworkPlay =
        useAppConfig("basic.useCelluarNetworkPlay") ?? false;
    const useCelluarNetworkDownload =
        useAppConfig("basic.useCelluarNetworkDownload") ?? false;
    const autoSearchLyric = useAppConfig("lyric.autoSearchLyric") ?? false;
    const showStatusBarLyric =
        useAppConfig("lyric.showStatusBarLyric") ?? false;
    const maxCacheSize = useAppConfig("basic.maxCacheSize");
    const enableErrorLog = useAppConfig("debug.errorLog") ?? false;
    const enableTraceLog = useAppConfig("debug.traceLog") ?? false;
    const enableDevLog = useAppConfig("debug.devLog") ?? false;

    const toggleBool = (key: BooleanConfigKey, value?: boolean) => {
        Config.setConfig(key, !value);
    };

    const scrollRef = useRef<ScrollView>(null);
    const offsets = useRef<number[]>([]);
    const [activeTab, setActiveTab] = useState(0);

    const jumpTo = (index: number) => {
        setActiveTab(index);
        const y = offsets.current[index];
        if (typeof y === "number") {
            scrollRef.current?.scrollTo({
                y: Math.max(0, y - 6),
                animated: true,
            });
        }
    };

    const trackGroup = (index: number) => (event: LayoutChangeEvent) => {
        offsets.current[index] = event.nativeEvent.layout.y;
    };

    const openCacheLimit = () => {
        showPanel("SimpleInput", {
            title: "缓存上限（MB）",
            placeholder: "100 - 8192",
            autoFocus: true,
            onOk(text, closePanel) {
                let value = parseInt(text, 10);
                if (Number.isNaN(value)) {
                    return;
                }
                value = Math.max(100, Math.min(8192, value));
                Config.setConfig(
                    "basic.maxCacheSize",
                    value * 1024 * 1024,
                );
                closePanel();
                Toast.success("缓存上限已更新");
            },
        });
    };

    const confirmClear = (type: "music" | "lyric") => {
        showDialog("SimpleDialog", {
            title: type === "music" ? "清除歌曲缓存" : "清除歌词缓存",
            content: "清除后需要重新缓存，确定继续吗？",
            okText: "清除",
            onOk: () => {
                clearCache(type)
                    .then(() => Toast.success("已清理"))
                    .catch(() => Toast.warn("清理失败，请重试"));
            },
        });
    };

    const cacheMb =
        maxCacheSize && maxCacheSize > 0
            ? `${Math.round(maxCacheSize / 1024 / 1024)} MB`
            : "512 MB";

    return (
        <Screen scroll={false}>
            <View style={styles.head}>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="返回"
                    onPress={() => navigation.goBack()}
                    style={({ pressed }) => [
                        styles.round,
                        pressed && PRESSED,
                    ]}>
                    <Icon name="arrow-left" size={14} color={R.ink} />
                </Pressable>
                <View style={styles.headCopy}>
                    <Text style={styles.kicker}>
                        AL RECORDS · SERVICE DESK
                    </Text>
                    <Text style={styles.title}>基本设置</Text>
                </View>
                <Text style={styles.stamp}>AL</Text>
            </View>

            <View style={styles.tabsBar}>
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.tabs}>
                    {TABS.map((label, index) => (
                        <Pressable
                            key={label}
                            accessibilityRole="button"
                            accessibilityLabel={label}
                            onPress={() => jumpTo(index)}
                            style={[
                                styles.tab,
                                activeTab === index && styles.tabOn,
                            ]}>
                            <Text
                                style={[
                                    styles.tabText,
                                    activeTab === index && styles.tabTextOn,
                                ]}>
                                {label}
                            </Text>
                        </Pressable>
                    ))}
                </ScrollView>
            </View>

            <ScrollView
                ref={scrollRef}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.body}>
                <Group
                    no="01"
                    title="常用"
                    en="COMMON"
                    onLayout={trackGroup(0)}
                    rows={[
                        {
                            key: "history",
                            title: "最近播放上限",
                            value: `${maxHistoryLen} 首`,
                            onPress: () =>
                                Config.setConfig(
                                    "basic.maxHistoryLen",
                                    nextOf(
                                        HISTORY_OPTIONS,
                                        maxHistoryLen,
                                        50,
                                    ),
                                ),
                        },
                        {
                            key: "detail",
                            title: "详情页默认",
                            value:
                                musicDetailDefault === "lyric"
                                    ? "歌词"
                                    : "专辑",
                            onPress: () =>
                                Config.setConfig(
                                    "basic.musicDetailDefault",
                                    musicDetailDefault === "lyric"
                                        ? "album"
                                        : "lyric",
                                ),
                        },
                        {
                            key: "awake",
                            title: "播放页常亮",
                            toggle: true,
                            checked: musicDetailAwake,
                            onPress: () =>
                                toggleBool(
                                    "basic.musicDetailAwake",
                                    musicDetailAwake,
                                ),
                        },
                        {
                            key: "assoc",
                            title: "关联歌词",
                            value:
                                associateLyricType === "input"
                                    ? "手动"
                                    : "搜索",
                            onPress: () =>
                                Config.setConfig(
                                    "basic.associateLyricType",
                                    associateLyricType === "input"
                                        ? "search"
                                        : "input",
                                ),
                        },
                        {
                            key: "notify",
                            title: "通知栏退出",
                            toggle: true,
                            checked: showExitOnNotification,
                            onPress: () =>
                                toggleBool(
                                    "basic.showExitOnNotification",
                                    showExitOnNotification,
                                ),
                        },
                        {
                            key: "theme",
                            title: "主题与外观",
                            value: themeName,
                            onPress: () =>
                                navigation.push(ROUTE_PATH.SETTING, {
                                    type: "theme",
                                }),
                        },
                        {
                            key: "backup",
                            title: "备份与恢复",
                            onPress: () =>
                                navigation.push(ROUTE_PATH.SETTING, {
                                    type: "backup",
                                }),
                        },
                    ]}
                />

                <Group
                    no="02"
                    title="歌单与专辑"
                    en="SHEETS & ALBUMS"
                    onLayout={trackGroup(1)}
                    rows={[
                        {
                            key: "search",
                            title: "点搜索结果",
                            value:
                                clickMusicInSearch === "playMusic"
                                    ? "播放"
                                    : "播放并替换",
                            onPress: () =>
                                Config.setConfig(
                                    "basic.clickMusicInSearch",
                                    clickMusicInSearch === "playMusic"
                                        ? "playMusicAndReplace"
                                        : "playMusic",
                                ),
                        },
                        {
                            key: "album",
                            title: "点专辑",
                            value:
                                clickMusicInAlbum === "playAlbum"
                                    ? "播放专辑"
                                    : "播放单曲",
                            onPress: () =>
                                Config.setConfig(
                                    "basic.clickMusicInAlbum",
                                    clickMusicInAlbum === "playAlbum"
                                        ? "playMusic"
                                        : "playAlbum",
                                ),
                        },
                        {
                            key: "sort",
                            title: "本地歌单排序",
                            value:
                                SORT_LABELS[musicOrderInLocalSheet] ??
                                "标题",
                            onPress: () =>
                                Config.setConfig(
                                    "basic.musicOrderInLocalSheet",
                                    nextOf(
                                        SORT_OPTIONS,
                                        musicOrderInLocalSheet,
                                        SortType.Title,
                                    ),
                                ),
                        },
                    ]}
                />

                <Group
                    no="03"
                    title="插件"
                    en="PLUGINS"
                    onLayout={trackGroup(2)}
                    rows={[
                        {
                            key: "autoUpdate",
                            title: "自动更新插件",
                            toggle: true,
                            checked: autoUpdatePlugin,
                            onPress: () =>
                                toggleBool(
                                    "basic.autoUpdatePlugin",
                                    autoUpdatePlugin,
                                ),
                        },
                        {
                            key: "noVersion",
                            title: "不检查插件版本",
                            toggle: true,
                            checked: notCheckPluginVersion,
                            onPress: () =>
                                toggleBool(
                                    "basic.notCheckPluginVersion",
                                    notCheckPluginVersion,
                                ),
                        },
                        {
                            key: "lazy",
                            title: "懒加载插件",
                            toggle: true,
                            checked: lazyLoadPlugin,
                            onPress: () =>
                                toggleBool(
                                    "basic.lazyLoadPlugin",
                                    lazyLoadPlugin,
                                ),
                        },
                        {
                            key: "plugin",
                            title: "插件管理",
                            value: "管理全部",
                            onPress: () =>
                                navigation.push(ROUTE_PATH.SETTING, {
                                    type: "plugin",
                                }),
                        },
                    ]}
                />

                <Group
                    no="04"
                    title="播放"
                    en="PLAYBACK"
                    onLayout={trackGroup(3)}
                    rows={[
                        {
                            key: "notInterrupt",
                            title: "不打断当前播放",
                            toggle: true,
                            checked: notInterrupt,
                            onPress: () =>
                                toggleBool(
                                    "basic.notInterrupt",
                                    notInterrupt,
                                ),
                        },
                        {
                            key: "autoPlay",
                            title: "启动时自动播放",
                            toggle: true,
                            checked: autoPlayWhenAppStart,
                            onPress: () =>
                                toggleBool(
                                    "basic.autoPlayWhenAppStart",
                                    autoPlayWhenAppStart,
                                ),
                        },
                        {
                            key: "trySource",
                            title: "播放失败时换源",
                            toggle: true,
                            checked: tryChangeSourceWhenPlayFail,
                            onPress: () =>
                                toggleBool(
                                    "basic.tryChangeSourceWhenPlayFail",
                                    tryChangeSourceWhenPlayFail,
                                ),
                        },
                        {
                            key: "quality",
                            title: "默认音质",
                            value: qualityLabel(defaultPlayQuality),
                            onPress: () => {
                                const index = QUALITY_OPTIONS.findIndex(
                                    ([key]) => key === defaultPlayQuality,
                                );
                                const next =
                                    QUALITY_OPTIONS[
                                        (index + 1) % QUALITY_OPTIONS.length
                                    ][0];
                                Config.setConfig(
                                    "basic.defaultPlayQuality",
                                    next,
                                );
                            },
                        },
                    ]}
                />

                <Group
                    no="05"
                    title="下载"
                    en="DOWNLOADS"
                    onLayout={trackGroup(4)}
                    rows={[
                        {
                            key: "dir",
                            title: "下载目录",
                            value: downloadPath
                                ? downloadPath.split("/").slice(-2).join("/")
                                : "默认目录",
                            onPress: () =>
                                navigation.push(ROUTE_PATH.SETTING, {
                                    type: "basic",
                                }),
                        },
                        {
                            key: "slots",
                            title: "同时下载",
                            value: `${maxDownload} 个`,
                            onPress: () =>
                                Config.setConfig(
                                    "basic.maxDownload",
                                    nextOf(
                                        [1, 2, 3, 4, 5, 8],
                                        maxDownload,
                                        3,
                                    ),
                                ),
                        },
                        {
                            key: "dquality",
                            title: "下载音质",
                            value: qualityLabel(defaultDownloadQuality),
                            onPress: () => {
                                const index = QUALITY_OPTIONS.findIndex(
                                    ([key]) => key === defaultDownloadQuality,
                                );
                                const next =
                                    QUALITY_OPTIONS[
                                        (index + 1) % QUALITY_OPTIONS.length
                                    ][0];
                                Config.setConfig(
                                    "basic.defaultDownloadQuality",
                                    next,
                                );
                            },
                        },
                    ]}
                />

                <Group
                    no="06"
                    title="网络"
                    en="NETWORK"
                    onLayout={trackGroup(5)}
                    rows={[
                        {
                            key: "cellularPlay",
                            title: "移动网络播放",
                            toggle: true,
                            checked: useCelluarNetworkPlay,
                            onPress: () =>
                                toggleBool(
                                    "basic.useCelluarNetworkPlay",
                                    useCelluarNetworkPlay,
                                ),
                        },
                        {
                            key: "cellularDownload",
                            title: "移动网络下载",
                            toggle: true,
                            checked: useCelluarNetworkDownload,
                            onPress: () =>
                                toggleBool(
                                    "basic.useCelluarNetworkDownload",
                                    useCelluarNetworkDownload,
                                ),
                        },
                    ]}
                />

                <Group
                    no="07"
                    title="歌词"
                    en="LYRICS"
                    onLayout={trackGroup(6)}
                    rows={[
                        {
                            key: "autoLyric",
                            title: "自动搜索歌词",
                            toggle: true,
                            checked: autoSearchLyric,
                            onPress: () =>
                                toggleBool(
                                    "lyric.autoSearchLyric",
                                    autoSearchLyric,
                                ),
                        },
                        {
                            key: "statusLyric",
                            title: "状态栏歌词",
                            toggle: true,
                            checked: showStatusBarLyric,
                            onPress: () =>
                                toggleBool(
                                    "lyric.showStatusBarLyric",
                                    showStatusBarLyric,
                                ),
                        },
                    ]}
                />

                <Group
                    no="08"
                    title="缓存"
                    en="CACHE"
                    onLayout={trackGroup(7)}
                    rows={[
                        {
                            key: "limit",
                            title: "缓存上限",
                            value: cacheMb,
                            onPress: openCacheLimit,
                        },
                        {
                            key: "music",
                            title: "清除歌曲缓存",
                            value: "点击清理",
                            onPress: () => confirmClear("music"),
                        },
                        {
                            key: "lyric",
                            title: "清除歌词缓存",
                            value: "点击清理",
                            onPress: () => confirmClear("lyric"),
                        },
                    ]}
                />

                <Group
                    no="09"
                    title="开发者"
                    en="DEVELOPER"
                    onLayout={trackGroup(8)}
                    rows={[
                        {
                            key: "errorLog",
                            title: "错误日志",
                            toggle: true,
                            checked: enableErrorLog,
                            onPress: () =>
                                toggleBool("debug.errorLog", enableErrorLog),
                        },
                        {
                            key: "traceLog",
                            title: "Trace 日志",
                            toggle: true,
                            checked: enableTraceLog,
                            onPress: () =>
                                toggleBool("debug.traceLog", enableTraceLog),
                        },
                        {
                            key: "devLog",
                            title: "Dev 日志",
                            toggle: true,
                            checked: enableDevLog,
                            onPress: () =>
                                toggleBool("debug.devLog", enableDevLog),
                        },
                    ]}
                />

                <View style={styles.note}>
                    <Text style={styles.noteStamp}>AL</Text>
                    <View style={styles.noteCopy}>
                        <Text style={styles.noteTitle}>
                        所有设置只保存在本机
                        </Text>
                        <Text style={styles.noteSub}>
                        不上传、不读取账号 · AL RECORDS SERVICE DESK
                        </Text>
                    </View>
                </View>
            </ScrollView>
        </Screen>
    );
}

const styles = StyleSheet.create({
    head: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
        paddingTop: 6,
        paddingBottom: 8,
        borderBottomWidth: 2,
        borderBottomColor: R.orange,
    },
    round: {
        width: 32,
        height: 32,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.surface,
        alignItems: "center",
        justifyContent: "center",
    },
    headCopy: { flex: 1, alignItems: "center" },
    kicker: {
        color: R.orange,
        fontSize: 5.5,
        fontWeight: "800",
        letterSpacing: 1,
    },
    title: {
        marginTop: 3,
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 22,
        fontWeight: "700",
    },
    stamp: {
        width: 30,
        height: 30,
        borderRadius: 15,
        borderWidth: 1.5,
        borderColor: R.orange,
        color: R.orange,
        fontFamily: "NotoSerifSC",
        fontSize: 12,
        fontWeight: "700",
        textAlign: "center",
        lineHeight: 27,
        overflow: "hidden",
    },
    tabsBar: {
        marginHorizontal: -18,
        paddingVertical: 8,
        paddingLeft: 18,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: R.line,
        backgroundColor: R.paper,
    },
    tabs: {
        gap: 5,
        paddingRight: 18,
    },
    tab: {
        minHeight: 26,
        paddingHorizontal: 9,
        paddingVertical: 6,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.surface,
    },
    tabOn: {
        borderColor: R.orange,
        backgroundColor: R.raised,
    },
    tabText: {
        color: R.text2,
        fontSize: 7.5,
        fontWeight: "600",
    },
    tabTextOn: {
        color: R.ink,
        fontWeight: "800",
    },
    body: {
        paddingTop: 2,
        paddingBottom: 36,
    },
    group: {
        marginTop: 14,
    },
    groupHead: {
        flexDirection: "row",
        alignItems: "flex-start",
        gap: 8,
        paddingBottom: 6,
        borderBottomWidth: 1,
        borderBottomColor: R.line,
    },
    groupNo: {
        marginTop: 2,
        color: R.orange,
        fontSize: 7,
        fontFamily: "monospace",
        fontWeight: "700",
    },
    groupCopy: {},
    groupTitle: {
        color: R.ink,
        fontFamily: "NotoSerifSC",
        fontSize: 15,
        lineHeight: 18,
        fontWeight: "700",
    },
    groupEn: {
        marginTop: 2,
        color: R.text3,
        fontSize: 5.5,
        letterSpacing: 0.8,
    },
    groupRule: {
        flex: 1,
        height: 1,
        marginTop: 9,
        backgroundColor: R.line,
    },
    row: {
        minHeight: 38,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        paddingHorizontal: 2,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: R.line,
    },
    rowTitle: {
        flex: 1,
        color: R.ink,
        fontSize: 9,
    },
    rowValue: {
        color: R.text3,
        fontSize: 7.5,
    },
    note: {
        marginTop: 18,
        padding: 9,
        flexDirection: "row",
        alignItems: "center",
        gap: 8,
        borderWidth: 1,
        borderColor: R.lineStrong,
        backgroundColor: R.raised,
    },
    noteStamp: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: R.orange,
        color: R.cream,
        fontFamily: "NotoSerifSC",
        fontSize: 11,
        fontWeight: "700",
        textAlign: "center",
        lineHeight: 28,
        overflow: "hidden",
    },
    noteCopy: { flex: 1 },
    noteTitle: {
        color: R.ink,
        fontSize: 8.5,
        fontWeight: "600",
    },
    noteSub: {
        marginTop: 2,
        color: R.text3,
        fontSize: 6,
    },
});