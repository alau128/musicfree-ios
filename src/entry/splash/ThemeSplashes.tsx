import React, { ReactNode, useEffect, useRef } from "react";
import {
    Animated,
    Easing,
    Image,
    Platform,
    StyleProp,
    StyleSheet,
    Text,
    View,
    ViewStyle,
} from "react-native";
import Svg, {
    Circle,
    Defs,
    RadialGradient,
    Rect,
    Stop,
} from "react-native-svg";
import LinearGradient from "react-native-linear-gradient";
import { ImgAsset } from "@/constants/assetsConst";

const MONO_FONT = Platform.select({ ios: "Menlo", android: "monospace" });
const SERIF_FONT = Platform.select({ ios: "Georgia", android: "serif" });
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function Rise({
    children,
    delay = 0,
    distance = 16,
    duration = 650,
    style,
}: {
    children: ReactNode;
    delay?: number;
    distance?: number;
    duration?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const v = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(v, {
            toValue: 1,
            duration,
            delay,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        }).start();
    }, [delay, duration, v]);
    return (
        <Animated.View
            style={[
                style,
                {
                    opacity: v,
                    transform: [
                        {
                            translateY: v.interpolate({
                                inputRange: [0, 1],
                                outputRange: [distance, 0],
                            }),
                        },
                    ],
                },
            ]}>
            {children}
        </Animated.View>
    );
}

function Fade({
    children,
    delay = 0,
    duration = 600,
    style,
}: {
    children: ReactNode;
    delay?: number;
    duration?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const v = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(v, {
            toValue: 1,
            duration,
            delay,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
        }).start();
    }, [delay, duration, v]);
    return <Animated.View style={[style, { opacity: v }]}>{children}</Animated.View>;
}

function Pop({
    children,
    delay = 0,
    style,
}: {
    children: ReactNode;
    delay?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const v = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.timing(v, {
            toValue: 1,
            duration: 800,
            delay,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
        }).start();
    }, [delay, v]);
    return (
        <Animated.View
            style={[
                style,
                {
                    opacity: v,
                    transform: [
                        {
                            scale: v.interpolate({
                                inputRange: [0, 1],
                                outputRange: [0.74, 1],
                            }),
                        },
                    ],
                },
            ]}>
            {children}
        </Animated.View>
    );
}

function Spin({
    children,
    duration = 12000,
    style,
}: {
    children: ReactNode;
    duration?: number;
    style?: StyleProp<ViewStyle>;
}) {
    const v = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        const loop = Animated.loop(
            Animated.timing(v, {
                toValue: 1,
                duration,
                easing: Easing.linear,
                useNativeDriver: true,
            }),
        );
        loop.start();
        return () => loop.stop();
    }, [duration, v]);
    return (
        <Animated.View
            pointerEvents="none"
            style={[
                style,
                {
                    transform: [
                        {
                            rotate: v.interpolate({
                                inputRange: [0, 1],
                                outputRange: ["0deg", "360deg"],
                            }),
                        },
                    ],
                },
            ]}>
            {children}
        </Animated.View>
    );
}

function SplashProgress({
    accent,
    label,
    labelColor,
    trackColor,
    style,
}: {
    accent: string;
    label: string;
    labelColor: string;
    trackColor: string;
    style?: StyleProp<ViewStyle>;
}) {
    const width = 132;
    const x = useRef(new Animated.Value(-width)).current;
    const labelOpacity = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.parallel([
            Animated.timing(x, {
                toValue: 0,
                duration: 1600,
                delay: 480,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.timing(labelOpacity, {
                toValue: 1,
                duration: 400,
                delay: 1700,
                useNativeDriver: true,
            }),
        ]).start();
    }, [labelOpacity, x]);
    return (
        <View style={[styles.progress, style]} pointerEvents="none">
            <View
                style={[
                    styles.progressTrack,
                    { width, backgroundColor: trackColor },
                ]}
            />
            <View style={[styles.progressClip, { width }]}>
                <Animated.View
                    style={[
                        styles.progressFill,
                        {
                            width,
                            backgroundColor: accent,
                            transform: [{ translateX: x }],
                        },
                    ]}
                />
            </View>
            <Animated.Text
                style={[
                    styles.progressLabel,
                    { color: labelColor, opacity: labelOpacity },
                ]}>
                {label}
            </Animated.Text>
        </View>
    );
}

/* ---------------- Cupertino Records ---------------- */

const SHELF = [
    { src: ImgAsset.splashCover8, left: 18, bottom: 0, rotate: "-12deg", opacity: 0.58 },
    { src: ImgAsset.splashCover6, left: 96, bottom: 3, rotate: "-5deg", opacity: 0.8 },
    { src: ImgAsset.splashCover3, left: 176, bottom: 2, rotate: "5deg", opacity: 0.9 },
    { src: ImgAsset.splashCover4, left: 254, bottom: 0, rotate: "12deg", opacity: 0.58 },
];

