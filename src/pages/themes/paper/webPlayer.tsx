import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    Animated,
    Easing,
    Image,
    StyleSheet,
    Text,
    useWindowDimensions,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import LinearGradient from "react-native-linear-gradient";
import AppStatusBar from "@/components/base/statusBar";
import { Cover, R } from "@/pages/themes/paper/components";
import { IPlayerHeroRect, takePlayerHeroOrigin } from "@/pages/themes/shared/player/playerHero";
import { usePlayerController } from "@/pages/themes/shared/player/usePlayerController";
import {
    PaperPlayerStatePayload,
    parsePaperPlayerMessage,
} from "./playerBridge";
import PaperLyricsPanel from "./LyricsPanel";

const PREHIDE_JS = `
(function () {
    var style = document.createElement("style");
    style.id = "almusic-prehide";
    style.textContent = [
        "html,body{margin:0!important;padding:0!important;background:#000!important;overflow:hidden!important;}",
        "body > *{display:none!important;}",
        "#almusic-host{display:block!important;}",
    ].join("");
    document.documentElement.appendChild(style);
})();
true;
`;

const PLAYER_JS = `
(function () {
    if (window.__almusicReady) return;
    window.__almusicReady = true;
    var style = document.createElement("style");
    style.innerHTML = [
        "html,body{margin:0!important;padding:0!important;background:#000!important;overflow:hidden!important;}",
        "body > *:not(style):not(#almusic-host){display:none!important;}",
        "#almusic-host{position:fixed;inset:0;background:#000;overflow:hidden;}",
        ".almusic-asleep *,.almusic-asleep *::before,.almusic-asleep *::after{animation-play-state:paused!important;}",
        ".player-skin .statusbar,.player-skin .punch{display:none!important;}",
        ".player-skin .immerse-head .head-group .glass-btn:first-child{display:none!important;}",
        ".player-skin .quick-action:last-child{display:none!important;}",
        ".player-skin .immerse-bg .cover{filter:blur(20px) saturate(1.15)!important;opacity:.55!important;}",
        ".player-skin .glass-btn{backdrop-filter:none!important;background:rgba(33,26,18,.72)!important;}",
        ".player-skin .lyric-badge{backdrop-filter:none!important;}",
        ".player-skin .final-sheet{backdrop-filter:none!important;}",
        ".player-skin .tt-record{will-change:transform;}",
        ".player-skin .sheet-progress{touch-action:none!important;cursor:pointer;}",
        ".player-skin{contain:layout paint style;}",
        "@font-face{font-family:'NotoSerifSC';src:url('file:///android_asset/fonts/NotoSerifSC.ttf');}",
        ".phone{--serif:'NotoSerifSC',Georgia,serif!important;}",
        "*{-webkit-tap-highlight-color:transparent!important;-webkit-touch-callout:none!important;}",
        "button,a,[role=button]{outline:none!important;}",
        "*:focus,*:active{outline:none!important;}",
    ].join("");
    document.head.appendChild(style);
    var phone = document.querySelector(".phone.player-skin:not(.booth-skin)");
    if (!phone) return;
    var host = document.createElement("div");
    host.id = "almusic-host";
    document.body.appendChild(host);
    host.appendChild(phone);
    phone.style.position = "absolute";
    phone.style.left = "50%";
    phone.style.top = "50%";
    phone.style.margin = "0";
    phone.style.borderRadius = "0";
    phone.style.boxShadow = "none";
    phone.style.border = "0";
    phone.style.transformOrigin = "center center";
    function fit() {
        var scale = window.innerWidth / 390;
        var designHeight = window.innerHeight / scale;
        phone.style.height = designHeight + "px";
        phone.style.transform =
            "translate(-50%,-50%) scale(" + scale + ")";
    }
    function notifyHeroTarget() {
        var record =
            phone.querySelector(".tt-record") ||
            phone.querySelector(".final-cover");
        if (!record) return;
        var rect = record.getBoundingClientRect();
        post("heroTarget", {
            x: rect.left,
            y: rect.top,
            width: rect.width,
            height: rect.height,
        });
    }
    fit();
    setTimeout(notifyHeroTarget, 30);
    window.addEventListener("resize", function () {
        fit();
        notifyHeroTarget();
    });

    function post(type, payload) {
        if (window.ReactNativeWebView) {
            var message = { type: type };
            if (payload) {
                Object.keys(payload).forEach(function (key) {
                    message[key] = payload[key];
                });
            }
            window.ReactNativeWebView.postMessage(JSON.stringify(message));
        }
    }
    function bind(el, type) {
        if (!el) return;
        el.addEventListener("click", function (event) {
            event.preventDefault();
            event.stopPropagation();
            post(type);
        });
    }

    var headButtons = phone.querySelectorAll(".immerse-head .glass-btn");
    bind(headButtons[0], "close");
    bind(headButtons[2], "more");
    bind(phone.querySelector(".play-main"), "toggle");
    var controls = phone.querySelectorAll(".sheet-controls .ctl");
    bind(controls[0], "repeat");
    bind(controls[1], "prev");
    bind(controls[2], "next");
    bind(controls[3], "queue");
    var quickTypes = ["fav", "quality", "download", "rate", "lyrics", "more"];
    phone.querySelectorAll(".quick-action").forEach(function (el, index) {
        bind(el, quickTypes[index] || "more");
    });
    var bar = phone.querySelector(".sheet-progress .bar");
    var progressHit = phone.querySelector(".sheet-progress");
    var progressDragging = false;
    if (bar && progressHit) {
        var ratioOf = function (clientX) {
            var rect = bar.getBoundingClientRect();
            if (!rect.width) return 0;
            return Math.max(
                0,
                Math.min(1, (clientX - rect.left) / rect.width),
            );
        };
        var paintProgress = function (ratio) {
            var fill = bar.querySelector("i");
            if (fill) fill.style.width = ratio * 100 + "%";
            var thumb = phone.querySelector(".sheet-progress .thumb");
            if (thumb) thumb.style.left = ratio * 100 + "%";
        };
        progressHit.addEventListener("pointerdown", function (event) {
            progressDragging = true;
            if (progressHit.setPointerCapture && event.pointerId != null) {
                try {
                    progressHit.setPointerCapture(event.pointerId);
                } catch (e) {}
            }
            paintProgress(ratioOf(event.clientX));
            event.preventDefault();
            event.stopPropagation();
        });
        progressHit.addEventListener("pointermove", function (event) {
            if (!progressDragging) return;
            paintProgress(ratioOf(event.clientX));
            event.preventDefault();
            event.stopPropagation();
        });
        progressHit.addEventListener("pointerup", function (event) {
            if (!progressDragging) return;
            progressDragging = false;
            var ratio = ratioOf(event.clientX);
            paintProgress(ratio);
            post("seek", { ratio: ratio });
            event.preventDefault();
            event.stopPropagation();
        });
        progressHit.addEventListener("pointercancel", function (event) {
            if (!progressDragging) return;
            progressDragging = false;
            event.preventDefault();
        });
        // 兼容没有 Pointer Events 的 WebView：点击仍可 seek
        progressHit.addEventListener("click", function (event) {
            event.preventDefault();
            event.stopPropagation();
            post("seek", { ratio: ratioOf(event.clientX) });
        });
    }

    function setState(el, text) {
        if (!el) return;
        var state = el.querySelector(".state");
        if (state) state.textContent = text;
    }
    function setOn(el, on) {
        if (!el) return;
        el.classList.toggle("on", !!on);
    }

    window.__almusicUpdate = function (data) {
        document.documentElement.classList.toggle(
            "almusic-asleep",
            !!data.hidden,
        );
        var title = phone.querySelector(".final-track h2");
        var artist = phone.querySelector(".final-track p");
        var times = phone.querySelectorAll(".times span");
        var progressBar = phone.querySelector(".sheet-progress .bar");
        var thumb = phone.querySelector(".sheet-progress .thumb");
        var sleeveCover = phone.querySelector(".tt-sleeve .cover");
        var playMain = phone.querySelector(".play-main");
        var quick = phone.querySelectorAll(".quick-action");
        if (title) title.textContent = data.title || "";
        if (artist) artist.textContent = data.artist || "";
        if (times[0]) times[0].textContent = data.position || "0:00";
        if (times[1]) times[1].textContent = data.duration || "0:00";
        if (progressBar && !progressDragging) {
            var fill = progressBar.querySelector("i");
            if (fill) fill.style.width = (data.percent || 0) + "%";
        }
        if (thumb && !progressDragging) thumb.style.left = (data.percent || 0) + "%";
        if (
            sleeveCover &&
            data.artwork &&
            sleeveCover.getAttribute("data-art-url") !== data.artwork
        ) {
            sleeveCover.setAttribute("data-art-url", data.artwork);
            sleeveCover.style.backgroundImage = 'url("' + data.artwork + '")';
            sleeveCover.style.backgroundSize = "cover";
            sleeveCover.style.backgroundPosition = "center";
        }
        if (playMain) {
            var use = playMain.querySelector("use");
            if (use) {
                use.setAttribute(
                    "href",
                    data.paused ? "#i-play" : "#i-pause",
                );
            }
        }
        var record = phone.querySelector(".tt-record");
        if (record) {
            record.style.animationPlayState =
                data.paused || data.hidden ? "paused" : "running";
        }
        if (quick[0]) {
            setOn(quick[0], data.favorite);
            setState(quick[0], data.favorite ? "已收藏" : "收藏");
        }
        if (quick[1]) setState(quick[1], data.qualityLabel || "标准");
        if (quick[2]) {
            setOn(quick[2], data.downloaded);
            setState(quick[2], data.downloaded ? "已下载" : "下载");
        }
        if (quick[3]) setState(quick[3], data.rateLabel || "1.0x");
        var repeatLabel = phone.querySelector(
            ".sheet-controls .ctl.small .ctl-label",
        );
        if (repeatLabel && data.repeatLabel) {
            repeatLabel.textContent = data.repeatLabel;
        }
    };
})();
true;
`;

