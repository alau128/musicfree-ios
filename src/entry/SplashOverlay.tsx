import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, StatusBar, StyleSheet, View } from "react-native";
import { useAtomValue } from "jotai";
import * as SplashScreen from "expo-splash-screen";
import { dialogInfoStore } from "@/components/dialogs/useDialog";
import bootstrapAtom from "./bootstrap/bootstrap.atom";
import {
    resolveSplashId,
    SPLASH_BACKGROUNDS,
    SPLASH_COMPONENTS,
} from "./splash/registry";

const MIN_VISIBLE_MS = 1500;
const MAX_VISIBLE_MS = 3600;
const FADE_MS = 320;

export default function SplashOverlay() {
    const bootstrap = useAtomValue(bootstrapAtom);
    const dialog = dialogInfoStore.useValue();
    const [visible, setVisible] = useState(true);
    const entering = useRef(new Animated.Value(0)).current;
    const startRef = useRef(Date.now());
    const hidingRef = useRef(false);

    const splashId = useMemo(resolveSplashId, []);
    const Splash = SPLASH_COMPONENTS[splashId];
    const isLightSplash = splashId === "theme-cupertino";
    const background = SPLASH_BACKGROUNDS[splashId];

    useEffect(() => {
        Animated.timing(entering, {
            toValue: 1,
            duration: 260,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
        }).start();
    }, [entering]);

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
            style={[styles.root, { backgroundColor: background }]}
            accessibilityLabel="ALmusic 正在启动"
            onLayout={() => {
                SplashScreen.hideAsync().catch(() => {});
            }}>
            <StatusBar
                barStyle={isLightSplash ? "dark-content" : "light-content"}
                backgroundColor={background}
            />
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: entering }]}>
                <Splash />
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    root: {
        ...StyleSheet.absoluteFillObject,
        zIndex: 10000,
        elevation: 10000,
        overflow: "hidden",
    },
});