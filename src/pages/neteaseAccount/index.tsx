import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    TextInput,
    View,
} from "react-native";
import { getDefaultStore, useAtomValue } from "jotai";
import { useNavigation } from "@react-navigation/native";
import qrcode from "qrcode-generator";
import Svg, { Path, Rect } from "react-native-svg";
import Clipboard from "@react-native-clipboard/clipboard";
import FastImage from "@/components/base/fastImage";
import Icon from "@/components/base/icon";
import StatusBar from "@/components/base/statusBar";
import ThemeText from "@/components/base/themeText";
import VerticalSafeAreaView from "@/components/base/verticalSafeAreaView";
import MusicBar from "@/components/musicBar";
import globalStyle from "@/constants/globalStyle";
import { ImgAsset } from "@/constants/assetsConst";
import { ROUTE_PATH, useNavigate } from "@/core/router";
import {
    createNeteaseQrKey,
    INeteaseUserPlaylist,
    IQrLoginStart,
    loginWithNeteaseCookie,
    pollNeteaseQr,
} from "@/core/netease/api";
import {
    hasNeteaseCookie,
    neteaseAccountAtom,
} from "@/core/netease/session";
import {
    NETEASE_DAILY_SHEET_ID,
    neteasePlaylistSheetId,
    loadNeteaseCloud,
    clearNeteaseTracksCache,
    neteaseCloudListAtom,
} from "@/core/netease/cloud";
import {
    logoutNetease,
    resetNeteaseDailyState,
} from "@/core/netease/state";
import {
    SCENE_COLORS,
    SCENE_PRESS_OPACITY,
    SCENE_RADIUS,
    SCENE_TYPE,
} from "@/pages/home/components/sceneHome/palette";
import htmlPx from "@/utils/htmlPx";

const POLL_INTERVAL = 2000;

type QrPhase =
    | "idle"
    | "loading"
    | "shown"
    | "scanned"
    | "verifying"
    | "expired";

function QrCode({ value, size = 190 }: { value: string; size?: number }) {
    const { path, count } = useMemo(() => {
        const qr = qrcode(0, "M");
        qr.addData(value);
        qr.make();
        const n = qr.getModuleCount();
        let d = "";
        for (let r = 0; r < n; r++) {
            for (let c = 0; c < n; c++) {
                if (qr.isDark(r, c)) {
                    d += `M${c} ${r}h1v1h-1z`;
                }
            }
        }
        return { path: d, count: n };
    }, [value]);

    return (
        <View style={styles.qrBox}>
            <Svg width={size} height={size} viewBox={`0 0 ${count} ${count}`}>
                <Rect width={count} height={count} fill="#FFFFFF" />
                <Path d={path} fill="#111111" />
            </Svg>
        </View>
    );
}

function PlaylistRow({
    item,
    onPress,
}: {
    item: INeteaseUserPlaylist;
    onPress: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={`网易云歌单 ${item.title}`}
            onPress={onPress}
            style={({ pressed }) => [
                styles.playlistRow,
                pressed && styles.pressed,
            ]}>
            <FastImage
                style={styles.playlistCover}
                source={item.coverImg}
                placeholderSource={ImgAsset.albumDefault}
            />
            <View style={styles.playlistMeta}>
                <ThemeText
                    color={SCENE_COLORS.text}
                    fontWeight="semibold"
                    numberOfLines={1}
                    style={styles.playlistTitle}>
                    {item.title}
                </ThemeText>
                <ThemeText
                    color={SCENE_COLORS.text3}
                    numberOfLines={1}
                    style={styles.playlistSub}>
                    {`${item.worksNum} 首 · ${item.subscribed ? "收藏" : "创建"}${
                        item.creator ? ` · ${item.creator}` : ""
                    }`}
                </ThemeText>
            </View>
            <Icon
                name="arrow-right-end-on-rectangle"
                size={htmlPx(15)}
                color={SCENE_COLORS.text3}
            />
        </Pressable>
    );
}

