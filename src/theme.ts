import {
  ActionIcon,
  Alert,
  Badge,
  createTheme,
  CSSVariablesResolver,
  Fieldset,
  Menu,
  Modal,
  Tooltip,
} from "@mantine/core"

export const theme = createTheme({
  fontFamily:
    "IBM Plex Sans Hebrew, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif",
  colors: {
    primary: [
      "#f5efff",
      "#e6dcf2",
      "#c9b6e3",
      "#ac8ed3",
      "#946cc6",
      "#8456be",
      "#7d4bbb",
      "#6b3da5",
      "#5f3594",
      "#522d84",
    ],
    dark: [
      "#ededed",
      "#c8c8cc",
      "#a9a9ae",
      "#929298",
      "#3d3d41",
      "#2a2a2d",
      "#1f1f22",
      "#141415",
      "#101011",
      "#0b0b0c",
    ],
  },
  primaryColor: "primary",
  primaryShade: { light: 8, dark: 6 },
  defaultRadius: 8,
  cursorType: "pointer",
  activeClassName: "press",
  components: {
    ActionIcon: ActionIcon.extend({
      defaultProps: { variant: "subtle", color: "gray", size: "lg" },
    }),
    Alert: Alert.extend({ defaultProps: { variant: "light" } }),
    Badge: Badge.extend({
      defaultProps: { variant: "light", size: "lg", tt: "none", fw: 500 },
    }),
    Fieldset: Fieldset.extend({ defaultProps: { radius: 12 } }),
    Menu: Menu.extend({
      defaultProps: {
        shadow: "md",
        position: "bottom-end",
        transitionProps: { transition: "pop-top-right", duration: 150 },
      },
    }),
    Modal: Modal.extend({ defaultProps: { radius: 12, centered: true } }),
    Tooltip: Tooltip.extend({
      defaultProps: {
        openDelay: 400,
        multiline: true,
        maw: 280,
        events: { hover: true, focus: true, touch: false },
      },
    }),
  },
})

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {
    "--mantine-color-body": "#fafafa",
    "--mantine-color-text": "#171717",
    "--mantine-color-dimmed": "#5c5c5c",
    "--mantine-color-placeholder": "#6b6b6b",
    "--mantine-color-anchor": "#5f3594",
    "--mantine-color-default-border": "rgba(23, 23, 23, 0.18)",
    "--surface": "#fff",
    "--raised": "#f2f2f3",
    "--line": "rgba(23, 23, 23, 0.1)",
    "--field-line": "rgba(23, 23, 23, 0.22)",
    "--accent-text": "#5f3594",
    "--accent-soft": "#f3eefa",
    "--canvas": "#f0f2f5",
    "--toolbar": "#e7ebf2",
  },
  dark: {
    "--mantine-color-text": "#ededed",
    "--mantine-color-dimmed": "#a9a9ae",
    "--mantine-color-anchor": "#c9b6e3",
    "--mantine-color-default-border": "rgba(237, 237, 237, 0.18)",
    "--surface": "#19191b",
    "--raised": "#232325",
    "--line": "rgba(237, 237, 237, 0.1)",
    "--field-line": "rgba(237, 237, 237, 0.24)",
    "--accent-text": "#c9b6e3",
    "--accent-soft": "#2a2333",
    "--canvas": "#0f0f10",
    "--toolbar": "#232325",
  },
})