export function CupertinoSplash() {
    return (
        <View style={styles.root}>
            <LinearGradient
                colors={["#F9F5ED", "#F3EFE8", "#EFE7DA"]}
                style={StyleSheet.absoluteFill}
            />
            <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs>
                    <RadialGradient id="cupertinoWash" cx="50%" cy="28%" r="64%">
                        <Stop offset="0" stopColor="#FF9500" stopOpacity="0.13" />
                        <Stop offset="1" stopColor="#FF9500" stopOpacity="0" />
                    </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#cupertinoWash)" />
            </Svg>

            <View style={styles.cupertinoTop}>
                <View style={styles.cupertinoReady}>
                    <View style={styles.cupertinoDot} />
                    <Text style={styles.cupertinoTopText}>LOCAL AI · READY</Text>
                </View>
                <Text style={styles.cupertinoTopText}>6:00</Text>
            </View>

            <View style={styles.cupertinoBody}>
                <Pop delay={60}>
                    <LinearGradient
                        colors={["#FFB182", "#F26D35", "#C7471E"]}
                        style={styles.cupertinoTile}>
                        <Text style={styles.cupertinoTileText}>AL</Text>
                        <View style={styles.cupertinoTileDot} />
                    </LinearGradient>
                </Pop>
                <Rise delay={300} style={styles.cupertinoKickerWrap}>
                    <Text style={styles.cupertinoKicker}>CUPERTINO RECORDS</Text>
                </Rise>
                <Rise delay={340}>
                    <Text style={styles.cupertinoTitle}>
                        Listen{"\n"}
                        <Text style={styles.cupertinoTitleEm}>Now.</Text>
                    </Text>
                </Rise>
                <Rise delay={500}>
                    <Text style={styles.cupertinoCaption}>本机音乐 · 0 流量</Text>
                </Rise>
            </View>

            <View style={styles.cupertinoShelf}>
                {SHELF.map((item, index) => (
                    <Fade
                        key={item.src}
                        delay={560 + index * 70}
                        style={[
                            styles.cupertinoShelfItem,
                            {
                                left: item.left,
                                bottom: item.bottom,
                                opacity: item.opacity,
                                transform: [{ rotate: item.rotate }],
                            },
                        ]}>
                        <Image source={item.src} style={styles.cupertinoCover} />
                    </Fade>
                ))}
            </View>

            <SplashProgress
                style={styles.progressBottom}
                accent="#F26D35"
                label="2.4S · LOCAL LIBRARY"
                labelColor="#9A8B80"
                trackColor="rgba(28,28,30,0.08)"
            />
        </View>
    );
}

/* ---------------- After Hours Orbit ---------------- */

export function OrbitSplash() {
    return (
        <View style={styles.root}>
            <LinearGradient
                colors={["#0D0D17", "#08080C", "#050508"]}
                style={StyleSheet.absoluteFill}
            />
            <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs>
                    <RadialGradient id="orbitWash" cx="50%" cy="4%" r="62%">
                        <Stop offset="0" stopColor="#FF453A" stopOpacity="0.14" />
                        <Stop offset="1" stopColor="#FF453A" stopOpacity="0" />
                    </RadialGradient>
                    <RadialGradient id="orbitViolet" cx="88%" cy="38%" r="52%">
                        <Stop offset="0" stopColor="#BF5AF2" stopOpacity="0.12" />
                        <Stop offset="1" stopColor="#BF5AF2" stopOpacity="0" />
                    </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#orbitWash)" />
                <Rect width="100%" height="100%" fill="url(#orbitViolet)" />
            </Svg>
            <Image source={ImgAsset.splashStars} style={styles.stars} />

            <View style={styles.orbitTop}>
                <Text style={styles.orbitTopText}>AFTER HOURS · 02</Text>
                <Text style={styles.orbitTopText}>LOCAL</Text>
            </View>

            <View style={styles.orbitBody}>
                <View style={styles.orbitStage}>
                    <Svg
                        width={340}
                        height={340}
                        style={StyleSheet.absoluteFill}>
                        <Circle
                            cx={170}
                            cy={170}
                            r={104}
                            fill="none"
                            stroke="rgba(255,90,95,0.25)"
                            strokeWidth={1}
                        />
                        <Circle
                            cx={170}
                            cy={170}
                            r={146}
                            fill="none"
                            stroke="rgba(191,90,242,0.16)"
                            strokeWidth={1}
                            strokeDasharray="2 7"
                        />
                        <Circle
                            cx={170}
                            cy={170}
                            r={182}
                            fill="none"
                            stroke="rgba(255,255,255,0.06)"
                            strokeWidth={1}
                        />
                    </Svg>
                    <Spin duration={26000} style={styles.orbitSpin}>
                        <View style={[styles.orbitDot, { left: 167, top: 14 }]} />
                        <View
                            style={[
                                styles.orbitDot,
                                styles.orbitDotSmall,
                                { right: 42, top: 210, backgroundColor: "#BF5AF2" },
                            ]}
                        />
                        <View
                            style={[
                                styles.orbitDot,
                                styles.orbitDotTiny,
                                { left: 78, bottom: 70 },
                            ]}
                        />
                    </Spin>
                    <Pop delay={100} style={styles.orbitCoreWrap}>
                        <Image source={ImgAsset.splashCover8} style={styles.orbitCore} />
                    </Pop>
                </View>

                <Rise delay={620} style={styles.centerText}>
                    <Text style={styles.orbitKicker}>NIGHT DRIVE · SPATIAL</Text>
                    <Text style={styles.orbitTitle}>Orbit</Text>
                    <Text style={styles.orbitCaption}>LOCAL MODEL · 0 TRAFFIC</Text>
                </Rise>
            </View>

            <SplashProgress
                style={styles.progressBottom}
                accent="#FF5A5F"
                label="2.4S · SIGNAL LOCK"
                labelColor="#6F6F79"
                trackColor="rgba(255,255,255,0.08)"
            />
        </View>
    );
}

