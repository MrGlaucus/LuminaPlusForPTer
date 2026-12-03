import type { ThemeSettings } from "@/types/komari";
import { normalizeTrafficResetDays } from "@/utils/trafficReset";
import {
  DEFAULT_BACKGROUND_ALIGNMENT,
  DEFAULT_BACKGROUND_VIDEO_URL,
  DEFAULT_SURFACE_OPACITY,
  normalizeBackgroundAlignment,
  normalizeBackgroundUrl,
  normalizeBackgroundVideoUrl,
  normalizeSurfaceOpacity,
} from "@/utils/background";
import {
  DEFAULT_COST_RATE_API_URL,
  normalizeCostIgnoredNodes,
  normalizeCostPremiums,
  normalizeCostRateApiUrl,
  type CostPremiumEntry,
} from "@/utils/cost";
import { normalizeNodeIdentityList } from "@/utils/nodeIdentity";
import { normalizeHomeGroupOrder, normalizeHomeRegionOrder } from "@/utils/homeNodes";
import {
  HOME_SORT_NATURAL_DIRECTION,
  isHomeSortDirection,
  isHomeSortField,
  type HomeSortDirection,
  type HomeSortField,
} from "@/utils/homeSort";
import {
  normalizeHomepageMultiPingTaskIds,
  normalizeHomepageMultiPingNodeTaskIds,
  normalizeHomepagePingTaskBindings,
  type HomepageMultiPingNodeTaskIds,
  type HomepagePingTaskBindings,
} from "@/utils/pingTasks";
import {
  normalizeNodeMerchantLinks,
  type NodeMerchantLinks,
} from "@/utils/merchantLinks";

export type Appearance = "system" | "light" | "dark";
export type NodeViewMode = "large" | "compact" | "mini" | "list";
export type BackgroundMediaType = "image" | "video";
export type AmbientEffect =
  | "sakura"
  | "rain"
  | "snow"
  | "leaves"
  | "confetti"
  | "fireworks";

export const AMBIENT_EFFECTS: readonly AmbientEffect[] = [
  "sakura",
  "rain",
  "snow",
  "leaves",
  "confetti",
  "fireworks",
];

export interface ResolvedThemeSettings {
  defaultAppearance: Appearance;
  desktopNodeViewMode: NodeViewMode;
  mobileNodeViewMode: NodeViewMode;
  enableAdminButton: boolean;
  hideAdminEntryWhenLoggedOut: boolean;
  showPingChart: boolean;
  homepagePingBindings: HomepagePingTaskBindings;
  enableHomepageMultiPing: boolean;
  homepageMultiPingTaskIds: number[];
  homepageMultiPingNodeTaskIds: HomepageMultiPingNodeTaskIds;
  fakePingForUnbound: boolean;
  enableHomeHeaderAutoHide: boolean;
  homeHeaderVisibleSeconds: number;
  showHomeOverview: boolean;
  showGroupTabs: boolean;
  showRegionBar: boolean;
  showCardGroup: boolean;
  showProviderLogo: boolean;
  providerOnlineLookup: boolean;
  homeGroupOrder: string[];
  homeDefaultGroup: string;
  homeRegionOrder: string[];
  enableHomeSort: boolean;
  homeSortField: HomeSortField;
  homeSortDirection: HomeSortDirection;
  showCostsToGuests: boolean;
  showCostSummary: boolean;
  showCostSummaryFloatingButton: boolean;
  showOverviewRatings: boolean;
  showTrafficRating: boolean;
  showBandwidthRating: boolean;
  showAssetRating: boolean;
  showTodayTrafficRating: boolean;
  trafficRatingLabels: string;
  bandwidthRatingLabels: string;
  assetRatingLabels: string;
  todayTrafficRatingLabels: string;
  compactShowTrafficTotal: boolean;
  compactShowBilling: boolean;
  compactShowUptime: boolean;
  showConnections: boolean;
  showTodayTrafficPopover: boolean;
  showTodayTrafficCard: boolean;
  showTrafficCard: boolean;
  showMerchantLinks: boolean;
  nodeMerchantLinks: NodeMerchantLinks;
  trafficResetDays: Record<string, number>;
  hiddenNodes: string[];
  costIgnoredNodes: string[];
  costPremiums: Record<string, CostPremiumEntry>;
  costRateApiUrl: string;
  enableBackgroundImage: boolean;
  enableMapBackground: boolean;
  backgroundMediaType: BackgroundMediaType;
  backgroundImage: string;
  backgroundImageMobile: string;
  backgroundVideo: string;
  backgroundVideoDark: string;
  backgroundAlignment: string;
  surfaceOpacity: number;
  enableAmbientEffect: boolean;
  ambientEffect: AmbientEffect;
}