export default function NeteaseAccount() {
    const navigation = useNavigation<any>();
    const navigate = useNavigate();
    const account = useAtomValue(neteaseAccountAtom);

    // QR 登录状态
    const [qr, setQr] = useState<IQrLoginStart | null>(null);
    const [qrPhase, setQrPhase] = useState<QrPhase>("idle");
    const [qrMessage, setQrMessage] = useState("");
    const [verifyUrl, setVerifyUrl] = useState("");
    const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const pollGenRef = useRef(0);

    // Cookie 登录状态
    const [cookieText, setCookieText] = useState("");
    const [cookieBusy, setCookieBusy] = useState(false);
    const [cookieMessage, setCookieMessage] = useState("");

    // 我的网易云歌单
    const [playlists, setPlaylists] = useState<INeteaseUserPlaylist[]>([]);
    const [plState, setPlState] = useState<
        "idle" | "loading" | "done" | "error"
    >("idle");
    const [plMessage, setPlMessage] = useState("");

    const stopPolling = useCallback(() => {
        pollGenRef.current += 1;
        if (pollTimerRef.current) {
            clearTimeout(pollTimerRef.current);
            pollTimerRef.current = null;
        }
    }, []);

    useEffect(() => stopPolling, [stopPolling]);

    const onLoggedIn = useCallback(() => {
        stopPolling();
        setQr(null);
        setQrPhase("idle");
        setQrMessage("");
        setVerifyUrl("");
        resetNeteaseDailyState();
        loadNeteaseCloud(true).catch(() => {});
    }, [stopPolling]);

    const startQr = useCallback(async () => {
        stopPolling();
        const gen = ++pollGenRef.current;
        setQrPhase("loading");
        setQrMessage("");
        setVerifyUrl("");
        try {
            const start = await createNeteaseQrKey();
            if (gen !== pollGenRef.current) {
                return;
            }
            setQr(start);
            setQrPhase("shown");

            const poll = async () => {
                if (gen !== pollGenRef.current) {
                    return;
                }
                try {
                    const res = await pollNeteaseQr(start.key, start.flow);
                    if (gen !== pollGenRef.current) {
                        return;
                    }
                    if (res.code === 800) {
                        setQrPhase("expired");
                        setQrMessage("二维码已过期，请点击重新生成");
                        return;
                    }
                    if (res.code === 802) {
                        setQrPhase("scanned");
                        setQrMessage("已扫码，请在手机上确认登录");
                    } else if (res.code === 801) {
                        setQrPhase("shown");
                        setQrMessage("");
                    } else if (res.code === 8821) {
                        setQrPhase("verifying");
                        setQrMessage(
                            res.message || "需要行为安全验证，请用网易云 App 扫码完成验证",
                        );
                        if (res.verify?.url) {
                            setVerifyUrl(res.verify.url);
                        }
                    } else if (res.code === 803) {
                        setQrPhase("idle");
                        setQrMessage("登录成功");
                        onLoggedIn();
                        return;
                    }
                    pollTimerRef.current = setTimeout(poll, POLL_INTERVAL);
                } catch {
                    if (gen !== pollGenRef.current) {
                        return;
                    }
                    setQrMessage("网络波动，正在重试…");
                    pollTimerRef.current = setTimeout(poll, POLL_INTERVAL);
                }
            };
            pollTimerRef.current = setTimeout(poll, POLL_INTERVAL);
        } catch (e: any) {
            if (gen !== pollGenRef.current) {
                return;
            }
            setQrPhase("idle");
            setQrMessage(e?.message || "生成二维码失败，请重试");
        }
    }, [onLoggedIn, stopPolling]);

    const loadPlaylists = useCallback(async () => {
        if (!hasNeteaseCookie()) {
            return;
        }
        setPlState("loading");
        setPlMessage("");
        // 刷新时清掉已打开歌单的曲目缓存，并同步首页/歌单列表的云端歌单
        clearNeteaseTracksCache();
        await loadNeteaseCloud(true);
        const status = getDefaultStore().get(neteaseCloudListAtom);
        setPlaylists(status.playlists);
        if (
            !status.playlists.length &&
            (status.state === "error" || status.state === "need-login")
        ) {
            setPlState("error");
            setPlMessage(status.error || "歌单加载失败");
        } else {
            setPlState("done");
        }
    }, []);

    useEffect(() => {
        if (account) {
            loadPlaylists();
        } else {
            setPlaylists([]);
            setPlState("idle");
        }
    }, [account, loadPlaylists]);

    const pasteCookie = async () => {
        try {
            const text = await Clipboard.getString();
            if (text) {
                setCookieText(text.trim());
                setCookieMessage("");
            } else {
                setCookieMessage("剪贴板为空");
            }
        } catch {
            setCookieMessage("无法读取剪贴板");
        }
    };

    const submitCookie = async () => {
        if (cookieBusy) {
            return;
        }
        setCookieBusy(true);
        setCookieMessage("");
        try {
            await loginWithNeteaseCookie(cookieText);
            setCookieText("");
            onLoggedIn();
        } catch (e: any) {
            setCookieMessage(e?.message || "登录失败");
        } finally {
            setCookieBusy(false);
        }
    };

    const confirmLogout = () => {
        Alert.alert(
            "退出网易云账号",
            "退出后每日推荐与「我的网易云歌单」将不可用；歌曲播放取链不受影响。",
            [
                { text: "取消", style: "cancel" },
                {
                    text: "退出",
                    style: "destructive",
                    onPress: () => {
                        stopPolling();
                        logoutNetease();
                        setPlaylists([]);
                        setPlState("idle");
                    },
                },
            ],
        );
    };

    const openPlaylist = (item: INeteaseUserPlaylist) => {
        navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
            id: neteasePlaylistSheetId(item.id),
        });
    };

    return (
        <VerticalSafeAreaView
            style={[globalStyle.fwflex1, styles.page]}>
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
                        网易云账号
                    </ThemeText>
                </View>
                <View style={styles.glassBtnSpacer} />
            </View>

            <ScrollView
                style={globalStyle.flex1}
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}>
                {account ? (
                    <>
                        <View style={styles.accountCard}>
                            <FastImage
                                style={styles.avatar}
                                source={account.avatar}
                                placeholderSource={ImgAsset.albumDefault}
                            />
                            <View style={styles.accountInfo}>
                                <ThemeText
                                    color={SCENE_COLORS.text}
                                    fontWeight="semibold"
                                    numberOfLines={1}
                                    style={styles.accountName}>
                                    {account.nickname}
                                </ThemeText>
                                <ThemeText
                                    color={SCENE_COLORS.text3}
                                    numberOfLines={1}
                                    style={styles.accountSub}>
                                    {`UID ${account.uid} · 已登录`}
                                </ThemeText>
                            </View>
                        </View>

                        <ThemeText
                            color={SCENE_COLORS.text3}
                            style={styles.sectionNote}>
                            登录仅用于同步账号数据；每日推荐和我的网易云歌单会自动出现在首页与「我的歌单」里，和本地歌单一样直接打开播放。取链与是否登录无关，非会员同样走匿名官方 + 备源。
                        </ThemeText>

                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="打开网易云每日推荐"
                            onPress={() =>
                                navigate(ROUTE_PATH.LOCAL_SHEET_DETAIL, {
                                    id: NETEASE_DAILY_SHEET_ID,
                                })
                            }
                            style={({ pressed }) => [
                                styles.primaryCard,
                                pressed && styles.pressed,
                            ]}>
                            <View style={styles.primaryIcon}>
                                <Icon
                                    name="motion-play"
                                    size={htmlPx(18)}
                                    color={SCENE_COLORS.limeInk}
                                />
                            </View>
                            <View style={styles.primaryCopy}>
                                <ThemeText
                                    color={SCENE_COLORS.text}
                                    fontWeight="semibold"
                                    style={styles.primaryTitle}>
                                    每日推荐
                                </ThemeText>
                                <ThemeText
                                    color={SCENE_COLORS.text3}
                                    style={styles.primarySub}>
                                    每天 30 首，已并入「我的歌单」，可直接播放
                                </ThemeText>
                            </View>
                            <Icon
                                name="arrow-right-end-on-rectangle"
                                size={htmlPx(15)}
                                color={SCENE_COLORS.text3}
                            />
                        </Pressable>

                        <View style={styles.sectionHead}>
                            <ThemeText
                                color={SCENE_COLORS.text}
                                fontWeight="semibold"
                                style={styles.sectionTitle}>
                                我的网易云歌单
                            </ThemeText>
                            <ThemeText
                                color={SCENE_COLORS.text3}
                                style={styles.sectionCount}>
                                已并入「我的歌单」
                            </ThemeText>
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel="刷新歌单"
                                onPress={loadPlaylists}
                                style={({ pressed }) => [
                                    styles.refreshBtn,
                                    pressed && styles.pressed,
                                ]}>
                                <Icon
                                    name="arrow-path"
                                    size={htmlPx(12)}
                                    color={SCENE_COLORS.text3}
                                />
                                <ThemeText
                                    color={SCENE_COLORS.text3}
                                    style={styles.refreshText}>
                                    刷新
                                </ThemeText>
                            </Pressable>
                        </View>

                        <View style={styles.listCard}>
                            {plState === "loading" ? (
                                <View style={styles.stateRow}>
                                    <ActivityIndicator
                                        size="small"
                                        color={SCENE_COLORS.lime}
                                    />
                                    <ThemeText
                                        color={SCENE_COLORS.text3}
                                        style={styles.stateText}>
                                        正在读取歌单…
                                    </ThemeText>
                                </View>
                            ) : plState === "error" ? (
                                <View style={styles.stateRow}>
                                    <ThemeText
                                        color={SCENE_COLORS.danger}
                                        style={styles.stateText}>
                                        {plMessage || "歌单加载失败"}
                                    </ThemeText>
                                </View>
                            ) : playlists.length ? (
                                playlists.map(item => (
                                    <PlaylistRow
                                        key={item.id}
                                        item={item}
                                        onPress={() => openPlaylist(item)}
                                    />
                                ))
                            ) : plState === "done" ? (
                                <View style={styles.stateRow}>
                                    <ThemeText
                                        color={SCENE_COLORS.text3}
                                        style={styles.stateText}>
                                        这个账号还没有歌单
                                    </ThemeText>
                                </View>
                            ) : null}
                        </View>

                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="退出网易云账号"
                            onPress={confirmLogout}
                            style={({ pressed }) => [
                                styles.logoutBtn,
                                pressed && styles.pressed,
                            ]}>
                            <Icon
                                name="power-outline"
                                size={htmlPx(14)}
                                color={SCENE_COLORS.danger}
                            />
                            <ThemeText
                                color={SCENE_COLORS.danger}
                                fontWeight="medium"
                                style={styles.logoutText}>
                                退出网易云账号
                            </ThemeText>
                        </Pressable>
                    </>
                ) : (
                    <>
                        <View style={styles.card}>
                            <ThemeText
                                color={SCENE_COLORS.text}
                                fontWeight="semibold"
                                style={styles.cardTitle}>
                                扫码登录
                            </ThemeText>
                            <ThemeText
                                color={SCENE_COLORS.text3}
                                style={styles.cardNote}>
                                打开手机网易云音乐 App，扫一扫下面的二维码并确认登录。
                            </ThemeText>
                            {qr && qrPhase !== "expired" ? (
                                <View style={styles.qrArea}>
                                    <QrCode value={qr.url} />
                                    {qrPhase === "verifying" && verifyUrl ? (
                                        <>
                                            <ThemeText
                                                color={SCENE_COLORS.text2}
                                                style={styles.qrMsg}>
                                                    安全验证：用网易云 App 扫这一张
                                            </ThemeText>
                                            <QrCode
                                                value={verifyUrl}
                                                size={160}
                                            />
                                        </>
                                    ) : (
                                        <ThemeText
                                            color={
                                                qrPhase === "scanned"
                                                    ? SCENE_COLORS.lime
                                                    : SCENE_COLORS.text2
                                            }
                                            style={styles.qrMsg}>
                                            {qrPhase === "scanned"
                                                ? "已扫码，请在手机上确认登录"
                                                : "等待扫码…"}
                                        </ThemeText>
                                    )}
                                </View>
                            ) : qrPhase === "loading" ? (
                                <View style={styles.qrPlaceholder}>
                                    <ActivityIndicator
                                        color={SCENE_COLORS.lime}
                                    />
                                    <ThemeText
                                        color={SCENE_COLORS.text3}
                                        style={styles.qrMsg}>
                                        正在生成二维码…
                                    </ThemeText>
                                </View>
                            ) : (
                                <View style={styles.qrPlaceholder}>
                                    <ThemeText
                                        color={SCENE_COLORS.text3}
                                        style={styles.qrMsg}>
                                        {qrPhase === "expired"
                                            ? qrMessage
                                            : "点击下方按钮获取登录二维码"}
                                    </ThemeText>
                                </View>
                            )}
                            {qrMessage && qrPhase !== "expired" ? (
                                <ThemeText
                                    color={SCENE_COLORS.danger}
                                    style={styles.qrError}>
                                    {qrMessage}
                                </ThemeText>
                            ) : null}
                            <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={
                                    qr ? "重新生成二维码" : "生成登录二维码"
                                }
                                onPress={startQr}
                                disabled={qrPhase === "loading"}
                                style={({ pressed }) => [
                                    styles.primaryBtn,
                                    qrPhase === "loading" &&
                                        styles.btnDisabled,
                                    pressed && styles.pressed,
                                ]}>
                                <ThemeText
                                    color={SCENE_COLORS.limeInk}
                                    fontWeight="semibold"
                                    style={styles.primaryBtnText}>
                                    {qr ? "重新生成二维码" : "生成登录二维码"}
                                </ThemeText>
                            </Pressable>
                        </View>

                        <View style={styles.card}>
                            <ThemeText
                                color={SCENE_COLORS.text}
                                fontWeight="semibold"
                                style={styles.cardTitle}>
                                手动粘贴 Cookie
                            </ThemeText>
                            <ThemeText
                                color={SCENE_COLORS.text3}
                                style={styles.cardNote}>
                                在浏览器登录 music.163.com 后，从开发者工具任意请求的请求头里复制 Cookie（需包含 MUSIC_U=）。
                            </ThemeText>
                            <TextInput
                                style={styles.input}
                                value={cookieText}
                                onChangeText={setCookieText}
                                placeholder="MUSIC_U=…; __csrf=…"
                                placeholderTextColor={SCENE_COLORS.text3}
                                multiline
                                autoCapitalize="none"
                                autoCorrect={false}
                                textAlignVertical="top"
                                selectionColor={SCENE_COLORS.lime}
                            />
                            <View style={styles.cookieActions}>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="从剪贴板粘贴"
                                    onPress={pasteCookie}
                                    style={({ pressed }) => [
                                        styles.secondaryBtn,
                                        pressed && styles.pressed,
                                    ]}>
                                    <ThemeText
                                        color={SCENE_COLORS.text}
                                        fontWeight="medium"
                                        style={styles.secondaryBtnText}>
                                        粘贴
                                    </ThemeText>
                                </Pressable>
                                <Pressable
                                    accessibilityRole="button"
                                    accessibilityLabel="使用 Cookie 登录"
                                    onPress={submitCookie}
                                    disabled={
                                        cookieBusy || !cookieText.trim()
                                    }
                                    style={({ pressed }) => [
                                        styles.primaryBtn,
                                        styles.cookieSubmit,
                                        (cookieBusy ||
                                            !cookieText.trim()) &&
                                            styles.btnDisabled,
                                        pressed && styles.pressed,
                                    ]}>
                                    {cookieBusy ? (
                                        <ActivityIndicator
                                            size="small"
                                            color={SCENE_COLORS.limeInk}
                                        />
                                    ) : (
                                        <ThemeText
                                            color={SCENE_COLORS.limeInk}
                                            fontWeight="semibold"
                                            style={styles.primaryBtnText}>
                                            登录
                                        </ThemeText>
                                    )}
                                </Pressable>
                            </View>
                            {cookieMessage ? (
                                <ThemeText
                                    color={SCENE_COLORS.danger}
                                    style={styles.qrError}>
                                    {cookieMessage}
                                </ThemeText>
                            ) : null}
                        </View>

                        <ThemeText
                            color={SCENE_COLORS.text3}
                            style={styles.sectionNote}>
                            登录只用于每日推荐和我的歌单；不登录也可以正常播放，音质与是否登录无关。
                        </ThemeText>
                    </>
                )}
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
    glassBtnSpacer: {
        width: htmlPx(40),
        height: htmlPx(40),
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
        paddingHorizontal: htmlPx(18),
        paddingTop: htmlPx(6),
        paddingBottom: htmlPx(36),
    },
    pressed: {
        opacity: SCENE_PRESS_OPACITY,
    },
    accountCard: {
        flexDirection: "row",
        alignItems: "center",
        padding: htmlPx(14),
        borderRadius: SCENE_RADIUS.md,
        backgroundColor: SCENE_COLORS.surface,
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
    },
    avatar: {
        width: htmlPx(52),
        height: htmlPx(52),
        borderRadius: htmlPx(26),
        backgroundColor: SCENE_COLORS.raised2,
    },
    accountInfo: {
        flex: 1,
        marginLeft: htmlPx(12),
    },
    accountName: {
        fontSize: htmlPx(16),
    },
    accountSub: {
        marginTop: htmlPx(3),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    sectionNote: {
        marginTop: htmlPx(12),
        fontSize: htmlPx(SCENE_TYPE.caption),
        lineHeight: htmlPx(18),
    },
    primaryCard: {
        marginTop: htmlPx(14),
        flexDirection: "row",
        alignItems: "center",
        padding: htmlPx(14),
        borderRadius: SCENE_RADIUS.md,
        backgroundColor: SCENE_COLORS.surface,
        borderWidth: 1,
        borderColor: SCENE_COLORS.lineStrong,
    },
    primaryIcon: {
        width: htmlPx(38),
        height: htmlPx(38),
        borderRadius: htmlPx(19),
        backgroundColor: SCENE_COLORS.lime,
        alignItems: "center",
        justifyContent: "center",
    },
    primaryCopy: {
        flex: 1,
        marginLeft: htmlPx(12),
        marginRight: htmlPx(8),
    },
    primaryTitle: {
        fontSize: htmlPx(15),
    },
    primarySub: {
        marginTop: htmlPx(3),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    sectionHead: {
        marginTop: htmlPx(20),
        marginBottom: htmlPx(8),
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "space-between",
    },
    sectionTitle: {
        fontSize: htmlPx(15),
    },
    sectionCount: {
        marginLeft: htmlPx(8),
        fontSize: htmlPx(SCENE_TYPE.caption),
        flex: 1,
    },
    refreshBtn: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(4),
        minHeight: htmlPx(36),
        paddingHorizontal: htmlPx(6),
    },
    refreshText: {
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    listCard: {
        borderRadius: SCENE_RADIUS.md,
        backgroundColor: SCENE_COLORS.surface,
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
        overflow: "hidden",
    },
    stateRow: {
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: htmlPx(8),
        paddingVertical: htmlPx(18),
        paddingHorizontal: htmlPx(14),
    },
    stateText: {
        fontSize: htmlPx(SCENE_TYPE.small),
        lineHeight: htmlPx(18),
    },
    playlistRow: {
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: htmlPx(12),
        paddingVertical: htmlPx(10),
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: SCENE_COLORS.line,
    },
    playlistCover: {
        width: htmlPx(44),
        height: htmlPx(44),
        borderRadius: htmlPx(10),
        backgroundColor: SCENE_COLORS.raised2,
    },
    playlistMeta: {
        flex: 1,
        marginLeft: htmlPx(12),
        marginRight: htmlPx(8),
    },
    playlistTitle: {
        fontSize: htmlPx(13),
    },
    playlistSub: {
        marginTop: htmlPx(3),
        fontSize: htmlPx(SCENE_TYPE.caption),
    },
    logoutBtn: {
        marginTop: htmlPx(22),
        alignSelf: "center",
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(6),
        minHeight: htmlPx(44),
        paddingHorizontal: htmlPx(16),
        borderRadius: SCENE_RADIUS.full,
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
    },
    logoutText: {
        fontSize: htmlPx(SCENE_TYPE.small),
    },
    card: {
        marginBottom: htmlPx(14),
        padding: htmlPx(16),
        borderRadius: SCENE_RADIUS.md,
        backgroundColor: SCENE_COLORS.surface,
        borderWidth: 1,
        borderColor: SCENE_COLORS.line,
    },
    cardTitle: {
        fontSize: htmlPx(16),
    },
    cardNote: {
        marginTop: htmlPx(6),
        fontSize: htmlPx(SCENE_TYPE.caption),
        lineHeight: htmlPx(18),
    },
    qrArea: {
        marginTop: htmlPx(14),
        alignItems: "center",
        gap: htmlPx(10),
    },
    qrBox: {
        padding: htmlPx(10),
        borderRadius: htmlPx(12),
        backgroundColor: "#FFFFFF",
    },
    qrPlaceholder: {
        marginTop: htmlPx(14),
        minHeight: htmlPx(170),
        borderRadius: htmlPx(12),
        borderWidth: 1,
        borderStyle: "dashed",
        borderColor: SCENE_COLORS.lineStrong,
        alignItems: "center",
        justifyContent: "center",
        gap: htmlPx(8),
        padding: htmlPx(14),
    },
    qrMsg: {
        fontSize: htmlPx(SCENE_TYPE.caption),
        textAlign: "center",
    },
    qrError: {
        marginTop: htmlPx(10),
        fontSize: htmlPx(SCENE_TYPE.caption),
        lineHeight: htmlPx(18),
        textAlign: "center",
    },
    primaryBtn: {
        marginTop: htmlPx(14),
        height: htmlPx(46),
        borderRadius: SCENE_RADIUS.full,
        backgroundColor: SCENE_COLORS.lime,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: htmlPx(18),
    },
    primaryBtnText: {
        fontSize: htmlPx(14),
    },
    btnDisabled: {
        opacity: 0.45,
    },
    input: {
        marginTop: htmlPx(12),
        minHeight: htmlPx(92),
        maxHeight: htmlPx(150),
        borderRadius: htmlPx(12),
        borderWidth: 1,
        borderColor: SCENE_COLORS.lineStrong,
        backgroundColor: SCENE_COLORS.bg,
        color: SCENE_COLORS.text,
        paddingHorizontal: htmlPx(12),
        paddingVertical: htmlPx(10),
        fontSize: htmlPx(SCENE_TYPE.small),
        lineHeight: htmlPx(18),
    },
    cookieActions: {
        flexDirection: "row",
        alignItems: "center",
        gap: htmlPx(10),
    },
    secondaryBtn: {
        marginTop: htmlPx(14),
        height: htmlPx(46),
        borderRadius: SCENE_RADIUS.full,
        borderWidth: 1,
        borderColor: SCENE_COLORS.lineStrong,
        backgroundColor: SCENE_COLORS.raised,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: htmlPx(22),
    },
    secondaryBtnText: {
        fontSize: htmlPx(14),
    },
    cookieSubmit: {
        flex: 1,
    },
});