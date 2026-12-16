import FastImage from "@/components/base/fastImage";
import Icon, { IIconName } from "@/components/base/icon";
import ThemeText from "@/components/base/themeText";
import { showDialog } from "@/components/dialogs/useDialog";
import { showPanel } from "@/components/panels/usePanel";
import { ImgAsset } from "@/constants/assetsConst";
import { localPluginPlatform } from "@/constants/commonConst";
import { useI18N } from "@/core/i18n";
import { modelStatusAtom, openModelSetup } from "@/core/model/modelManager";
import MusicSheet, {
    useSheetsBase,
    useStarredSheets,
} from "@/core/musicSheet";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import Theme from "@/core/theme";
import TrackPlayer from "@/core/trackPlayer";
import { checkUpdateAndShowResult } from "@/hooks/useCheckUpdate.ts";
import NativeUtils from "@/native/utils";
import rpx from "@/utils/rpx";
import htmlPx from "@/utils/htmlPx";
import { useScheduleCloseCountDown } from "@/utils/scheduleClose";
import timeformat from "@/utils/timeformat";
import { DrawerContentScrollView } from "@react-navigation/drawer";
import { useAtomValue } from "jotai";
import React, { memo } from "react";
import {
    BackHandler,
    Platform,
    Pressable,
    StyleSheet,
    View,
} from "react-native";
import DeviceInfo from "react-native-device-info";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
    SCENE_COLORS,
    SCENE_RADIUS,
    SCENE_TYPE,
} from "../sceneHome/palette";
import { neteaseAccountAtom } from "@/core/netease/session";
import {
    isNeteaseDailySheetId,
    isNeteaseSheetId,
} from "@/core/netease/cloud";

function greeting() {
    const hour = new Date().getHours();
    if (hour < 6) {
        return "夜深了";
    }
    if (hour < 12) {
        return "早上好";
    }
    if (hour < 18) {
        return "下午好";
    }
    return "晚上好";
}

function isAiDailySheetTitle(title?: string) {
    return !!title?.startsWith("AI日推 ");
}

interface IDrawerRowProps {
    icon: IIconName;
    title: string;
    value?: string;
    onPress?: () => void;
}

function DrawerRow(props: IDrawerRowProps) {
    const { icon, title, value, onPress } = props;
    return (
        <Pressable
            accessibilityRole="button"
            onPress={onPress}
            style={({ pressed }) => [
                styles.row,
                pressed ? styles.rowPressed : null,
            ]}>
            <Icon name={icon} size={rpx(32)} color={SCENE_COLORS.text3} />
            <ThemeText
                fontSize="content"
                color={SCENE_COLORS.text}
                numberOfLines={1}
                style={styles.rowTitle}>
                {title}
            </ThemeText>
            {value ? (
                <ThemeText
                    fontSize="tag"
                    color={SCENE_COLORS.text3}
                    numberOfLines={1}
                    style={styles.rowValue}>
                    {value}
                </ThemeText>
            ) : null}
        </Pressable>
    );
}

interface IPlaylistRowProps {
    title: string;
    uri?: string;
    subtitle: string;
    badge: string;
    onPress: () => void;
}

function PlaylistRow(props: IPlaylistRowProps) {
    const { title, uri, subtitle, badge, onPress } = props;
    return (
        <Pressable
            accessibilityRole="button"
            onPress={onPress}
            style={({ pressed }) => [
                styles.playlistRow,
                pressed ? styles.rowPressed : null,
            ]}>
            <FastImage
                style={styles.playlistCover}
                source={uri}
                placeholderSource={ImgAsset.albumDefault}
            />
            <View style={styles.playlistMeta}>
                <ThemeText
                    fontSize="content"
                    fontWeight="medium"
                    color={SCENE_COLORS.text}
                    numberOfLines={1}>
                    {title}
                </ThemeText>
                <ThemeText
                    fontSize="tag"
                    color={SCENE_COLORS.text3}
                    numberOfLines={1}
                    style={styles.playlistSubtitle}>
                    {subtitle}
                </ThemeText>
            </View>
            <View
                style={[
                    styles.miniTag,
                    {
                        backgroundColor:
                            badge === "收藏" || badge === "AI"
                                ? SCENE_COLORS.aiSubtle
                                : SCENE_COLORS.limeTag,
                    },
                ]}>
                <ThemeText
                    fontSize="tag"
                    color={
                        badge === "收藏" || badge === "AI"
                            ? SCENE_COLORS.ai
                            : SCENE_COLORS.lime
                    }
                    style={styles.miniTagText}>
                    {badge}
                </ThemeText>
            </View>
        </Pressable>
    );
}

