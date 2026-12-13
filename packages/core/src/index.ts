export const PRODUCT_NAME = "BananaHub";
export * from "./types";
export * from "./ports";
export * from "./config";
export * from "./match";
export * from "./policy";
export * from "./search";
export const emptyRuntime = (): import("./types").Runtime => ({
  presence: {},
  transitions: [],
  awakeUntil: {},
  activeTabs: {},
  lastURLs: {},
  lastActive: {},
  lastAudible: {},
  visited: {},
  activity: [],
  unread: {},
  usage: {},
  sleeps: 0,
  duplicates: 0,
});

export * from "./branding";

export * from "./presence";