/* ---------------- AL Cinema ---------------- */

export function PalaceSplash() {
    return (
        <View style={styles.root}>
            <LinearGradient
                colors={["#0A0B0E", "#050608", "#030405"]}
                style={StyleSheet.absoluteFill}
            />
            <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs>
                    <RadialGradient id="dolbySplashGlow" cx="50%" cy="8%" r="60%">
                        <Stop offset="0" stopColor="#E8B464" stopOpacity="0.20" />
                        <Stop offset="1" stopColor="#E8B464" stopOpacity="0" />
                    </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#dolbySplashGlow)" />
            </Svg>

            <Fade delay={120}>
                <View style={styles.dolbyLed} />
            </Fade>

            <View style={styles.palaceTop}>
                <Text style={styles.palaceTopText}>AL CINEMA</Text>
                <Text style={styles.palaceTopText}>MODERN · LED</Text>
            </View>

            <View style={styles.palaceWord}>
                <Rise delay={340}>
                    <Text style={styles.palaceKicker}>
                        WELCOME TO AL CINEMA
                    </Text>
                </Rise>
                <Rise delay={380}>
                    <Text style={styles.palaceTitle}>
                        现代
                        <Text style={styles.palaceTitleEm}>影院</Text>
                    </Text>
                </Rise>
                <Rise delay={520}>
                    <Text style={styles.palaceCaption}>
                        正在热映 · 4K 激光 · 全景声
                    </Text>
                </Rise>
            </View>

            <Fade delay={700} style={styles.palaceTicketWrap}>
                <View style={styles.palaceTicket}>
                    <Text style={styles.palaceTicketSmall}>全景声</Text>
                    <Text style={styles.palaceTicketBig}>
                        本机放映 · 0 流量 · 已授权
                    </Text>
                </View>
            </Fade>

            <SplashProgress
                style={styles.progressBottom}
                accent="#E8B464"
                label="2.4S · CINEMA READY"
                labelColor="#776F61"
                trackColor="rgba(232,180,100,0.14)"
            />
        </View>
    );
}

/* ---------------- AL·DISC · CD 随身听 ---------------- */

export function DiscSplash() {
    return (
        <View style={styles.root}>
            <LinearGradient
                colors={["#E7EAE8", "#CDD2D1", "#B3B9B8"]}
                style={StyleSheet.absoluteFill}
            />
            <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
                <Defs>
                    <RadialGradient id="discSplashWash" cx="50%" cy="32%" r="64%">
                        <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0.7" />
                        <Stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
                    </RadialGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#discSplashWash)" />
            </Svg>

            <View style={styles.discStage}>
                <Pop delay={60}>
                    <Spin duration={16000} style={styles.discSpin}>
                        <LinearGradient
                            colors={["#5A6873", "#222C33", "#0C1216"]}
                            style={styles.discBody}>
                            <View style={styles.discRing1} />
                            <View style={styles.discRing2} />
                            <View style={styles.discRing3} />
                            <LinearGradient
                                colors={["#3A444B", "#151B20"]}
                                style={styles.discLabel}>
                                <Text style={styles.discLabelText}>AL</Text>
                            </LinearGradient>
                        </LinearGradient>
                    </Spin>
                </Pop>
            </View>

            <Rise delay={320} style={styles.discCopy}>
                <Text style={styles.discKicker}>
                    COMPACT DISC DIGITAL AUDIO
                </Text>
                <Text style={styles.discName}>AL·DISC</Text>
                <Text style={styles.discBrand}>ALmusic</Text>
            </Rise>

            <View style={styles.splashProgressWrap}>
                <SplashProgress
                    accent="#2F9BBF"
                    label="2.4S · DISC LOADED"
                    labelColor="#5A666C"
                    trackColor="rgba(18,26,31,0.18)"
                />
            </View>
            <Text style={styles.discFoot}>
                ALMUSIC · PORTABLE CD PLAYER · MODEL AL
            </Text>
        </View>
    );
}

