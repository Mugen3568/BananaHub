import { defineConfig } from "wxt";
import { PRODUCT_NAME } from "@bananahub/core";
export default defineConfig({
  vite: () => ({ esbuild: { jsx: "automatic", jsxImportSource: "preact" } }),
  manifest: ({ browser }) => ({
    name: PRODUCT_NAME,
    description: "A local-first hub for your web apps.",
    permissions: [
      "tabs",
      "storage",
      "alarms",
      ...(browser === "firefox" ? [] : ["favicon" as const]),
    ],
    icons: {
      16: "icons/banana-16.png",
      32: "icons/banana-32.png",
      48: "icons/banana-48.png",
      128: "icons/banana-128.png",
    },
    action: {
      default_icon: {
        16: "icons/banana-16.png",
        32: "icons/banana-32.png",
        48: "icons/banana-48.png",
      },
    },
    commands: {
      _execute_action: {
        suggested_key: { default: "Alt+Shift+Space" },
        description: "Open hub palette",
      },
    },
    ...(browser === "firefox"
      ? {
          browser_specific_settings: {
            gecko: {
              id: "bananahub@local.invalid",
              data_collection_permissions: { required: ["none" as const] },
            },
          },
        }
      : {}),
  }),
});