export const DEFAULT_THEME_SETTINGS: ResolvedThemeSettings = {
  defaultAppearance: "system",
  desktopNodeViewMode: "large",
  mobileNodeViewMode: "compact",
  enableAdminButton: true,
  hideAdminEntryWhenLoggedOut: false,
  showPingChart: true,
  homepagePingBindings: {},
  enableHomepageMultiPing: false,
  homepageMultiPingTaskIds: [],
  homepageMultiPingNodeTaskIds: {},
  fakePingForUnbound: false,
  enableHomeHeaderAutoHide: false,
  homeHeaderVisibleSeconds: 10,
  showHomeOverview: true,
  showGroupTabs: true,
  showRegionBar: true,
  showCardGroup: true,
  // 默认关闭(需手动开启):厂商识别基于节点元数据关键词,可能误报,由站长确认后开启。
  showProviderLogo: false,
  // 默认开:本地识别命中不了时用 IP 在线查询 ASN/组织名补全;关闭后仅走本地关键词。
  providerOnlineLookup: true,
  homeGroupOrder: [],
  homeDefaultGroup: "",
  homeRegionOrder: [],
  enableHomeSort: true,
  homeSortField: "default",
  homeSortDirection: HOME_SORT_NATURAL_DIRECTION.default,
  showCostsToGuests: true,
  showCostSummary: true,
  showCostSummaryFloatingButton: true,
  showOverviewRatings: true,
  showTrafficRating: true,
  showBandwidthRating: true,
  showAssetRating: true,
  showTodayTrafficRating: true,
  trafficRatingLabels: "",
  bandwidthRatingLabels: "",
  assetRatingLabels: "",
  todayTrafficRatingLabels: "",
  compactShowTrafficTotal: true,
  compactShowBilling: true,
  compactShowUptime: true,
  showConnections: false,
  showTodayTrafficPopover: true,
  showTodayTrafficCard: true,
  // 默认关闭(需手动开启):累计流量与实时带宽在总览区并列,默认只保留带宽卡。
  showTrafficCard: false,
  showMerchantLinks: false,
  nodeMerchantLinks: {},
  trafficResetDays: {},
  hiddenNodes: [],
  costIgnoredNodes: [],
  costPremiums: {},
  costRateApiUrl: DEFAULT_COST_RATE_API_URL,
  enableBackgroundImage: true,
  enableMapBackground: false,
  backgroundMediaType: "image",
  backgroundImage: "",
  backgroundImageMobile: "",
  backgroundVideo: DEFAULT_BACKGROUND_VIDEO_URL,
  backgroundVideoDark: "",
  backgroundAlignment: DEFAULT_BACKGROUND_ALIGNMENT,
  surfaceOpacity: DEFAULT_SURFACE_OPACITY,
  enableAmbientEffect: false,
  ambientEffect: "sakura",
};

export function isAppearance(value: unknown): value is Appearance {
  return value === "system" || value === "light" || value === "dark";
}

function normalizeAppearance(
  value: unknown,
  fallback: Appearance = DEFAULT_THEME_SETTINGS.defaultAppearance,
): Appearance {
  return isAppearance(value) ? value : fallback;
}

export function isNodeViewMode(value: unknown): value is NodeViewMode {
  return value === "large" || value === "compact" || value === "mini" || value === "list";
}

function normalizeNodeViewMode(
  value: unknown,
  fallback: NodeViewMode,
): NodeViewMode {
  if (isNodeViewMode(value)) return value;
  // 未知旧字符串统一落到小卡，避免升级后出现无选中项。
  return typeof value === "string" && value.length > 0 ? "compact" : fallback;
}

function enabledUnlessFalse(value: unknown) {
  return value !== false;
}

export function normalizeHomeHeaderVisibleSeconds(value: unknown) {
  const seconds =
    typeof value === "number"
      ? value
      : typeof value === "string"
        ? Number.parseFloat(value)
        : Number.NaN;
  if (!Number.isFinite(seconds)) return DEFAULT_THEME_SETTINGS.homeHeaderVisibleSeconds;
  return Math.min(3600, Math.max(1, Math.round(seconds)));
}

