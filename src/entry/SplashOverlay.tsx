import React, { useEffect, useRef, useState } from "react";
import {
    Animated,
    Easing,
    Image,
    StatusBar,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useAtomValue } from "jotai";
import * as SplashScreen from "expo-splash-screen";
import { ImgAsset } from "@/constants/assetsConst";
import { dialogInfoStore } from "@/components/dialogs/useDialog";
import bootstrapAtom from "./bootstrap/bootstrap.atom";

const MIN_VISIBLE_MS = 800;
const MAX_VISIBLE_MS = 3600;
const FADE_MS = 300;

export default function SplashOverlay() {
    const bootstrap = useAtomValue(bootstrapAtom);
    const dialog = dialogInfoStore.useValue();
    const [visible, setVisible] = useState(true);
    const entering = useRef(new Animated.Value(0)).current;
    const scale = useRef(new Animated.Value(0.94)).current;
    const loader = useRef(new Animated.Value(0)).current;
    const startRef = useRef(Date.now());
    const hidingRef = useRef(false);

    useEffect(() => {
        Animated.parallel([
            Animated.timing(entering, {
                toValue: 1,
                duration: 420,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
            }),
            Animated.spring(scale, {
                toValue: 1,
                friction: 8,
                tension: 55,
                useNativeDriver: true,
            }),
        ]).start();

        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(loader, {
                    toValue: 1,
                    duration: 850,
                    easing: Easing.inOut(Easing.quad),
                    useNativeDriver: true,
                }),
                Animated.timing(loader, {
                    toValue: 0,
                    duration: 850,
                    easing: Easing.inOut(Easing.quad),
                    useNativeDriver: true,
                }),
            ]),
        );
        loop.start();
        return () => loop.stop();
    }, [entering, loader, scale]);

    useEffect(() => {
        if (hidingRef.current) {
            return;
        }
        if (dialog.name) {
            hidingRef.current = true;
            setVisible(false);
            return;
        }
        if (bootstrap.state === "Loading") {
            const timer = setTimeout(() => {
                if (!hidingRef.current) {
                    hidingRef.current = true;
                    setVisible(false);
                }
            }, MAX_VISIBLE_MS);
            return () => clearTimeout(timer);
        }
        const remain = Math.max(
            0,
            MIN_VISIBLE_MS - (Date.now() - startRef.current),
        );
        const timer = setTimeout(() => {
            hidingRef.current = true;
            Animated.timing(entering, {
                toValue: 0,
                duration: FADE_MS,
                easing: Easing.in(Easing.quad),
                useNativeDriver: true,
            }).start(() => setVisible(false));
        }, remain);
        return () => clearTimeout(timer);
    }, [bootstrap.state, dialog.name, entering]);

    if (!visible) {
        return null;
    }

    return (
        <View
            style={styles.root}
            accessibilityLabel="ALmusic 正在启动"
            onLayout={() => {
                SplashScreen.hideAsync().catch(() => {});
            }}>
            <StatusBar barStyle="light-content" backgroundColor="#070708" />
            <Animated.View
                style={[
                    styles.center,
                    {
                        opacity: entering,
                        transform: [{ scale }],
                    },
                ]}>
                <Image
                    source={ImgAsset.splashMonogram}
                    style={styles.mark}
                    resizeMode="contain"
                />
                <View style={styles.wordmark}>
                    <Text style={styles.wordAL}>AL</Text>
                    <Text style={styles.wordMusic}>music</Text>
                </View>
                <Text style={styles.tagline}>本地 AI · 只属于你</Text>
            </Animated.View>
            <View style={styles.loaderWrap}>
                <View style={styles.loaderTrack}>
                    <Animated.View
                        style={[
                            styles.loaderBar,
                            {
                                transform: [
                                    {
                                        translateX: loader.interpolate({
                                            inputRange: [0, 1],
                                            outputRange: [-52, 128],
                                        }),
                                    },
                                ],
                            },
                        ]}
                    />
                </View>
                <Text style={styles.footer}>LOCAL-FIRST MUSIC</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: "#070708",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10000,
        elevation: 10000,
    },
    center: {
        alignItems: "center",
        marginBottom: 90,
    },
    mark: {
        width: 172,
        height: 172,
    },
    wordmark: {
        flexDirection: "row",
        alignItems: "baseline",
        marginTop: 8,
    },
    wordAL: {
        color: "#D7FF5F",
        fontSize: 30,
        fontWeight: "800",
        letterSpacing: -0.6,
    },
    wordMusic: {
        color: "#F5F5F7",
        fontSize: 30,
        fontWeight: "700",
        letterSpacing: -0.6,
    },
    tagline: {
        marginTop: 10,
        color: "#6E6E78",
        fontSize: 10,
        letterSpacing: 3,
    },
    loaderWrap: {
        position: "absolute",
        bottom: 64,
        alignItems: "center",
    },
    loaderTrack: {
        width: 120,
        height: 2,
        borderRadius: 2,
        backgroundColor: "rgba(255,255,255,0.08)",
        overflow: "hidden",
    },
    loaderBar: {
        width: 44,
        height: 2,
        borderRadius: 2,
        backgroundColor: "#D7FF5F",
    },
    footer: {
        marginTop: 14,
        color: "#3A3A40",
        fontSize: 8,
        letterSpacing: 2.4,
        fontWeight: "600",
    },
});
