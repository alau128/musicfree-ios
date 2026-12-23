import React from "react";
import {
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useAtomValue } from "jotai";
import DeviceInfo from "react-native-device-info";
import Icon from "@/components/base/icon";
import { showDialog } from "@/components/dialogs/useDialog";
import Config, { useAppConfig } from "@/core/appConfig";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import PluginManager from "@/core/pluginManager";
import { neteaseAccountAtom } from "@/core/netease/session";
import { clearCache } from "@/utils/fileUtils";
import PersistStatus from "@/utils/persistStatus";
import Toast from "@/utils/toast";
import { P } from "./theme";
import {
    GlassCard,
    PodPage,
    PodSwitch,
} from "./components";

const QUALITY_OPTIONS: Array<[IMusic.IQualityKey, string]> = [
    ["low", "低"],
    ["standard", "标准"],
    ["high", "高"],
    ["super", "超高"],
    ["master", "母带"],
];
const LYR_SIZES = ["小", "中", "大"];

function Row({
    title,
    value,
    toggle,
    checked,
    onPress,
    onToggle,
    last,
}: {
    title: string;
    value?: string;
    toggle?: boolean;
    checked?: boolean;
    onPress?: () => void;
    onToggle?: (v: boolean) => void;
    last?: boolean;
}) {
    const content = (
        <>
            <Text style={styles.srowTitle}>{title}</Text>
            {value ? (
                <Text numberOfLines={1} style={styles.sv}>
                    {value}
                </Text>
            ) : null}
            {!toggle && value !== undefined ? (
                <Icon
                    name="chevron-right"
                    size={14}
                    color={P.blueDeep}
                    style={styles.chev}
                />
            ) : null}
            {toggle ? (
                <PodSwitch
                    value={!!checked}
                    onValueChange={v => onToggle?.(v)}
                />
            ) : null}
        </>
    );
    if (toggle) {
        return (
            <View style={[styles.srow, !last && styles.srowLine]}>
                {content}
            </View>
        );
    }
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.srow,
                !last && styles.srowLine,
                pressed && styles.srowPressed,
            ]}>
            {content}
        </Pressable>
    );
}

function Group({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <View style={styles.sg}>
            <Text style={styles.sgH}>{title}</Text>
            <GlassCard style={styles.scard}>{children}</GlassCard>
        </View>
    );
}