export function shouldShowAdminEntry(
  settings: Pick<
    ResolvedThemeSettings,
    "enableAdminButton" | "hideAdminEntryWhenLoggedOut"
  >,
  loggedIn: boolean,
) {
  // enableAdminButton 是旧版隐藏字段，继续保留其全局禁用语义；新设置只对未登录访客生效。
  return (
    settings.enableAdminButton &&
    (loggedIn || !settings.hideAdminEntryWhenLoggedOut)
  );
}

export function canViewCosts(
  settings: Pick<ResolvedThemeSettings, "showCostsToGuests">,
  loggedIn: boolean,
) {
  return loggedIn || settings.showCostsToGuests;
}

function normalizePlainText(value: unknown) {
  return typeof value === "string" ? value : "";
}

function normalizeBackgroundMediaType(value: unknown): BackgroundMediaType {
  return value === "video" ? "video" : "image";
}

export function isAmbientEffect(value: unknown): value is AmbientEffect {
  return typeof value === "string" && AMBIENT_EFFECTS.includes(value as AmbientEffect);
}

function normalizeAmbientEffect(value: unknown): AmbientEffect {
  return isAmbientEffect(value) ? value : DEFAULT_THEME_SETTINGS.ambientEffect;
}

// 管理员默认排序:字段非法回落 default;方向非法时回落该字段的自然方向(文本升、数值降)。
function normalizeHomeSortDefault(
  field: unknown,
  direction: unknown,
): { homeSortField: HomeSortField; homeSortDirection: HomeSortDirection } {
  const homeSortField = isHomeSortField(field) ? field : "default";
  return {
    homeSortField,
    homeSortDirection: isHomeSortDirection(direction)
      ? direction
      : HOME_SORT_NATURAL_DIRECTION[homeSortField],
  };
}