function fmt(seconds?: number) {
    if (!seconds || seconds <= 0) {
        return "0:00";
    }
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${`${s}`.padStart(2, "0")}`;
}

interface IPaperWebPlayerProps {
    hidden?: boolean;
    immersive?: boolean;
    onClose?: () => void;
}

export default function PaperWebPlayer({
    hidden = false,
    immersive = true,
    onClose,
}: IPaperWebPlayerProps) {
    const controller = usePlayerController();
    const {
        track: music,
        paused,
        duration,
        position,
        percent,
        favorite,
        downloaded,
        quality,
        rate,
        repeat,
        actions,
    } = controller;
    const webRef = useRef<WebView>(null);
    const [loaded, setLoaded] = useState(false);
    const [placeholderVisible, setPlaceholderVisible] = useState(true);
    const [lyricsVisible, setLyricsVisible] = useState(false);
    const placeholderOpacity = useRef(new Animated.Value(1)).current;
    const insets = useSafeAreaInsets();
    const { width, height } = useWindowDimensions();
    const [heroOrigin, setHeroOrigin] = useState<IPlayerHeroRect | null>(null);
    const [heroTarget, setHeroTarget] = useState<IPlayerHeroRect | null>(null);
    const hero = useRef(new Animated.Value(1)).current;
    const [heroSettled, setHeroSettled] = useState(true);

    const designScale = width / 390;
    const webHeight = Math.max(1, height - (immersive ? insets.top : 0));
    const fallbackSize = 248 * designScale;
    const heroTargetRect: IPlayerHeroRect = heroTarget ?? {
        x: (width - fallbackSize) / 2,
        y: insets.top + (webHeight - fallbackSize) / 2,
        width: fallbackSize,
        height: fallbackSize,
    };

    useEffect(() => {
        if (hidden) {
            return;
        }
        const origin = takePlayerHeroOrigin();
        if (!origin) {
            return;
        }
        setHeroOrigin(origin);
        setHeroSettled(false);
        setPlaceholderVisible(true);
        placeholderOpacity.setValue(1);
        hero.setValue(0);
    }, [hero, hidden, placeholderOpacity]);

    useEffect(() => {
        if (!heroOrigin || heroSettled) {
            return;
        }
        const timer = setTimeout(() => {
            Animated.timing(hero, {
                toValue: 1,
                duration: 260,
                easing: Easing.bezier(0.2, 0, 0, 1),
                useNativeDriver: true,
            }).start(({ finished }) => {
                if (finished) {
                    setHeroSettled(true);
                }
            });
        }, 16);
        return () => clearTimeout(timer);
    }, [hero, heroOrigin, heroSettled]);

    useEffect(() => {
        if (!loaded || !heroSettled) {
            return;
        }
        Animated.timing(placeholderOpacity, {
            toValue: 0,
            duration: 150,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
        }).start(({ finished }) => {
            if (finished) {
                setPlaceholderVisible(false);
            }
        });
    }, [heroSettled, loaded, placeholderOpacity]);

    useEffect(() => {
        if (hidden) {
            setLyricsVisible(false);
        }
    }, [hidden]);

    const heroStart = heroOrigin ?? heroTargetRect;
    const heroTranslateX = hero.interpolate({
        inputRange: [0, 1],
        outputRange: [
            heroStart.x +
                heroStart.width / 2 -
                (heroTargetRect.x + heroTargetRect.width / 2),
            0,
        ],
    });
    const heroTranslateY = hero.interpolate({
        inputRange: [0, 1],
        outputRange: [
            heroStart.y +
                heroStart.height / 2 -
                (heroTargetRect.y + heroTargetRect.height / 2),
            0,
        ],
    });
    const heroScale = hero.interpolate({
        inputRange: [0, 1],
        outputRange: [heroStart.width / heroTargetRect.width, 1],
    });

    const lastSentSignature = useRef("");

    const sendState = useCallback(() => {
        if (!loaded) {
            return;
        }
        const payload: PaperPlayerStatePayload = {
            title: music?.title ?? "",
            artist: [music?.artist, music?.album]
                .filter(Boolean)
                .join(" · "),
            artwork: music?.artwork ?? "",
            position: fmt(position),
            duration: fmt(duration),
            percent: Math.round(percent),
            paused,
            favorite,
            downloaded,
            qualityLabel: quality.label,
            rateLabel: rate.label,
            repeatLabel: repeat.text,
            hidden,
        };
        if (hidden) {
            if (lastSentSignature.current === "__hidden__") {
                return;
            }
            lastSentSignature.current = "__hidden__";
        } else {
            const signature = JSON.stringify(payload);
            if (signature === lastSentSignature.current) {
                return;
            }
            lastSentSignature.current = signature;
        }
        webRef.current?.injectJavaScript(
            `window.__almusicUpdate && window.__almusicUpdate(${JSON.stringify(
                payload,
            )}); true;`,
        );
    }, [
        downloaded,
        duration,
        favorite,
        hidden,
        loaded,
        music,
        paused,
        percent,
        position,
        quality.label,
        rate.label,
        repeat.text,
    ]);

    useEffect(() => {
        sendState();
    }, [sendState]);

    const handleMessage = useCallback(
        (event: any) => {
            const message = parsePaperPlayerMessage(
                event?.nativeEvent?.data,
            );
            if (!message) {
                return;
            }
            switch (message.type) {
            case "close":
                if (onClose) {
                    onClose();
                } else {
                    actions.close();
                }
                break;
            case "toggle":
                actions.toggle();
                break;
            case "prev":
                actions.prev();
                break;
            case "next":
                actions.next();
                break;
            case "repeat":
                actions.cycleRepeat();
                break;
            case "queue":
                actions.openQueue();
                break;
            case "fav":
                actions.toggleFavorite();
                break;
            case "quality":
                actions.openQuality();
                break;
            case "download":
                actions.download();
                break;
            case "rate":
                actions.openRate();
                break;
            case "lyrics":
                setLyricsVisible(true);
                break;
            case "more":
                actions.openMore();
                break;
            case "seek":
                actions.seekRatio(message.ratio);
                break;
            case "heroTarget":
                setHeroTarget({
                    x: message.x,
                    y: message.y + insets.top,
                    width: message.width,
                    height: message.height,
                });
                break;
            default:
                break;
            }
        },
        [actions, insets.top, onClose],
    );

    if (!music) {
        return (
            <View style={styles.empty}>
                {immersive ? (
                    <AppStatusBar
                        barStyle="light-content"
                        backgroundColor="#0E0B08"
                    />
                ) : null}
                <Text
                    style={[
                        styles.emptyText,
                        immersive ? { marginTop: insets.top } : null,
                    ]}>
                    唱机上还没有唱片
                </Text>
            </View>
        );
    }

    return (
        <View
            style={[
                styles.root,
                immersive ? { paddingTop: insets.top } : null,
            ]}>
            {immersive ? (
                <AppStatusBar
                    barStyle="light-content"
                    backgroundColor="#0E0B08"
                />
            ) : null}
            <WebView
                ref={webRef}
                source={{ uri: "file:///android_asset/paper-player.html" }}
                originWhitelist={["*"]}
                allowFileAccess
                allowFileAccessFromFileURLs
                mixedContentMode="always"
                javaScriptEnabled
                domStorageEnabled
                scrollEnabled={false}
                overScrollMode="never"
                bounces={false}
                setBuiltInZoomControls={false}
                style={styles.web}
                injectedJavaScriptBeforeContentLoaded={PREHIDE_JS}
                injectedJavaScript={PLAYER_JS}
                startInLoadingState
                renderLoading={() => <View style={styles.loading} />}
                onLoadEnd={() => {
                    lastSentSignature.current = "";
                    setLoaded(true);
                    setTimeout(sendState, 60);
                }}
                onMessage={handleMessage}
            />
            {placeholderVisible ? (
                <Animated.View
                    pointerEvents="none"
                    style={[
                        styles.placeholder,
                        { opacity: placeholderOpacity },
                    ]}>
                    {music.artwork ? (
                        <Image
                            source={{ uri: music.artwork }}
                            blurRadius={48}
                            resizeMode="cover"
                            style={styles.placeholderArtwork}
                        />
                    ) : null}
                    <LinearGradient
                        colors={[
                            "rgba(7,7,8,0.32)",
                            "rgba(7,7,8,0.58)",
                            "#0E0B08",
                        ]}
                        locations={[0, 0.42, 0.9]}
                        style={StyleSheet.absoluteFill}
                    />
                    {heroOrigin ? (
                        <Animated.View
                            style={[
                                styles.heroCover,
                                {
                                    left: heroTargetRect.x,
                                    top: heroTargetRect.y,
                                    width: heroTargetRect.width,
                                    height: heroTargetRect.height,
                                    borderRadius:
                                        heroTargetRect.width / 2,
                                    transform: [
                                        { translateX: heroTranslateX },
                                        { translateY: heroTranslateY },
                                        { scale: heroScale },
                                    ],
                                },
                            ]}>
                            <Cover
                                uri={music.artwork}
                                size={heroTargetRect.width}
                                radius={heroTargetRect.width / 2}
                            />
                        </Animated.View>
                    ) : null}
                </Animated.View>
            ) : null}
            {lyricsVisible ? (
                <PaperLyricsPanel
                    onClose={() => setLyricsVisible(false)}
                />
            ) : null}
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: "#000",
    },
    web: {
        flex: 1,
        backgroundColor: "#000",
    },
    empty: {
        flex: 1,
        backgroundColor: "#14100B",
        alignItems: "center",
        justifyContent: "center",
    },
    emptyText: {
        color: "#F2E5C7",
        fontSize: 14,
    },
    loading: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "#000",
    },
    placeholder: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: R.playerBg,
        overflow: "hidden",
    },
    placeholderArtwork: {
        ...StyleSheet.absoluteFillObject,
        opacity: 0.85,
        transform: [{ scale: 1.2 }],
    },
    heroCover: {
        position: "absolute",
        overflow: "hidden",
        backgroundColor: "#0E0B08",
    },
});