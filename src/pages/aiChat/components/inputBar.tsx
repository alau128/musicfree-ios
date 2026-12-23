import IconButton from "@/components/base/iconButton";
import { useCurrentMusic } from "@/core/trackPlayer";
import useColors from "@/hooks/useColors";
import rpx from "@/utils/rpx";
import Color from "color";
import React, { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { useChatTheme } from "../chatTheme";

interface IInputBarProps {
  onSend: (text: string) => void;
  disabled?: boolean;
}

/** 底部输入栏: 文本输入 + 发送按钮 */
export default function InputBar(props: IInputBarProps) {
    const { onSend, disabled } = props;
    const colors = useColors();
    const { variant, scene } = useChatTheme();
    const music = useCurrentMusic();
    const [text, setText] = useState("");

    function send() {
        const value = text.trim();
        if (!value || disabled) {
            return;
        }
        setText("");
        onSend(value);
    }

    const placeholder =
        variant === "orbit"
            ? "INPUT SIGNAL / 想听什么…"
            : variant === "cinema"
                ? "告诉礼宾你想看哪一场…"
                : variant === "paper"
                    ? "写一张点唱单…"
                    : variant === "disc" || variant === "pod"
                        ? "说一句话点歌…"
                        : "想听什么歌？说说你现在的心情…";

    const wrapperBg = variant === "mono" ? colors.pageBackground ?? colors.background : scene.bg;
    const inputBoxStyle =
        variant === "cupertino"
            ? {
                backgroundColor: scene.surface,
                borderWidth: 1,
                borderColor: scene.line,
                borderRadius: rpx(44),
                paddingHorizontal: rpx(24),
                minHeight: rpx(84),
            }
            : variant === "orbit"
                ? {
                    backgroundColor: "transparent",
                    borderWidth: 1,
                    borderColor: scene.line,
                    borderRadius: rpx(2),
                    paddingHorizontal: rpx(18),
                    minHeight: rpx(78),
                }
                : variant === "cinema"
                    ? {
                        backgroundColor: scene.raised,
                        borderWidth: 1,
                        borderColor: scene.lineStrong,
                        borderRadius: rpx(6),
                        paddingHorizontal: rpx(20),
                        minHeight: rpx(80),
                    }
                    : variant === "paper"
                        ? {
                            backgroundColor: scene.surface,
                            borderWidth: 1,
                            borderColor: scene.line,
                            borderStyle: "dashed" as const,
                            borderRadius: rpx(2),
                            paddingHorizontal: rpx(20),
                            minHeight: rpx(80),
                        }
                        : variant === "disc"
                            ? {
                                backgroundColor: "#06141B",
                                borderWidth: 1,
                                borderColor: "rgba(127,230,255,0.3)",
                                borderRadius: rpx(18),
                                paddingHorizontal: rpx(24),
                                minHeight: rpx(84),
                            }
                            : variant === "pod"
                                ? {
                                    backgroundColor: "#ECE9E3",
                                    borderWidth: 1,
                                    borderColor: "rgba(86,78,64,0.08)",
                                    borderRadius: rpx(20),
                                    paddingHorizontal: rpx(24),
                                    minHeight: rpx(84),
                                }
                                : {
                                    backgroundColor: colors.placeholder,
                                    borderRadius: rpx(36),
                                    paddingHorizontal: rpx(20),
                                    minHeight: rpx(72),
                                };

    const inputColor =
        variant === "mono"
            ? colors.text
            : variant === "disc"
                ? "#C8F4FF"
                : scene.text;
    const placeholderColor =
        variant === "mono"
            ? Color(colors.text).alpha(0.5).toString()
            : variant === "disc"
                ? "rgba(143,232,255,0.45)"
                : scene.text3;
    const sendColor =
        variant === "mono"
            ? colors.textHighlight ?? colors.primary
            : variant === "disc"
                ? "#7FE6FF"
                : variant === "pod"
                    ? "#2E6BE6"
                    : scene.lime;

    return (
        <View
            style={[
                styles.wrapper,
                {
                    backgroundColor: wrapperBg,
                    paddingBottom:
                        variant === "paper" && music ? rpx(150) : rpx(20),
                },
            ]}>
            <View style={[styles.inputBox, inputBoxStyle]}>
                <TextInput
                    style={[
                        styles.input,
                        {
                            color: inputColor,
                            fontFamily:
                                variant === "orbit" || variant === "cinema"
                                    ? "monospace"
                                    : variant === "paper"
                                        ? "NotoSerifSC"
                                        : undefined,
                        },
                    ]}
                    value={text}
                    onChangeText={setText}
                    placeholder={placeholder}
                    placeholderTextColor={placeholderColor}
                    onSubmitEditing={send}
                    returnKeyType="send"
                />
                <IconButton
                    name="arrow-up-tray"
                    sizeType="normal"
                    color={sendColor}
                    onPress={send}
                />
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        paddingHorizontal: rpx(24),
        paddingTop: rpx(12),
        paddingBottom: rpx(20),
    },
    inputBox: {
        flexDirection: "row",
        alignItems: "center",
    },
    input: {
        flex: 1,
        fontSize: rpx(28),
        paddingVertical: 0,
    },
});