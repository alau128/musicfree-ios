import React, { useEffect, useState } from "react";
import { ScrollView, ScrollViewProps } from "react-native";

/**
 * 修复 RN 0.76 旧架构 Android 回归（facebook/react-native#48822）：
 * 与 Modal 同一帧首次挂载的 ScrollView 不能滑动（即使已设置 flex:1）。
 * Modal 在 Android 上隐藏时会卸载子节点，这里等 Dialog 完成首次窗口测量后
 * 再挂载 ScrollView，每次打开 Modal 都会重新走一遍，保证可滑动。
 */
export default function ModalScrollView(props: ScrollViewProps) {
    const [ready, setReady] = useState(false);
    useEffect(() => {
        const timer = setTimeout(() => setReady(true), 60);
        return () => clearTimeout(timer);
    }, []);
    if (!ready) {
        return null;
    }
    return <ScrollView {...props} />;
}