export default function PodSettings() {
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const neteaseAccount = useAtomValue(neteaseAccountAtom);

    const defaultPlayQuality =
        useAppConfig("basic.defaultPlayQuality") ?? "standard";
    const awake = useAppConfig("basic.musicDetailAwake") ?? false;
    const maxCacheSize = useAppConfig("basic.maxCacheSize");
    const downloadPath = useAppConfig("basic.downloadPath");
    const showTranslation =
        PersistStatus.useValue("lyric.showTranslation", true) ?? true;
    const lyricSize =
        PersistStatus.useValue("theme.lyricSize", 1) ?? 1;
    const wheelHaptic =
        PersistStatus.useValue("pod.wheelHaptic", true) ?? true;
    const wheelSound =
        PersistStatus.useValue("pod.wheelSound", true) ?? true;

    const qualityLabel =
        QUALITY_OPTIONS.find(([k]) => k === defaultPlayQuality)?.[1] ??
        "标准";
    const cacheMb = maxCacheSize
        ? `${Math.round(maxCacheSize / 1024 / 1024)} MB`
        : "512 MB";
    const pluginCount =
        PluginManager.getSortedSearchablePlugins("music").length;

    const cycleQuality = () => {
        const idx = QUALITY_OPTIONS.findIndex(
            ([k]) => k === defaultPlayQuality,
        );
        const next = QUALITY_OPTIONS[(idx + 1) % QUALITY_OPTIONS.length];
        Config.setConfig("basic.defaultPlayQuality", next[0]);
        Toast.success(`默认音质 · ${next[1]}`);
    };

    const clearCacheNow = () => {
        showDialog("SimpleDialog", {
            title: "清除缓存",
            content: "清除歌曲与歌词缓存后需要重新缓存，确定继续吗？",
            okText: "清除",
            onOk: () => {
                Promise.all([clearCache("music"), clearCache("lyric")])
                    .then(() => Toast.success("缓存已清除"))
                    .catch(() => Toast.warn("清理失败，请重试"));
            },
        });
    };

    return (
        <PodPage title="设置" right={DeviceInfo.getVersion()}>
            <Group title="主题">
                <Row
                    title="主题"
                    value="AL·POD · 滚轮随身听"
                    onPress={() =>
                        navigation.push(ROUTE_PATH.SETTING, {
                            type: "theme",
                        })
                    }
                />
                <Row
                    title="启动页"
                    value="跟随主题"
                    onPress={() =>
                        navigation.push(ROUTE_PATH.SETTING, {
                            type: "theme",
                        })
                    }
                    last
                />
            </Group>

            <Group title="播放">
                <Row
                    title="默认音质"
                    value={qualityLabel}
                    onPress={cycleQuality}
                />
                <Row
                    title="播放时保持唤醒"
                    toggle
                    checked={awake}
                    onToggle={v => {
                        Config.setConfig("basic.musicDetailAwake", v);
                        Toast.success(
                            `播放时保持唤醒 · ${v ? "开" : "关"}`,
                        );
                    }}
                />
                <Row
                    title="滚轮触感"
                    toggle
                    checked={wheelHaptic}
                    onToggle={v => {
                        PersistStatus.set("pod.wheelHaptic", v);
                        Toast.success(`滚轮触感 · ${v ? "开" : "关"}`);
                    }}
                />
                <Row
                    title="滚轮声"
                    toggle
                    checked={wheelSound}
                    onToggle={v => {
                        PersistStatus.set("pod.wheelSound", v);
                        Toast.success(`滚轮声 · ${v ? "开" : "关"}`);
                    }}
                    last
                />
            </Group>

            <Group title="歌词">
                <Row
                    title="显示翻译"
                    toggle
                    checked={showTranslation}
                    onToggle={v => {
                        PersistStatus.set("lyric.showTranslation", v);
                        Toast.success(`显示翻译 · ${v ? "开" : "关"}`);
                    }}
                />
                <Row
                    title="歌词字号"
                    value={LYR_SIZES[lyricSize] ?? "中"}
                    onPress={() => {
                        const next = (lyricSize + 1) % 3;
                        PersistStatus.set("theme.lyricSize", next);
                        Toast.success(`歌词字号 · ${LYR_SIZES[next]}`);
                    }}
                    last
                />
            </Group>

            <Group title="存储">
                <Row
                    title="清除缓存"
                    value={cacheMb}
                    onPress={clearCacheNow}
                />
                <Row
                    title="下载与缓存位置"
                    value={downloadPath ? "自定义目录" : "私有目录"}
                    onPress={() =>
                        navigation.push(ROUTE_PATH.SETTING, {
                            type: "basic",
                        })
                    }
                    last
                />
            </Group>

            <Group title="一般">
                <Row
                    title="网易云账号"
                    value={neteaseAccount?.nickname || "未登录"}
                    onPress={() => navigate(ROUTE_PATH.NETEASE_ACCOUNT)}
                />
                <Row
                    title="插件管理"
                    value={`${pluginCount} 个`}
                    onPress={() =>
                        navigation.push(ROUTE_PATH.SETTING, {
                            type: "plugin",
                        })
                    }
                />
                <Row
                    title="备份与恢复"
                    value="导出"
                    onPress={() =>
                        navigation.push(ROUTE_PATH.SETTING, {
                            type: "backup",
                        })
                    }
                />
                <Row
                    title="关于 ALmusic"
                    value={DeviceInfo.getVersion()}
                    onPress={() =>
                        showDialog("SimpleDialog", {
                            title: "关于 ALmusic",
                            okText: "好的",
                            content: `版本 ${DeviceInfo.getVersion()} · AL·POD · 滚轮随身听\n本地优先 · 无账号 · AGPL-3.0`,
                        })
                    }
                    last
                />
            </Group>

            <Text style={styles.foot}>
                ALMUSIC · CLICK-WHEEL PLAYER · MODEL AL
            </Text>
        </PodPage>
    );
}

const styles = StyleSheet.create({
    sg: { marginHorizontal: 20, marginTop: 14 },
    sgH: {
        fontSize: 12,
        fontWeight: "700",
        letterSpacing: 0.24,
        color: P.ink2,
        paddingHorizontal: 4,
        paddingBottom: 6,
    },
    scard: {
        borderRadius: 16,
        overflow: "hidden",
    },
    srow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 10,
        minHeight: 52,
        paddingHorizontal: 14,
        paddingVertical: 11,
        position: "relative",
    },
    srowLine: {
        borderBottomWidth: 1,
        borderBottomColor: "rgba(58,54,46,0.08)",
    },
    srowPressed: {
        backgroundColor: "rgba(25,27,32,0.035)",
    },
    srowTitle: {
        flex: 1,
        minWidth: 0,
        fontSize: 14.5,
        fontWeight: "500",
        color: P.ink,
    },
    sv: {
        flexShrink: 1,
        maxWidth: "58%",
        fontSize: 12.5,
        fontWeight: "700",
        color: P.blueDeep,
        textAlign: "right",
    },
    chev: {
        marginLeft: 2,
    },
    foot: {
        textAlign: "center",
        marginTop: 20,
        marginBottom: 8,
        fontSize: 10,
        fontWeight: "600",
        letterSpacing: 1.8,
        color: P.ink2,
    },
});