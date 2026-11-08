import { showPanel } from "@/components/panels/usePanel";
import TrackPlayer from "@/core/trackPlayer";
import PersistStatus from "@/utils/persistStatus";
import Toast from "@/utils/toast";

/**
 * 打开倍速面板并接入真实播放速率。
 * 主题播放器 / 设置页统一走这里, 避免 showPanel("PlayRate") 缺少回调。
 */
export function openPlayRatePanel() {
    showPanel("PlayRate", {
        async onRatePress(newRate: number) {
            const current = PersistStatus.get("music.rate");
            if (newRate === current) {
                return;
            }
            try {
                await TrackPlayer.setRate(newRate / 100);
                PersistStatus.set("music.rate", newRate);
            } catch {
                Toast.warn("当前音源不支持倍速调节");
            }
        },
    });
}