export function normalizeThemeSettings(
  settings: (ThemeSettings & Record<string, unknown>) | null | undefined,
): ResolvedThemeSettings {
  const homepageMultiPingTaskIds = normalizeHomepageMultiPingTaskIds(
    settings?.homepageMultiPingTaskIds,
  );
  return {
    defaultAppearance: normalizeAppearance(settings?.defaultAppearance),
    desktopNodeViewMode: normalizeNodeViewMode(
      settings?.desktopNodeViewMode,
      DEFAULT_THEME_SETTINGS.desktopNodeViewMode,
    ),
    mobileNodeViewMode: normalizeNodeViewMode(
      settings?.mobileNodeViewMode,
      DEFAULT_THEME_SETTINGS.mobileNodeViewMode,
    ),
    enableAdminButton: enabledUnlessFalse(settings?.enableAdminButton),
    hideAdminEntryWhenLoggedOut:
      settings?.hideAdminEntryWhenLoggedOut === true,
    showPingChart: enabledUnlessFalse(settings?.showPingChart),
    homepagePingBindings: normalizeHomepagePingTaskBindings(settings?.homepagePingBindings),
    // 保留开关原值，让管理页能呈现并修复不完整配置；首页消费方仅在任务恰好为三项时启用。
    enableHomepageMultiPing: settings?.enableHomepageMultiPing === true,
    homepageMultiPingTaskIds,
    homepageMultiPingNodeTaskIds: normalizeHomepageMultiPingNodeTaskIds(
      settings?.homepageMultiPingNodeTaskIds,
    ),
    // 默认关闭(需手动开启):给访客展示的是模拟数据,必须由站长显式决定。
    fakePingForUnbound: settings?.fakePingForUnbound === true,
    enableHomeHeaderAutoHide: settings?.enableHomeHeaderAutoHide === true,
    homeHeaderVisibleSeconds: normalizeHomeHeaderVisibleSeconds(
      settings?.homeHeaderVisibleSeconds,
    ),
    showHomeOverview: enabledUnlessFalse(settings?.showHomeOverview),
    showGroupTabs: enabledUnlessFalse(settings?.showGroupTabs),
    showRegionBar: enabledUnlessFalse(settings?.showRegionBar),
    showCardGroup: enabledUnlessFalse(settings?.showCardGroup),
    showProviderLogo: settings?.showProviderLogo === true,
    providerOnlineLookup: enabledUnlessFalse(settings?.providerOnlineLookup),
    homeGroupOrder: normalizeHomeGroupOrder(settings?.homeGroupOrder),
    homeDefaultGroup: typeof settings?.homeDefaultGroup === "string"
      ? settings.homeDefaultGroup.trim().slice(0, 200)
      : "",
    homeRegionOrder: normalizeHomeRegionOrder(settings?.homeRegionOrder),
    enableHomeSort: enabledUnlessFalse(settings?.enableHomeSort),
    ...normalizeHomeSortDefault(settings?.homeSortField, settings?.homeSortDirection),
    // 默认公开以保持存量站点升级后的展示行为；站长可显式关闭访客费用展示。
    showCostsToGuests: enabledUnlessFalse(settings?.showCostsToGuests),
    showCostSummary: enabledUnlessFalse(settings?.showCostSummary),
    showCostSummaryFloatingButton: enabledUnlessFalse(settings?.showCostSummaryFloatingButton),
    showOverviewRatings: enabledUnlessFalse(settings?.showOverviewRatings),
    showTrafficRating: enabledUnlessFalse(settings?.showTrafficRating),
    showBandwidthRating: enabledUnlessFalse(settings?.showBandwidthRating),
    showAssetRating: enabledUnlessFalse(settings?.showAssetRating),
    showTodayTrafficRating: enabledUnlessFalse(settings?.showTodayTrafficRating),
    trafficRatingLabels: normalizePlainText(settings?.trafficRatingLabels),
    bandwidthRatingLabels: normalizePlainText(settings?.bandwidthRatingLabels),
    assetRatingLabels: normalizePlainText(settings?.assetRatingLabels),
    todayTrafficRatingLabels: normalizePlainText(settings?.todayTrafficRatingLabels),
    compactShowTrafficTotal: enabledUnlessFalse(settings?.compactShowTrafficTotal),
    compactShowBilling: enabledUnlessFalse(settings?.compactShowBilling),
    compactShowUptime: enabledUnlessFalse(settings?.compactShowUptime),
    // 默认关闭(需手动开启):连接数是个小众指标,很多 agent 也不上报,所以只在显式启用时才显示。
    showConnections: settings?.showConnections === true,
    showTodayTrafficPopover: enabledUnlessFalse(settings?.showTodayTrafficPopover),
    showTodayTrafficCard: enabledUnlessFalse(settings?.showTodayTrafficCard),
    // 默认关闭(需手动开启):与连接数同理,总览卡只在显式启用时才显示。
    showTrafficCard: settings?.showTrafficCard === true,
    // 默认关闭：只有站长显式开启后，卡片标题操作区才展示商家入口。
    showMerchantLinks: settings?.showMerchantLinks === true,
    nodeMerchantLinks: normalizeNodeMerchantLinks(settings?.nodeMerchantLinks),
    trafficResetDays: normalizeTrafficResetDays(settings?.trafficResetDays),
    hiddenNodes: normalizeNodeIdentityList(settings?.hiddenNodes),
    costIgnoredNodes: normalizeCostIgnoredNodes(settings?.costIgnoredNodes),
    costPremiums: normalizeCostPremiums(settings?.costPremiums),
    costRateApiUrl: normalizeCostRateApiUrl(settings?.costRateApiUrl),
    // 默认开:让已配置背景图的存量站点升级后行为不变;关闭 = 保留 URL 但不加载背景图。
    enableBackgroundImage: enabledUnlessFalse(settings?.enableBackgroundImage),
    enableMapBackground: settings?.enableMapBackground === true,
    backgroundMediaType: normalizeBackgroundMediaType(settings?.backgroundMediaType),
    backgroundImage: normalizeBackgroundUrl(settings?.backgroundImage),
    backgroundImageMobile: normalizeBackgroundUrl(settings?.backgroundImageMobile),
    backgroundVideo:
      normalizeBackgroundVideoUrl(settings?.backgroundVideo) || DEFAULT_BACKGROUND_VIDEO_URL,
    backgroundVideoDark: normalizeBackgroundVideoUrl(settings?.backgroundVideoDark),
    backgroundAlignment: normalizeBackgroundAlignment(settings?.backgroundAlignment),
    surfaceOpacity: normalizeSurfaceOpacity(settings?.surfaceOpacity),
    // 环境动效默认关闭；保存的预设仍会保留，方便站长关闭后再次开启。
    enableAmbientEffect: settings?.enableAmbientEffect === true,
    ambientEffect: normalizeAmbientEffect(settings?.ambientEffect),
  };
}
