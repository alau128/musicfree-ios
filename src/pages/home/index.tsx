import React from "react";
import { StyleSheet } from "react-native";

import MusicBar from "@/components/musicBar";
import { createDrawerNavigator } from "@react-navigation/drawer";
import HomeDrawer from "./components/drawer";
import { SafeAreaView } from "react-native-safe-area-context";
import StatusBar from "@/components/base/statusBar";
import HorizontalSafeAreaView from "@/components/base/horizontalSafeAreaView.tsx";
import globalStyle from "@/constants/globalStyle";
import useAiDailyAutoTrigger from "@/pages/aiDaily/useAiDailyAutoTrigger";
import { useInfiniteAutoExtend } from "@/pages/aiDaily/infiniteService";
import SceneHome from "./components/sceneHome";
import { SCENE_COLORS } from "./components/sceneHome/palette";

function Home() {
    useAiDailyAutoTrigger();
    useInfiniteAutoExtend();

    return (
        <SafeAreaView edges={["top"]} style={styles.appWrapper}>
            <StatusBar backgroundColor="transparent" barStyle="light-content" />
            <HorizontalSafeAreaView style={globalStyle.flex1}>
                <SceneHome />
            </HorizontalSafeAreaView>
            <MusicBar scene />
        </SafeAreaView>
    );
}

const renderDrawerContent = (props: any) => <HomeDrawer {...props} />;

const LeftDrawer = createDrawerNavigator();
export default function App() {
    return (
        <LeftDrawer.Navigator
            screenOptions={{
                headerShown: false,
                drawerStyle: {
                    width: "84%",
                    backgroundColor: SCENE_COLORS.bg,
                },
                overlayColor: "rgba(0, 0, 0, 0.55)",
            }}
            initialRouteName="HOME-MAIN"
            drawerContent={renderDrawerContent}>
            <LeftDrawer.Screen name="HOME-MAIN" component={Home} />
        </LeftDrawer.Navigator>
    );
}

const styles = StyleSheet.create({
    appWrapper: {
        flexDirection: "column",
        flex: 1,
        backgroundColor: SCENE_COLORS.bg,
    },
});
