import { createTheme } from "@mantine/core";

export const theme = createTheme({
  primaryColor: "violet",
  fontFamily:
    "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif",
  headings: {
    fontFamily:
      "Inter, -apple-system, BlinkMacSystemFont, Segoe UI, Roboto, sans-serif",
  },
  colors: {
    // Custom colors matching the original design
    violet: [
      "#f3f0ff",
      "#e9e2ff",
      "#d4c5ff",
      "#bea6ff",
      "#a688ff",
      "#9970ff",
      "#8c5cf6", // Primary color
      "#7c3aed",
      "#6d28d9",
      "#5b21b6",
    ],
    emerald: [
      "#ecfdf5",
      "#d1fae5",
      "#a7f3d0",
      "#6ee7b7",
      "#34d399",
      "#10b981",
      "#059669",
      "#047857",
      "#065f46",
      "#064e3b",
    ],
  },
  components: {
    AppShell: {
      styles: {
        main: {
          backgroundColor: "var(--mantine-color-gray-0)",
        },
      },
    },
    Card: {
      defaultProps: {
        shadow: "sm",
        radius: "md",
        withBorder: true,
      },
      styles: {
        root: {
          backgroundColor: "white",
          border: "1px solid var(--mantine-color-gray-2)",
        },
      },
    },
    Button: {
      defaultProps: {
        radius: "md",
      },
    },
    TextInput: {
      defaultProps: {
        radius: "md",
      },
    },
    Select: {
      defaultProps: {
        radius: "md",
      },
    },
    Table: {
      styles: {
        thead: {
          backgroundColor: "var(--mantine-color-gray-0)",
        },
      },
    },
  },
});
