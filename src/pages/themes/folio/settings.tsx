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
import { showDialog } from "@/components/dialogs/useDialog";
import Config, { useAppConfig } from "@/core/appConfig";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import PluginManager from "@/core/pluginManager";
import { neteaseAccountAtom } from "@/core/netease/session";
import { clearCache } from "@/utils/fileUtils";
import PersistStatus from "@/utils/persistStatus";
import Toast from "@/utils/toast";
import { P, MONO_FONT } from "./theme";
import {
    FolioSwitch,
    Screen,
    StatusStrip,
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
}: {
    title: string;
    value?: string;
    toggle?: boolean;
    checked?: boolean;
    onPress?: () => void;
    onToggle?: (v: boolean) => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={title}
            onPress={onPress}
            style={({ pressed }) => [
                styles.srow,
                pressed && { backgroundColor: "rgba(60,56,48,0.04)" },
            ]}>
            <Text style={styles.srowTitle}>{title}</Text>
            {value ? <Text style={styles.sv}>{value}</Text> : null}
            {toggle ? (
                <FolioSwitch
                    value={!!checked}
                    onValueChange={v => onToggle?.(v)}
                />
            ) : null}
        </Pressable>
    );
}

function Group({
    title,
    en,
    children,
}: {
    title: string;
    en: string;
    children: React.ReactNode;
}) {
    return (
        <View style={styles.sg}>
            <Text style={styles.sgH}>
                {title} {en}
            </Text>
            <View style={styles.scard}>{children}</View>
        </View>
    );
}

export default function FolioSettings() {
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
        PersistStatus.useValue("folio.wheelHaptic", true) ?? true;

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
        <Screen contentStyle={styles.page} header={
            <StatusStrip
                backLabel="← 返回"
                onBack={() => navigation.goBack()}
                title="设置"
                right={DeviceInfo.getVersion()}
            />
        }>

            <Group title="主题" en="THEME">
                <Row
                    title="主题"
                    value="AL·FOLIO · 动态乐志 ›"
                    onPress={() =>
                        navigation.push(ROUTE_PATH.SETTING, {
                            type: "theme",
                        })
                    }
                />
                <Row
                    title="启动页"
                    value="跟随主题 ›"
                    onPress={() =>
                        navigation.push(ROUTE_PATH.SETTING, {
                            type: "theme",
                        })
                    }
                />
            </Group>

            <Group title="播放" en="PLAYBACK">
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
                    title="按键触感"
                    toggle
                    checked={wheelHaptic}
                    onToggle={v => {
                        PersistStatus.set("folio.wheelHaptic", v);
                        if (v) {
                            Toast.success("按键触感 · 开");
                        } else {
                            Toast.success("按键触感 · 关");
                        }
                    }}
                />
            </Group>

            <Group title="歌词" en="LYRICS">
                <Row
                    title="显示翻译"
                    toggle
                    checked={showTranslation}
                    onToggle={v => {
                        PersistStatus.set("lyric.showTranslation", v);
                        Toast.success(
                            `显示翻译 · ${v ? "开" : "关"}`,
                        );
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
                />
            </Group>

            <Group title="存储" en="STORAGE">
                <Row
                    title="清除缓存"
                    value={cacheMb}
                    onPress={clearCacheNow}
                />
                <Row
                    title="下载与缓存位置"
                    value={`${downloadPath ? "自定义目录" : "私有目录"} ›`}
                    onPress={() =>
                        navigation.push(ROUTE_PATH.SETTING, {
                            type: "basic",
                        })
                    }
                />
            </Group>

            <Group title="一般" en="GENERAL">
                <Row
                    title="网易云账号"
                    value={`${neteaseAccount?.nickname || "未登录"} ›`}
                    onPress={() => navigate(ROUTE_PATH.NETEASE_ACCOUNT)}
                />
                <Row
                    title="插件管理"
                    value={`${pluginCount} 个 ›`}
                    onPress={() =>
                        navigation.push(ROUTE_PATH.SETTING, {
                            type: "plugin",
                        })
                    }
                />
                <Row
                    title="备份与恢复"
                    value="导出 ›"
                    onPress={() =>
                        navigation.push(ROUTE_PATH.SETTING, {
                            type: "backup",
                        })
                    }
                />
                <Row
                    title="关于 ALmusic"
                    value={`${DeviceInfo.getVersion()} ›`}
                    onPress={() =>
                        showDialog("SimpleDialog", {
                            title: "关于 ALmusic",
                            okText: "好的",
                            content: `版本 ${DeviceInfo.getVersion()} · AL·FOLIO · 动态乐志\n本地优先 · 无账号 · AGPL-3.0`,
                        })
                    }
                />
            </Group>

            <Text style={styles.foot}>
                ALMUSIC · FOLIO — 排版、节奏与唱片
            </Text>
        </Screen>
    );
}

const styles = StyleSheet.create({
    page: { paddingBottom: 28 },
    sg: { marginHorizontal: 16, marginTop: 14 },
    sgH: {
        fontFamily: MONO_FONT,
        fontSize: 9.5,
        fontWeight: "700",
        letterSpacing: 1.4,
        color: P.red,
        paddingHorizontal: 4,
        paddingBottom: 6,
    },
    scard: {
        borderRadius: 0,
        overflow: "hidden",
        backgroundColor: P.card,
        borderWidth: 1.5,
        borderColor: P.ink,
        borderBottomWidth: 4,
    },
    srow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
        paddingHorizontal: 14,
        paddingVertical: 14,
        borderBottomWidth: 1,
        borderBottomColor: P.line,
    },
    srowTitle: { flex: 1, fontSize: 14.5, fontWeight: "600", color: P.ink },
    sv: {
        fontFamily: MONO_FONT,
        fontSize: 10.5,
        fontWeight: "700",
        color: P.red,
        textAlign: "right",
        marginLeft: 10,
    },
    foot: {
        textAlign: "center",
        marginTop: 18,
        fontSize: 8,
        letterSpacing: 1.8,
        color: P.ink3,
    },
});