function AboutContent(props: { version: string }) {
    const { version } = props;
    return (
        <View>
            <ThemeText
                fontSize="content"
                color={SCENE_COLORS.text}
                style={styles.aboutParagraph}>
                音乐不该被账号、会员和广告打断。ALmusic
                想做的事很简单：让你的歌单、你的歌和你的 AI，都安静地待在这台设备上。
            </ThemeText>
            <ThemeText
                fontSize="content"
                color={SCENE_COLORS.text2}
                style={styles.aboutParagraph}>
                不需要注册，不上传歌单，也不读取设备标识。它从一个开源项目出发，保留了插件音源、本地播放和备份，也加入了本地 AI 日推、AI
                聊天和新的场景流首页。
            </ThemeText>
            <ThemeText
                fontSize="content"
                color={SCENE_COLORS.text2}
                style={styles.aboutParagraph}>
                感谢 MusicFree
                原作者、所有插件作者和开源社区。ALmusic 遵循 AGPL-3.0
                许可；软件按原样提供，不附带任何担保。
            </ThemeText>
            <ThemeText
                fontSize="description"
                color={SCENE_COLORS.text3}
                style={styles.aboutParagraph}>
                {`当前版本 ${version} · 国内直连更新`}
            </ThemeText>
            <ThemeText
                fontSize="content"
                fontWeight="medium"
                color={SCENE_COLORS.lime}
                style={styles.aboutLastLine}>
                愿你每天都有想听的歌。
            </ThemeText>
        </View>
    );
}

