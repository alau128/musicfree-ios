import Theme from "@/core/theme";
import { getThemeSpec, IThemeSpec } from "./themeSpecData";

export * from "./themeSpecData";

export function useThemeSpec(): IThemeSpec {
    const theme = Theme.useTheme();
    return getThemeSpec(theme.id);
}