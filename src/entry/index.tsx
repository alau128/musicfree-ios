import React, { useState } from "react";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import bootstrap from "./bootstrap/bootstrap";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import Dialogs from "@/components/dialogs";
import Panels from "@/components/panels";
import PageBackground from "@/components/base/pageBackground";
import { SafeAreaProvider } from "react-native-safe-area-context";
import Debug from "@/components/debug";
import { PortalHost } from "@/components/base/portal";
import globalStyle from "@/constants/globalStyle";
import Theme from "@/core/theme";
import { BootstrapComponent } from "./bootstrap/BootstrapComponent";
import { ToastBaseComponent } from "@/components/base/toast";
import ModelDownloadOverlay from "@/pages/aiChat/components/modelDownloadOverlay";
import { Platform, StatusBar, StyleSheet, View } from "react-native";
import { ReduceMotion, ReducedMotionConfig } from "react-native-reanimated";
import { routes } from "@/core/router/routes.tsx";
import { ROUTE_PATH } from "@/core/router/index.ts";
import { navigationRef } from "@/core/router/navigationRef";
import ErrorBoundary from "@/components/errorBoundary";
import SplashOverlay from "./SplashOverlay";
import PaperPlayerHost from "@/pages/themes/paper/playerHost";
import { MiniPlayer as PaperMiniPlayer } from "@/pages/themes/paper/components";
import { closePaperPlayer } from "@/pages/themes/paper/playerStore";
import LicenseGate from "@/core/license/LicenseGate";
import { isActivated } from "@/core/license/license";
import { ELEVATION, Z_INDEX } from "@/constants/layers";

/**
 * 字体颜色
 */

StatusBar.setBackgroundColor("transparent");
StatusBar.setTranslucent(true);

bootstrap();
const Stack = createNativeStackNavigator<any>();

const styles = StyleSheet.create({
    paperMiniHost: {
        ...StyleSheet.absoluteFillObject,
        zIndex: Z_INDEX.paperMiniPlayer,
        elevation: ELEVATION.paperMiniPlayer,
    },
});

export default function Pages() {
    const theme = Theme.useTheme();
    const [activated, setActivated] = useState(isActivated);
    // 纸本主题：记录当前路由，music-detail 路由自己渲染 WebView 时
    // 不再挂载常驻宿主，避免同时存在两个 WebView
    const [activeRoute, setActiveRoute] = useState<string | undefined>(
        () => navigationRef.getCurrentRoute()?.name,
    );
    const isPaperDetailRoute =
        activeRoute === ROUTE_PATH.MUSIC_DETAIL;

    return (
        <ErrorBoundary>
            <BootstrapComponent />
            <ReducedMotionConfig mode={ReduceMotion.Never} />
            <GestureHandlerRootView style={globalStyle.flex1}>
                <SafeAreaProvider>
                    {activated ? (
                        <NavigationContainer
                            ref={navigationRef}
                            theme={theme}
                            onStateChange={() => {
                                setActiveRoute(
                                    navigationRef.getCurrentRoute()?.name,
                                );
                                closePaperPlayer();
                            }}>
                            <PageBackground />
                            <Stack.Navigator
                                initialRouteName={routes[0].path}
                                screenOptions={{
                                    headerShown: false,
                                    animation: "slide_from_right",
                                    animationDuration: 100,
                                }}>
                                {routes.map(route => (
                                    <Stack.Screen
                                        key={route.path}
                                        name={route.path}
                                        component={route.component}
                                        options={
                                            route.path ===
                                                ROUTE_PATH.MUSIC_DETAIL &&
                                            theme.id === "paper-record-store"
                                                ? {
                                                    animation: "fade",
                                                    animationDuration: 180,
                                                }
                                                : route.options
                                        }
                                    />
                                ))}
                            </Stack.Navigator>
                            {theme.id === "paper-record-store" ? (
                                <>
                                    {isPaperDetailRoute ? null : (
                                        <View
                                            pointerEvents="box-none"
                                            style={styles.paperMiniHost}>
                                            <PaperMiniPlayer />
                                        </View>
                                    )}
                                    {Platform.OS === "android" && !isPaperDetailRoute ? (
                                        <PaperPlayerHost />
                                    ) : null}
                                </>
                            ) : null}
                            <Panels />
                            <Dialogs />
                            <ModelDownloadOverlay />
                            <Debug />
                            <ToastBaseComponent />
                            <PortalHost />
                        </NavigationContainer>
                    ) : (
                        <LicenseGate onActivated={() => setActivated(true)} />
                    )}
                    <SplashOverlay />
                </SafeAreaProvider>
            </GestureHandlerRootView>
        </ErrorBoundary>
    );
}