function HomeDrawer(props: any) {
    Theme.useThemeRevision();
    const navigate = useNavigate();
    const { getSupportedLanguages, getLanguage, setLanguage } = useI18N();
    const allSheets = useSheetsBase();
    const starredSheets = useStarredSheets();
    const modelStatus = useAtomValue(modelStatusAtom);
    const neteaseAccount = useAtomValue(neteaseAccountAtom);
    const countDown = useScheduleCloseCountDown();
    const safeAreaInsets = useSafeAreaInsets();
    const version = DeviceInfo.getVersion();

    const closeDrawer = () => {
        props.navigation?.closeDrawer?.();
    };

    const closeThen = (action: () => void, delay = 180) => {
        closeDrawer();
        setTimeout(action, delay);
    };

    const go = (route: string, params?: any) => {
        closeThen(() => navigate(route as any, params));
    };

    const navigateToSetting = (type: string) => {
        go(ROUTE_PATH.SETTING, { type });
    };

    const openSheet = (sheet: IMusic.IMusicSheetItemBase) => {
        const isLocalSheet =
            isNeteaseSheetId(sheet.id) ||
            !(sheet.platform && sheet.platform !== localPluginPlatform);
        if (isLocalSheet) {
            go(ROUTE_PATH.LOCAL_SHEET_DETAIL, { id: sheet.id });
        } else {
            go(ROUTE_PATH.PLUGIN_SHEET_DETAIL, { sheetInfo: sheet });
        }
    };

    const showAbout = () => {
        closeThen(() => {
            showDialog("SimpleDialog", {
                title: "关于 ALmusic",
                okText: "好的",
                content: <AboutContent version={version} />,
            });
        });
    };

    const changeLanguage = () => {
        closeThen(() => {
            showDialog("RadioDialog", {
                content: getSupportedLanguages().map(item => ({
                    title: item.name,
                    value: item.locale,
                    label: item.name,
                })),
                title: "选择语言",
                onOk(value) {
                    setLanguage(value as string);
                },
                defaultSelected: getLanguage().locale,
            });
        });
    };

    const neteaseSheetCount = allSheets.filter(sheet =>
        isNeteaseSheetId(sheet.id),
    ).length;

    const modelLabel =
        modelStatus.setup === "installed"
            ? "已安装"
            : modelStatus.setup === "downloading" ||
                modelStatus.setup === "verifying"
                ? "准备中"
                : "未安装";

    const totalSheets = allSheets.length + starredSheets.length;

    return (
        <DrawerContentScrollView
            style={styles.scroll}
            contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: rpx(36) + safeAreaInsets.bottom },
            ]}>
            <View style={styles.header}>
                <View style={styles.avatar}>
                    <ThemeText
                        fontSize="title"
                        fontWeight="bold"
                        color={SCENE_COLORS.lime}>
                        AL
                    </ThemeText>
                </View>
                <View style={styles.headerInfo}>
                    <ThemeText
                        fontSize="title"
                        fontWeight="bold"
                        color={SCENE_COLORS.text}>
                        {greeting()}
                    </ThemeText>
                    <ThemeText
                        fontSize="tag"
                        color={SCENE_COLORS.text3}
                        numberOfLines={1}
                        style={styles.headerSub}>
                        {`ALmusic ${version} · 本地优先`}
                    </ThemeText>
                </View>
                <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="关闭侧边栏"
                    onPress={closeDrawer}
                    style={styles.closeButton}>
                    <Icon
                        name="x-mark"
                        size={rpx(32)}
                        color={SCENE_COLORS.text2}
                    />
                </Pressable>
            </View>

            <View style={styles.section}>
                <View style={styles.sectionHead}>
                    <ThemeText
                        fontSize="content"
                        fontWeight="bold"
                        color={SCENE_COLORS.text}>
                        全部歌单
                    </ThemeText>
                    <ThemeText
                        fontSize="tag"
                        color={SCENE_COLORS.text3}
                        style={styles.sectionCount}>
                        {`${totalSheets} 个`}
                    </ThemeText>
                    <View style={styles.sectionSpacer} />
                    <Pressable
                        onPress={() =>
                            closeThen(() => showPanel("ImportMusicSheet"))
                        }
                        style={styles.smallAction}>
                        <Icon
                            name="inbox-arrow-down"
                            size={rpx(26)}
                            color={SCENE_COLORS.text2}
                        />
                        <ThemeText
                            fontSize="tag"
                            color={SCENE_COLORS.text2}
                            style={styles.smallActionText}>
                            导入
                        </ThemeText>
                    </Pressable>
                    <Pressable
                        onPress={() =>
                            closeThen(() => showPanel("CreateMusicSheet"))
                        }
                        style={styles.smallAction}>
                        <Icon
                            name="plus"
                            size={rpx(26)}
                            color={SCENE_COLORS.text2}
                        />
                        <ThemeText
                            fontSize="tag"
                            color={SCENE_COLORS.text2}
                            style={styles.smallActionText}>
                            新建
                        </ThemeText>
                    </Pressable>
                </View>
                {allSheets.map(sheet => {
                    const isFavorite =
                        sheet.id === MusicSheet.defaultSheet.id;
                    const isDailySheet = isAiDailySheetTitle(sheet.title);
                    const isCloudSheet = isNeteaseSheetId(sheet.id);
                    const isCloudDaily = isNeteaseDailySheetId(sheet.id);
                    const isLocalSheet = !(
                        sheet.platform &&
                        sheet.platform !== localPluginPlatform
                    );
                    const kindLabel = isFavorite
                        ? "我喜欢"
                        : isCloudDaily
                            ? "网易云每日推荐"
                            : isCloudSheet
                                ? sheet.subscribed
                                    ? "网易云收藏"
                                    : "网易云创建"
                                : isDailySheet
                                    ? "AI 日推"
                                    : isLocalSheet
                                        ? "自建"
                                        : "收藏";
                    const badgeLabel = isFavorite
                        ? "喜欢"
                        : isCloudSheet
                            ? isCloudDaily
                                ? "日推"
                                : "网易云"
                            : isDailySheet
                                ? "AI"
                                : isLocalSheet
                                    ? "自建"
                                    : "收藏";
                    return (
                        <PlaylistRow
                            key={`local-${sheet.id}`}
                            title={sheet.title ?? "未命名歌单"}
                            uri={sheet.coverImg ?? sheet.artwork}
                            subtitle={`${sheet.worksNum ?? 0} 首 · ${kindLabel}`}
                            badge={badgeLabel}
                            onPress={() => openSheet(sheet)}
                        />
                    );
                })}
                {starredSheets.map(sheet => (
                    <PlaylistRow
                        key={`star-${sheet.platform}@${sheet.id}`}
                        title={sheet.title ?? "未命名歌单"}
                        uri={sheet.coverImg ?? sheet.artwork}
                        subtitle={`${sheet.worksNum ?? 0} 首 · 收藏`}
                        badge="收藏"
                        onPress={() => openSheet(sheet)}
                    />
                ))}
            </View>

            <View style={styles.section}>
                <View style={styles.sectionHead}>
                    <ThemeText
                        fontSize="content"
                        fontWeight="bold"
                        color={SCENE_COLORS.text}>
                        网易云音乐
                    </ThemeText>
                </View>
                <DrawerRow
                    icon="user"
                    title="网易云账号"
                    value={
                        neteaseAccount
                            ? `${neteaseAccount.nickname} · ${neteaseSheetCount} 个歌单`
                            : "未登录"
                    }
                    onPress={() => go(ROUTE_PATH.NETEASE_ACCOUNT)}
                />
            </View>

            <View style={styles.section}>
                <View style={styles.sectionHead}>
                    <ThemeText
                        fontSize="content"
                        fontWeight="bold"
                        color={SCENE_COLORS.text}>
                        音乐库
                    </ThemeText>
                </View>
                <DrawerRow
                    icon="folder-music-outline"
                    title="本地音乐"
                    onPress={() => go(ROUTE_PATH.LOCAL)}
                />
                <DrawerRow
                    icon="arrow-down-tray"
                    title="正在下载"
                    onPress={() => go(ROUTE_PATH.DOWNLOADING)}
                />
            </View>

            <View style={styles.section}>
                <View style={styles.sectionHead}>
                    <ThemeText
                        fontSize="content"
                        fontWeight="bold"
                        color={SCENE_COLORS.text}>
                        AI / 特色
                    </ThemeText>
                </View>
                <DrawerRow
                    icon="chat-bubble-oval-left-ellipsis"
                    title="AI 聊天"
                    value="本地 / 云端"
                    onPress={() => go(ROUTE_PATH.AI_CHAT)}
                />
                <DrawerRow
                    icon="arrow-down-tray"
                    title="本地模型"
                    value={modelLabel}
                    onPress={() => closeThen(openModelSetup)}
                />
            </View>

            <View style={styles.section}>
                <View style={styles.sectionHead}>
                    <ThemeText
                        fontSize="content"
                        fontWeight="bold"
                        color={SCENE_COLORS.text}>
                        系统 / 设置
                    </ThemeText>
                </View>
                <DrawerRow
                    icon="javascript"
                    title="插件管理"
                    onPress={() => navigateToSetting("plugin")}
                />
                <DrawerRow
                    icon="cog-8-tooth"
                    title="基本设置"
                    onPress={() => navigateToSetting("basic")}
                />
                <DrawerRow
                    icon="t-shirt-outline"
                    title="主题与外观"
                    onPress={() => navigateToSetting("theme")}
                />
                <DrawerRow
                    icon="alarm-outline"
                    title="定时关闭"
                    value={countDown ? timeformat(countDown) : "未开启"}
                    onPress={() => closeThen(() => showPanel("TimingClose"))}
                />
                <DrawerRow
                    icon="language"
                    title="语言"
                    value={getLanguage().name}
                    onPress={changeLanguage}
                />
                <DrawerRow
                    icon="circle-stack"
                    title="备份与恢复"
                    onPress={() => navigateToSetting("backup")}
                />
                {Platform.OS === "android" ? (
                    <DrawerRow
                        icon="shield-keyhole-outline"
                        title="权限管理"
                        onPress={() => go(ROUTE_PATH.PERMISSIONS)}
                    />
                ) : null}
            </View>

            <View style={styles.section}>
                <View style={styles.sectionHead}>
                    <ThemeText
                        fontSize="content"
                        fontWeight="bold"
                        color={SCENE_COLORS.text}>
                        软件
                    </ThemeText>
                </View>
                <DrawerRow
                    icon="arrow-path"
                    title="检查更新"
                    value={`v${version}`}
                    onPress={() =>
                        closeThen(() => checkUpdateAndShowResult(true))
                    }
                />
                <DrawerRow
                    icon="information-circle"
                    title="关于 ALmusic"
                    onPress={showAbout}
                />
                <DrawerRow
                    icon="home-outline"
                    title="返回桌面"
                    onPress={() => BackHandler.exitApp()}
                />
                <DrawerRow
                    icon="power-outline"
                    title="退出 App"
                    onPress={async () => {
                        await TrackPlayer.reset();
                        NativeUtils.exitApp();
                    }}
                />
            </View>
        </DrawerContentScrollView>
    );
}

