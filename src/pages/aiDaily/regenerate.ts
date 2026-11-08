import { Alert } from "react-native";
import Toast from "@/utils/toast";
import {
    isAiDailyRunning,
    regenerateToday,
} from "./aiDailyService";

export function confirmRegenerateToday() {
    Alert.alert("重新生成日推", "会替换今天的 AI 日推歌单，确定重新生成吗？", [
        { text: "取消", style: "cancel" },
        {
            text: "重新生成",
            style: "destructive",
            onPress: () => {
                if (isAiDailyRunning()) {
                    Toast.warn("正在生成中，请稍候");
                    return;
                }
                regenerateToday().catch(e => {
                    Toast.warn(
                        e?.message ? `重新生成失败：${e.message}` : "重新生成失败，请重试",
                    );
                });
            },
        },
    ]);
}