/* ---------------- AL·POD · 滚轮随身听 ---------------- */

export function PodSplash() {
    const arc = useRef(new Animated.Value(0)).current;
    const alIn = useRef(new Animated.Value(0)).current;
    const prog = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        Animated.parallel([
            Animated.timing(arc, {
                toValue: 1,
                duration: 1200,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: false,
            }),
            Animated.timing(alIn, {
                toValue: 1,
                duration: 420,
                delay: 120,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.timing(prog, {
                toValue: 1,
                duration: 1600,
                delay: 360,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: false,
            }),
        ]).start();
    }, [arc, alIn, prog]);

    const dashOffset = arc.interpolate({
        inputRange: [0, 1],
        outputRange: [741.4, 290],
    });
    const alScale = alIn.interpolate({
        inputRange: [0, 1],
        outputRange: [0.94, 1],
    });
    const progWidth = prog.interpolate({
        inputRange: [0, 1],
        outputRange: [0, 93],
    });

    return (
        <View style={styles.root}>
            <LinearGradient
                colors={["#FFFFFF", "#F8F6F2", "#F1EFEA", "#E6E2DA"]}
                locations={[0, 0.34, 0.64, 1]}
                style={StyleSheet.absoluteFill}
            />
            <LinearGradient
                colors={[
                    "rgba(255,255,255,0.62)",
                    "rgba(255,255,255,0)",
                    "rgba(255,255,255,0)",
                    "rgba(255,255,255,0.4)",
                ]}
                locations={[0, 0.24, 0.74, 1]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={StyleSheet.absoluteFill}
            />
            <View pointerEvents="none" style={styles.podSpDye}>
                <Svg width={440} height={440}>
                    <Defs>
                        <RadialGradient id="podSplashDye" cx="50%" cy="42%" r="50%">
                            <Stop offset="0" stopColor="#466EDC" stopOpacity="0.18" />
                            <Stop offset="0.6" stopColor="#466EDC" stopOpacity="0.06" />
                            <Stop offset="1" stopColor="#466EDC" stopOpacity="0" />
                        </RadialGradient>
                    </Defs>
                    <Rect x={0} y={0} width={440} height={440} fill="url(#podSplashDye)" />
                </Svg>
            </View>

            <View style={styles.podSpBody}>
                <View style={styles.podSpRing}>
                    <Svg width={248} height={248} viewBox="0 0 248 248">
                        <Circle
                            cx={124}
                            cy={124}
                            r={118}
                            fill="none"
                            stroke="rgba(58,54,46,0.12)"
                            strokeWidth={2}
                        />
                        <AnimatedCircle
                            cx={124}
                            cy={124}
                            r={118}
                            fill="none"
                            stroke="#2E6BE6"
                            strokeWidth={2.5}
                            strokeLinecap="round"
                            strokeDasharray="741.4"
                            strokeDashoffset={dashOffset}
                            transform="rotate(-90 124 124)"
                        />
                        <Circle
                            cx={124}
                            cy={124}
                            r={103}
                            fill="none"
                            stroke="rgba(94,86,72,0.1)"
                            strokeWidth={1}
                        />
                    </Svg>
                    <Animated.View
                        style={[
                            styles.podSpCenter,
                            {
                                opacity: alIn,
                                transform: [{ scale: alScale }],
                            },
                        ]}>
                        <LinearGradient
                            colors={["#FFFFFF", "#F6F4F0", "#E3E0D9"]}
                            style={styles.podSpCenterBg}>
                            <Text style={styles.podSpAl}>AL</Text>
                        </LinearGradient>
                    </Animated.View>
                </View>

                <Rise delay={420} distance={10} duration={360} style={styles.podSpCopy}>
                    <Text style={styles.podSpKicker}>DIGITAL MUSIC PLAYER</Text>
                </Rise>
                <Rise delay={490} distance={10} duration={360} style={styles.podSpCopy}>
                    <Text style={styles.podSpName}>AL·POD</Text>
                </Rise>
                <Rise delay={560} distance={10} duration={360} style={styles.podSpCopy}>
                    <Text style={styles.podSpBrand}>ALmusic · 滚轮随身听</Text>
                </Rise>

                <View style={styles.podSpProg}>
                    <Animated.View style={[styles.podSpProgFill, { width: progWidth }]} />
                </View>
                <Rise delay={700} distance={6} duration={320}>
                    <Text style={styles.podSpNote}>正在唤醒滚轮…</Text>
                </Rise>
            </View>

            <Text style={styles.podSpFoot}>
                ALMUSIC · CLICK-WHEEL PLAYER · MODEL AL
            </Text>
        </View>
    );
}

export function FolioSplash() {
    return (
        <View style={styles.root}>
            <LinearGradient
                colors={["#F2EFE7", "#EAE5DA", "#DFD9CB"]}
                style={StyleSheet.absoluteFill}
            />
            <View style={styles.folioTopBar}>
                <Text style={styles.folioTopText}>
                    ALMUSIC · ISSUE 07 · EDITORIAL MUSIC
                </Text>
            </View>
            <View style={styles.folioStage}>
                <Pop delay={40}>
                    <Text style={styles.folioBig}>AL</Text>
                </Pop>
                <Rise delay={160}>
                    <View style={styles.folioRow}>
                        <Text style={styles.folioName}>FOLIO</Text>
                        <View style={styles.folioRedBlock}>
                            <Text style={styles.folioRedGlyph}>✳</Text>
                        </View>
                    </View>
                </Rise>
                <Rise delay={280}>
                    <Text style={styles.folioKicker}>
                        DYNAMIC TYPE · 动态乐志
                    </Text>
                </Rise>
                <Rise delay={360}>
                    <View style={styles.folioRule} />
                </Rise>
                <Rise delay={440}>
                    <Text style={styles.folioDesc}>
                        纸白 · 墨黑 · 信号朱红
                    </Text>
                </Rise>
            </View>

            <View style={styles.splashProgressWrap}>
                <SplashProgress
                    accent="#FF3B1F"
                    label="2.4S · FOLIO READY"
                    labelColor="#64625B"
                    trackColor="rgba(17,17,17,0.16)"
                />
            </View>
            <Text style={styles.folioFoot}>
                ALMUSIC · FOLIO — 排版、节奏与唱片
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        ...StyleSheet.absoluteFillObject,
        overflow: "hidden",
    },
    stars: {
        ...StyleSheet.absoluteFillObject,
        opacity: 0.55,
    },
    progress: {
        position: "absolute",
        bottom: 54,
        left: 0,
        right: 0,
        alignItems: "center",
    },
    progressBottom: {
        bottom: 54,
    },
    progressTrack: {
        height: 2,
        borderRadius: 2,
    },
    progressClip: {
        position: "absolute",
        top: 0,
        height: 2,
        overflow: "hidden",
    },
    progressFill: {
        height: 2,
        borderRadius: 2,
    },
    progressLabel: {
        marginTop: 8,
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 1.2,
    },
    centerText: {
        alignItems: "center",
    },

    /* Cupertino */
    cupertinoTop: {
        position: "absolute",
        top: 58,
        left: 24,
        right: 24,
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        zIndex: 4,
    },
    cupertinoReady: {
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
    },
    cupertinoDot: {
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: "#FF7A45",
        shadowColor: "#FF7A45",
        shadowOpacity: 0.6,
        shadowRadius: 5,
    },
    cupertinoTopText: {
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 1.2,
        color: "#96969C",
    },
    cupertinoBody: {
        flex: 1,
        justifyContent: "center",
        paddingHorizontal: 26,
        paddingBottom: 120,
        alignItems: "flex-start",
        zIndex: 3,
    },
    cupertinoTile: {
        width: 96,
        height: 96,
        borderRadius: 28,
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#C7471E",
        shadowOpacity: 0.26,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 12 },
        elevation: 8,
    },
    cupertinoTileText: {
        color: "#FFFFFF",
        fontSize: 34,
        fontWeight: "800",
        letterSpacing: -2.4,
    },
    cupertinoTileDot: {
        position: "absolute",
        right: 15,
        bottom: 14,
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: "#E9FFE0",
        borderWidth: 2,
        borderColor: "#E26A32",
    },
    cupertinoKickerWrap: {
        marginTop: 32,
    },
    cupertinoKicker: {
        fontFamily: MONO_FONT,
        fontSize: 7,
        fontWeight: "700",
        letterSpacing: 2,
        color: "#A65700",
    },
    cupertinoTitle: {
        marginTop: 8,
        fontFamily: SERIF_FONT,
        fontSize: 52,
        lineHeight: 46,
        fontWeight: "700",
        letterSpacing: -3,
        color: "#17110C",
    },
    cupertinoTitleEm: {
        color: "#F26D35",
    },
    cupertinoCaption: {
        marginTop: 14,
        fontSize: 9,
        letterSpacing: 0.5,
        color: "#8A8A8F",
    },
    cupertinoShelf: {
        height: 98,
        marginHorizontal: 8,
        marginBottom: 104,
        zIndex: 3,
    },
    cupertinoShelfItem: {
        position: "absolute",
    },
    cupertinoCover: {
        width: 74,
        height: 74,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.7)",
    },

    /* Orbit */
    orbitTop: {
        position: "absolute",
        top: 58,
        left: 24,
        right: 24,
        flexDirection: "row",
        justifyContent: "space-between",
        zIndex: 4,
    },
    orbitTopText: {
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 1.4,
        color: "#FF8A84",
    },
    orbitBody: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingTop: 56,
        paddingBottom: 96,
        zIndex: 3,
    },
    orbitStage: {
        width: 340,
        height: 340,
        alignItems: "center",
        justifyContent: "center",
    },
    orbitSpin: {
        position: "absolute",
        width: 340,
        height: 340,
    },
    orbitDot: {
        position: "absolute",
        width: 7,
        height: 7,
        borderRadius: 4,
        backgroundColor: "#FF8A84",
        shadowColor: "#FF5A5F",
        shadowOpacity: 0.8,
        shadowRadius: 8,
    },
    orbitDotSmall: {
        width: 5,
        height: 5,
    },
    orbitDotTiny: {
        width: 4,
        height: 4,
    },
    orbitCoreWrap: {
        alignItems: "center",
        justifyContent: "center",
    },
    orbitCore: {
        width: 146,
        height: 146,
        borderRadius: 73,
        borderWidth: 3,
        borderColor: "rgba(255,255,255,0.14)",
    },
    orbitKicker: {
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 1.8,
        color: "#FF8A84",
        textAlign: "center",
    },
    orbitTitle: {
        marginTop: 7,
        fontSize: 54,
        lineHeight: 58,
        fontWeight: "700",
        letterSpacing: -3,
        color: "#F5F5F7",
        textAlign: "center",
    },
    orbitCaption: {
        marginTop: 9,
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 1.2,
        color: "#7B7B85",
        textAlign: "center",
    },

    /* Palace */
    palaceBeam: {
        position: "absolute",
        top: 64,
        bottom: 0,
        left: 52,
        width: 150,
        opacity: 0.8,
        transform: [{ skewX: "-10deg" }],
    },
    palaceBulbs: {
        position: "absolute",
        top: 78,
        left: 24,
        right: 24,
        flexDirection: "row",
        justifyContent: "space-between",
        zIndex: 4,
    },
    bulb: {
        width: 5,
        height: 5,
        borderRadius: 3,
        backgroundColor: "#FFE9B0",
        shadowColor: "#FFB450",
        shadowOpacity: 0.8,
        shadowRadius: 4,
        elevation: 2,
    },
    bulbOffset: {
        marginTop: 8,
    },
    palaceReel: {
        position: "absolute",
        right: -36,
        bottom: 170,
        width: 170,
        height: 170,
        zIndex: 2,
    },
    reelRing: {
        flex: 1,
        borderRadius: 85,
        borderWidth: 2,
        borderColor: "rgba(199,154,70,0.32)",
        alignItems: "center",
        justifyContent: "center",
    },
    reelSpoke: {
        position: "absolute",
        width: 1,
        height: 118,
        backgroundColor: "rgba(199,154,70,0.2)",
    },
    reelSpokeAlt: {
        transform: [{ rotate: "60deg" }],
    },
    reelHub: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: "#2A1013",
        borderWidth: 1,
        borderColor: "#C7A45A",
    },
    dolbyLed: {
        position: "absolute",
        left: 48,
        right: 48,
        top: 150,
        height: 1,
        backgroundColor: "rgba(232,180,100,0.6)",
        shadowColor: "#E8B464",
        shadowOffset: { width: 0, height: 0 },
        shadowOpacity: 0.8,
        shadowRadius: 8,
        zIndex: 4,
    },
    palaceTop: {
        position: "absolute",
        top: 58,
        left: 24,
        right: 24,
        flexDirection: "row",
        justifyContent: "space-between",
        zIndex: 4,
    },
    palaceTopText: {
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 1.4,
        color: "#776F61",
    },
    palaceWord: {
        position: "absolute",
        left: 24,
        right: 24,
        top: 240,
        zIndex: 4,
    },
    palaceKicker: {
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 2,
        color: "#E8B464",
    },
    palaceTitle: {
        marginTop: 14,
        fontFamily: "sans-serif",
        fontSize: 52,
        lineHeight: 56,
        fontWeight: "700",
        letterSpacing: -1.6,
        color: "#F2EEE5",
    },
    palaceTitleEm: {
        color: "#E8B464",
    },
    palaceCaption: {
        marginTop: 16,
        fontFamily: MONO_FONT,
        fontSize: 6.5,
        letterSpacing: 1.3,
        color: "#A2998A",
    },
    palaceTicketWrap: {
        position: "absolute",
        left: 24,
        right: 24,
        bottom: 112,
        zIndex: 4,
    },
    palaceTicket: {
        backgroundColor: "rgba(255,255,255,0.035)",
        borderWidth: 1,
        borderColor: "rgba(232,180,100,0.28)",
        borderRadius: 8,
        paddingHorizontal: 12,
        paddingVertical: 10,
    },
    palaceTicketSmall: {
        fontFamily: MONO_FONT,
        fontSize: 5.5,
        letterSpacing: 1.6,
        fontWeight: "700",
        color: "#E8B464",
    },
    palaceTicketBig: {
        marginTop: 4,
        fontFamily: "sans-serif",
        fontSize: 8,
        color: "#A2998A",
    },

    /* AL·DISC */
    discStage: {
        position: "absolute",
        top: 150,
        left: 0,
        right: 0,
        alignItems: "center",
    },
    discSpin: {
        width: 224,
        height: 224,
    },
    discBody: {
        width: 224,
        height: 224,
        borderRadius: 112,
        alignItems: "center",
        justifyContent: "center",
        borderWidth: 3,
        borderColor: "#F26722",
        shadowColor: "#0A1218",
        shadowOpacity: 0.4,
        shadowRadius: 22,
        shadowOffset: { width: 0, height: 14 },
        elevation: 10,
    },
    discRing1: {
        position: "absolute",
        width: 176,
        height: 176,
        borderRadius: 88,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.14)",
    },
    discRing2: {
        position: "absolute",
        width: 136,
        height: 136,
        borderRadius: 68,
        borderWidth: 1,
        borderColor: "rgba(255,255,255,0.1)",
    },
    discRing3: {
        position: "absolute",
        width: 96,
        height: 96,
        borderRadius: 48,
        borderWidth: 1,
        borderColor: "rgba(0,0,0,0.3)",
    },
    discLabel: {
        width: 74,
        height: 74,
        borderRadius: 37,
        alignItems: "center",
        justifyContent: "center",
    },
    discLabelText: {
        fontFamily: SERIF_FONT,
        fontSize: 26,
        fontWeight: "700",
        color: "#8FE9FF",
    },
    discCopy: {
        position: "absolute",
        top: 420,
        left: 0,
        right: 0,
        alignItems: "center",
    },
    discKicker: {
        fontFamily: MONO_FONT,
        fontSize: 9,
        letterSpacing: 2.6,
        color: "rgba(24,33,38,0.6)",
    },
    discName: {
        marginTop: 12,
        fontSize: 34,
        fontWeight: "700",
        letterSpacing: 5,
        color: "#182126",
    },
    discBrand: {
        marginTop: 6,
        fontSize: 13,
        letterSpacing: 7,
        color: "rgba(24,33,38,0.66)",
    },
    splashProgressWrap: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 80,
    },
    discFoot: {
        position: "absolute",
        bottom: 26,
        left: 0,
        right: 0,
        textAlign: "center",
        fontFamily: MONO_FONT,
        fontSize: 7,
        letterSpacing: 2,
        color: "rgba(24,33,38,0.45)",
    },

    /* AL·POD */
    podStage: {
        position: "absolute",
        top: 170,
        left: 0,
        right: 0,
        alignItems: "center",
    },
    podWheel: {
        width: 228,
        height: 228,
        borderRadius: 114,
        backgroundColor: "#FAF9F7",
        borderWidth: 1,
        borderColor: "rgba(86,78,64,0.18)",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#544C3E",
        shadowOpacity: 0.22,
        shadowRadius: 22,
        shadowOffset: { width: 0, height: 14 },
        elevation: 10,
    },
    podWheelInner: {
        width: 104,
        height: 104,
        borderRadius: 52,
        backgroundColor: "#FFFFFF",
        borderWidth: 1,
        borderColor: "rgba(86,78,64,0.16)",
        alignItems: "center",
        justifyContent: "center",
        shadowColor: "#544C3E",
        shadowOpacity: 0.16,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
        elevation: 4,
    },
    podMono: {
        fontFamily: SERIF_FONT,
        fontSize: 26,
        fontWeight: "700",
        color: "#2B3038",
    },
    podDot: {
        position: "absolute",
        top: 7,
        left: 107,
        width: 14,
        height: 14,
        borderRadius: 7,
        backgroundColor: "#2E6BE6",
        shadowColor: "#2E6BE6",
        shadowOpacity: 0.5,
        shadowRadius: 8,
    },
    podCopy: {
        position: "absolute",
        top: 430,
        left: 0,
        right: 0,
        alignItems: "center",
    },
    podKicker: {
        fontFamily: MONO_FONT,
        fontSize: 9,
        letterSpacing: 2.6,
        color: "rgba(24,27,32,0.55)",
    },
    podName: {
        marginTop: 12,
        fontSize: 34,
        fontWeight: "700",
        letterSpacing: 5,
        color: "#17191D",
    },
    podBrand: {
        marginTop: 6,
        fontSize: 13,
        letterSpacing: 7,
        color: "rgba(24,27,32,0.6)",
    },
    podFoot: {
        position: "absolute",
        bottom: 26,
        left: 0,
        right: 0,
        textAlign: "center",
        fontFamily: MONO_FONT,
        fontSize: 7,
        letterSpacing: 2,
        color: "rgba(24,27,32,0.42)",
    },
    folioTopBar: {
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        backgroundColor: "#E2FF3F",
        borderBottomWidth: 2,
        borderBottomColor: "#111111",
        paddingVertical: 7,
        paddingHorizontal: 16,
    },
    folioTopText: {
        fontFamily: MONO_FONT,
        fontSize: 8,
        fontWeight: "700",
        letterSpacing: 1.4,
        color: "#111111",
    },
    folioStage: {
        flex: 1,
        justifyContent: "center",
        paddingHorizontal: 22,
        marginTop: 40,
    },
    folioBig: {
        fontSize: 124,
        lineHeight: 118,
        fontWeight: "900",
        letterSpacing: -4,
        color: "#111111",
    },
    folioRow: {
        flexDirection: "row",
        alignItems: "center",
        gap: 10,
    },
    folioName: {
        fontSize: 54,
        lineHeight: 60,
        fontWeight: "900",
        letterSpacing: 1,
        color: "#111111",
    },
    folioRedBlock: {
        width: 46,
        height: 46,
        backgroundColor: "#FF3B1F",
        borderWidth: 2,
        borderColor: "#111111",
        alignItems: "center",
        justifyContent: "center",
    },
    folioRedGlyph: {
        fontSize: 26,
        lineHeight: 30,
        fontWeight: "900",
        color: "#FFFFFF",
    },
    folioKicker: {
        marginTop: 14,
        fontFamily: MONO_FONT,
        fontSize: 10,
        fontWeight: "700",
        letterSpacing: 2.2,
        color: "#FF3B1F",
    },
    folioRule: {
        marginTop: 14,
        height: 6,
        width: 96,
        backgroundColor: "#111111",
    },
    folioDesc: {
        marginTop: 12,
        fontSize: 13,
        letterSpacing: 2.4,
        color: "#3B3A36",
    },
    folioFoot: {
        position: "absolute",
        bottom: 26,
        left: 0,
        right: 0,
        textAlign: "center",
        fontFamily: MONO_FONT,
        fontSize: 7,
        letterSpacing: 2,
        color: "rgba(17,17,17,0.46)",
    },
    podSpDye: {
        position: "absolute",
        top: "18%",
        left: "50%",
        width: 440,
        height: 440,
        marginLeft: -220,
    },
    podSpBody: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        marginBottom: 30,
    },
    podSpRing: {
        width: 248,
        height: 248,
        alignItems: "center",
        justifyContent: "center",
    },
    podSpCenter: {
        width: 118,
        height: 118,
        borderRadius: 59,
        overflow: "hidden",
        elevation: 4,
        shadowColor: "#514A3E",
        shadowOpacity: 0.22,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 6 },
    },
    podSpCenterBg: {
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
    },
    podSpAl: {
        fontFamily: SERIF_FONT,
        fontSize: 40,
        fontWeight: "700",
        letterSpacing: 1,
        color: "#23272F",
    },
    podSpCopy: {
        alignItems: "center",
    },
    podSpKicker: {
        marginTop: 38,
        fontSize: 10,
        fontWeight: "700",
        letterSpacing: 3,
        color: "#5A616C",
    },
    podSpName: {
        marginTop: 10,
        fontSize: 30,
        fontWeight: "800",
        letterSpacing: 1.8,
        color: "#14171C",
    },
    podSpBrand: {
        marginTop: 6,
        fontSize: 12,
        fontWeight: "500",
        letterSpacing: 0.96,
        color: "#5A616C",
    },
    podSpProg: {
        marginTop: 34,
        width: 150,
        height: 3,
        borderRadius: 2,
        backgroundColor: "rgba(25,27,32,0.12)",
        overflow: "hidden",
    },
    podSpProgFill: {
        height: "100%",
        borderRadius: 2,
        backgroundColor: "#2E6BE6",
    },
    podSpNote: {
        marginTop: 10,
        fontSize: 10.5,
        fontWeight: "500",
        color: "#5A616C",
    },
    podSpFoot: {
        position: "absolute",
        left: 0,
        right: 0,
        bottom: 28,
        textAlign: "center",
        fontSize: 10,
        fontWeight: "600",
        letterSpacing: 1.8,
        color: "#5A616C",
    },
});