export default memo(HomeDrawer, () => true);

const styles = StyleSheet.create({
    scroll: {
        flex: 1,
        backgroundColor: SCENE_COLORS.bg,
    },
    scrollContent: {
        paddingBottom: rpx(36),
    },
    header: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(20),
        paddingTop: rpx(16),
        paddingBottom: rpx(20),
    },
    avatar: {
        width: rpx(76),
        height: rpx(76),
        borderRadius: SCENE_RADIUS.full,
        backgroundColor: SCENE_COLORS.raised2,
        borderWidth: 1,
        borderColor: SCENE_COLORS.lineStrong,
        alignItems: "center",
        justifyContent: "center",
    },
    headerInfo: {
        flex: 1,
        marginLeft: rpx(14),
    },
    closeButton: {
        width: rpx(88),
        height: rpx(88),
        borderRadius: SCENE_RADIUS.full,
        backgroundColor: SCENE_COLORS.surface,
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        alignItems: "center",
        justifyContent: "center",
    },
    section: {
        marginHorizontal: rpx(16),
        marginBottom: rpx(14),
        paddingVertical: rpx(6),
        backgroundColor: SCENE_COLORS.surface,
        borderRadius: SCENE_RADIUS.md,
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        overflow: "hidden",
    },
    sectionHead: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(16),
        paddingTop: rpx(12),
        paddingBottom: rpx(8),
    },
    sectionCount: {
        marginLeft: rpx(10),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    sectionSpacer: {
        flex: 1,
    },
    smallAction: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: rpx(4),
        minHeight: htmlPx(44),
        paddingHorizontal: rpx(8),
        marginLeft: rpx(6),
    },
    smallActionText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    row: {
        height: rpx(88),
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(16),
    },
    rowPressed: {
        backgroundColor: SCENE_COLORS.raised2,
    },
    rowTitle: {
        flex: 1,
        marginLeft: rpx(14),
    },
    rowValue: {
        maxWidth: rpx(220),
        marginLeft: rpx(12),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    playlistRow: {
        minHeight: rpx(96),
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: rpx(16),
        paddingVertical: rpx(8),
    },
    playlistCover: {
        width: rpx(64),
        height: rpx(64),
        borderRadius: SCENE_RADIUS.sm,
        backgroundColor: SCENE_COLORS.raised2,
    },
    playlistMeta: {
        flex: 1,
        marginLeft: rpx(14),
        marginRight: rpx(10),
    },
    playlistSubtitle: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    headerSub: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    miniTag: {
        paddingHorizontal: rpx(10),
        paddingVertical: rpx(4),
        borderRadius: SCENE_RADIUS.full,
    },
    miniTagText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    aboutParagraph: {
        lineHeight: rpx(40),
        marginBottom: rpx(14),
    },
    aboutLastLine: {
        marginTop: rpx(4),
    },
});
