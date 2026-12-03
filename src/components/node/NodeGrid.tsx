import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronDown, CircleDollarSign } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import {
  useAllNodeMeta,
  useHomeNodeSummaries,
  useNodeOnlineSummaries,
  useNodeStoreStatus,
} from "@/hooks/useNode";
import { useHomepagePingOverview } from "@/hooks/usePingOverview";
import { usePublicConfig } from "@/hooks/usePublicConfig";
import { useThemeSettings } from "@/hooks/useThemeSettings";
import { useViewMode } from "@/hooks/useViewMode";
import {
  formatBytes,
  formatByteRate,
  formatByteRateLabel,
} from "@/utils/format";
import { calculateCostSummary, formatCnyMoney, getExchangeRates } from "@/utils/cost";
import { useHiddenNodeUuids } from "@/hooks/useVisibleNodes";
import {
  getHomeGroupLabel,
  getHomeGroupOptions,
  getHomeRegionOptions,
  HOME_ALL_GROUP,
  HOME_ALL_REGION,
  resolveDefaultHomeGroup,
  sortHomeGroupOptions,
  summarizeHomeOverview,
  type HomeOverview,
} from "@/utils/homeNodes";
import { getDisplayRegionCode } from "@/utils/geo";
import { useHomeSort } from "@/hooks/useHomeSort";
import { useHomeNodeOrder } from "@/hooks/useHomeNodeOrder";
import { useHomeFilterOrder } from "@/hooks/useHomeFilterOrder";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import {
  HOME_SORT_NATURAL_DIRECTION,
  sortFieldNeedsLiveSummaries,
} from "@/utils/homeSort";
import { useHourlyClock, useMinuteClock } from "@/hooks/useClock";
import { MOBILE_VIEWPORT_QUERY } from "@/utils/mediaQuery";
import { preloadAssetsPage } from "@/services/assetsPageLoader";
import {
  TodayTrafficStatsProvider,
  useTodayTrafficStats,
} from "@/hooks/useTodayTrafficStats";
import { TodayTrafficDialog } from "@/components/traffic/TodayTrafficDialog";
import { HomeSortControl } from "./HomeSortControl";
import { GroupTabs, RegionTabs } from "./HomeFilterTabs";
import {
  getOverviewRating,
  type OverviewRating,
} from "@/utils/overviewRating";
import { CompactNodeCard } from "./CompactNodeCard";
import { MiniNodeCard } from "./MiniNodeCard";
import { NodeCard } from "./NodeCard";
import { NodeListView } from "./NodeListView";
import { MobileNodeListView } from "./MobileNodeListView";
import { TodayTrafficDialogContext } from "./NodeTodayTrafficPopover";
import { RenewalReminder } from "./RenewalReminder";
import { canViewCosts, type NodeViewMode } from "@/utils/themeSettings";
import type { RenewalReminderSource } from "@/utils/renewalReminder";

const NodeMapBackground = lazy(() =>
  import("./NodeMapBackground").then((module) => ({ default: module.NodeMapBackground })),
);

// 卡片视图网格密度；列表档由独立组件布局。
const GRID_LAYOUT: Record<NodeViewMode, { className: string; minColumnWidth: number }> = {
  large: { className: "grid gap-4 xl:gap-5", minColumnWidth: 360 },
  compact: { className: "grid gap-3 xl:gap-4", minColumnWidth: 340 },
  mini: { className: "grid gap-3 xl:gap-3.5", minColumnWidth: 260 },
  // 占位以满足 Record 穷尽。
  list: { className: "", minColumnWidth: 0 },
};

type MiniGridStyle = CSSProperties & { "--mini-card-min-width": string };

// 标准 UUID 不含逗号，可安全拼成稳定签名。
const UUID_KEY_SEPARATOR = ",";

type IdleCapableWindow = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
  cancelIdleCallback?: (handle: number) => void;
};

function formatCompactBytes(value: number): string {
  const [amount, unit = "B"] = formatBytes(value).split(" ");
  return `${amount}${unit[0]}`;
}

// 今日流量卡「统计至」时间，与统计页同格式。
const TODAY_TIME_FORMATTER = new Intl.DateTimeFormat("zh-CN", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

// 站点铭牌由 CSS 放进 AppShell 顶部留白，不占概览卡内容流。
function HomeBrand({ siteName }: { siteName: string }) {
  return (
    <header className="home-brand" aria-label="站点名称">
      <h1 className="home-brand-title" title={siteName}>
        {siteName}
      </h1>
    </header>
  );
}

function HomeOverviewCards({
  includeHidden,
  hiddenUuids,
  costSummary,
  costLoading,
  showOverviewRatings,
  showTrafficRating,
  showBandwidthRating,
  showAssetRating,
  showTodayTrafficRating,
  trafficRatingLabels,
  bandwidthRatingLabels,
  assetRatingLabels,
  todayTrafficRatingLabels,
  showCosts,
  showDetailButton,
  renewalNodes,
  showTodayTrafficCard,
  showTrafficCard,
  todayTrafficUuids,
  onOpenTodayTraffic,
  dense,
  mapBackground,
}: {
  includeHidden: boolean;
  hiddenUuids: ReadonlySet<string>;
  costSummary: { monthlyCny: number } | null;
  costLoading: boolean;
  dense: boolean;
  mapBackground: boolean;
  showOverviewRatings: boolean;
  showTrafficRating: boolean;
  showBandwidthRating: boolean;
  showAssetRating: boolean;
  showTodayTrafficRating: boolean;
  trafficRatingLabels: string;
  bandwidthRatingLabels: string;
  assetRatingLabels: string;
  todayTrafficRatingLabels: string;
  showCosts: boolean;
  showDetailButton: boolean;
  renewalNodes: RenewalReminderSource[];
  showTodayTrafficCard: boolean;
  showTrafficCard: boolean;
  todayTrafficUuids: string[];
  onOpenTodayTraffic: (anchorRect: DOMRect) => void;
}) {
  // 仅总览卡自身订阅高频实时摘要，避免非网速排序时每次 2s 带宽 tick 触发整页 NodeGrid 重渲染。
  const summaries = useHomeNodeSummaries();
  const overview = useMemo<HomeOverview>(() => {
    const visibleSummaries = summaries.filter(
      (node) => (includeHidden || !node.hidden) && !hiddenUuids.has(node.uuid),
    );
    return summarizeHomeOverview(visibleSummaries);
  }, [hiddenUuids, includeHidden, summaries]);
  const [trafficValue, trafficUnit] = formatBytes(
    overview.trafficUp + overview.trafficDown,
  ).split(" ");
  // 带宽卡与今日流量卡同为左右分栏:上行大字号主视觉,下行小字号次级;评级以上行为准。
  const upRate = formatByteRate(overview.netUp);
  const downRate = formatByteRate(overview.netDown);
  const bandwidthDetailLabel = `上行 ${formatByteRateLabel(overview.netUp)} · 下行 ${formatByteRateLabel(overview.netDown)}`;
  const downRateLabel = formatByteRateLabel(overview.netDown);
  const onlinePct =
    overview.totalNodes > 0 ? (overview.onlineNodes / overview.totalNodes) * 100 : 0;
  const offlinePct =
    overview.totalNodes > 0 ? (overview.offlineNodes / overview.totalNodes) * 100 : 0;
  // 卡片只展示一个数字:月均支出(monthlyCny,与资产页「月均支出」同口径)。
  // 剩余价值/实际剩余价值/年化等口径留在资产页,不在这张卡上摊开。
  const monthlyCostValue = !showCosts
    ? "-"
    : costSummary
      ? formatCnyMoney(costSummary.monthlyCny)
      : costLoading
        ? "计算中"
        : "—";
  const trafficDetailLabel = `↑ ${formatBytes(overview.trafficUp)} · ↓ ${formatBytes(overview.trafficDown)}`;
  const trafficCompactLabel = `↑${formatCompactBytes(overview.trafficUp)} ↓${formatCompactBytes(overview.trafficDown)}`;
  const trafficRating =
    !mapBackground && showOverviewRatings && showTrafficRating
      ? getOverviewRating({
          kind: "traffic",
          value: overview.trafficUp + overview.trafficDown,
          customLabels: trafficRatingLabels,
        })
      : null;
  const bandwidthRating =
    !mapBackground && showOverviewRatings && showBandwidthRating
      ? getOverviewRating({
          kind: "bandwidth",
          value: overview.netUp,
          customLabels: bandwidthRatingLabels,
        })
      : null;
  const assetRating =
    !mapBackground && showOverviewRatings && showAssetRating && costSummary
      ? getOverviewRating({
          kind: "asset",
          value: costSummary.monthlyCny,
          customLabels: assetRatingLabels,
        })
      : null;

  // 今日流量卡与统计页同口径:只汇总有历史采样的节点,避免把「无数据」节点当 0 参与展示。
  // 卡片开关关闭时传空列表让查询直接禁用(enabled 为 false)。
  const todayNow = useMinuteClock();
  const todayTrafficQuery = useTodayTrafficStats(
    showTodayTrafficCard ? todayTrafficUuids : [],
    todayNow,
  );
  const todayTrafficSummary = useMemo(() => {
    const rows = todayTrafficQuery.data?.rows ?? [];
    let up = 0;
    let down = 0;
    let sampled = 0;
    for (const row of rows) {
      if (!row.hasSamples) continue;
      up += row.trafficUp;
      down += row.trafficDown;
      sampled += 1;
    }
    return sampled > 0 ? { up, down } : null;
  }, [todayTrafficQuery.data?.rows]);
  const [todayUpValue, todayUpUnit] = todayTrafficSummary
    ? formatBytes(todayTrafficSummary.up).split(" ")
    : ["—", ""];
  const [todayDownValue, todayDownUnit] = todayTrafficSummary
    ? formatBytes(todayTrafficSummary.down).split(" ")
    : ["—", ""];
  const todayTrafficCaption = todayTrafficQuery.isPending
    ? "加载今日数据…"
    : todayTrafficQuery.isError
      ? "获取失败，稍后重试"
      : `统计至 ${TODAY_TIME_FORMATTER.format(todayTrafficQuery.data?.rangeEndMs ?? todayNow)}`;
  // 今日流量评级仅按上行单日量计(50G/500G/2T),与卡片上行主视觉一致;无采样时不显示。
  const todayTrafficRating =
    showOverviewRatings && showTodayTrafficRating && todayTrafficSummary
      ? getOverviewRating({
          kind: "todayTraffic",
          value: todayTrafficSummary.up,
          customLabels: todayTrafficRatingLabels,
        })
      : null;

  const renderRating = (rating: OverviewRating | null) =>
    rating ? (
      <span className="overview-card-rating" data-rating-level={rating.level} title={rating.label}>
        {rating.label}
      </span>
    ) : null;

  // 总览列数跟随可见卡数:在线/带宽/资产三张基础卡 + 可选的累计流量卡与今日流量卡,
  // 关闭任一可选卡时不留下空列。
  const cardCount = 3 + (showTrafficCard ? 1 : 0) + (showTodayTrafficCard ? 1 : 0);

  return (
    <section
      className={`home-overview${dense ? " is-dense" : ""}${mapBackground ? " is-map" : ""}`}
      data-card-count={cardCount}
      aria-label="首页总览"
    >
      <article className="overview-card" data-metric="online">
        <span className="overview-card-label">在线节点</span>
        <div className="overview-card-main">
          <p className="overview-card-value">
            {overview.onlineNodes}
            <span className="overview-card-unit">/ {overview.totalNodes}</span>
          </p>
        </div>
        {overview.totalNodes >= 5 && overview.totalNodes <= 10 ? (
          // 节点数 5–10 时改用块状:每台一格,在线格在左、离线格在右、未知格居中,
          // 与条状的「左绿右红」完全同步。颜色复用同一组 token,避免该红却绿。
          <div className="overview-blocks" role="presentation">
            {Array.from({ length: overview.totalNodes }, (_, i) => {
              const cls =
                i < overview.onlineNodes
                  ? "overview-block is-online"
                  : i >= overview.totalNodes - overview.offlineNodes
                    ? "overview-block is-offline"
                    : "overview-block";
              return <span key={i} className={cls} />;
            })}
          </div>
        ) : (
          <div className="overview-bar" role="presentation">
            <span className="overview-bar-online" style={{ width: `${onlinePct}%` }} />
            <span className="overview-bar-offline" style={{ width: `${offlinePct}%` }} />
          </div>
        )}
      </article>

      <article className="overview-card" data-metric="asset">
        <div className="overview-card-head">
          <span className="overview-card-label">月均支出</span>
          {showDetailButton && <RenewalReminder nodes={renewalNodes} />}
        </div>
        <div className="overview-card-main">
          <p className="overview-card-value">{monthlyCostValue}</p>
        </div>
        {!mapBackground && (
          <div className="overview-card-footer">
            <p className="overview-card-caption">实时汇率折算</p>
            {renderRating(assetRating)}
          </div>
        )}
      </article>

      {showTrafficCard && (
        <article className="overview-card" data-metric="traffic">
          <div className="overview-card-head">
            <span className="overview-card-label">累计流量</span>
          </div>
          <div className="overview-card-main">
            <p className="overview-card-value">
              {trafficValue}
              <span className="overview-card-unit">{trafficUnit}</span>
            </p>
          </div>
          {!mapBackground && (
            <div className="overview-card-footer">
              <p className="overview-card-sub" title={trafficDetailLabel}>
                <span className="overview-card-sub-full">{trafficDetailLabel}</span>
                <span className="overview-card-sub-compact">{trafficCompactLabel}</span>
              </p>
              {renderRating(trafficRating)}
            </div>
          )}
        </article>
      )}

      {showTodayTrafficCard && (
        <article
          className="overview-card overview-card-clickable"
          data-metric="today-traffic"
          role="button"
          tabIndex={0}
          aria-label="打开今日流量详情"
          onClick={(event) => onOpenTodayTraffic(event.currentTarget.getBoundingClientRect())}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              onOpenTodayTraffic(event.currentTarget.getBoundingClientRect());
            }
          }}
        >
          <div className="overview-card-head">
            <span className="overview-card-label">今日流量</span>
            <span className="overview-card-caption">{todayTrafficCaption}</span>
          </div>
          <div className="overview-card-main overview-card-main-split">
            <div className="overview-card-direction is-up">
              <p className="overview-card-value">
                <ArrowUp className="overview-card-direction-icon" strokeWidth={2.4} aria-hidden />
                {todayUpValue}
                <span className="overview-card-unit">{todayUpUnit}</span>
              </p>
            </div>
            <div className="overview-card-direction is-down">
              <p className="overview-card-value">
                <ArrowDown className="overview-card-direction-icon" strokeWidth={2.4} aria-hidden />
                {todayDownValue}
                <span className="overview-card-unit">{todayDownUnit}</span>
              </p>
            </div>
          </div>
          {!mapBackground && (
            <div className="overview-card-footer">{renderRating(todayTrafficRating)}</div>
          )}
        </article>
      )}

      <article className="overview-card" data-metric="bandwidth">
        <span className="overview-card-label">实时带宽</span>
        <div className="overview-card-main overview-card-main-split">
          <div className="overview-card-direction is-up">
            <p
              className="overview-card-value"
              title={bandwidthDetailLabel}
            >
              <ArrowUp className="overview-card-direction-icon" strokeWidth={2.4} aria-hidden />
              {upRate.value}
              <span className="overview-card-unit">{upRate.unit}</span>
            </p>
          </div>
          <div className="overview-card-direction is-down">
            <p className="overview-card-value" title={`下行速率 ${downRateLabel}`}>
              <ArrowDown className="overview-card-direction-icon" strokeWidth={2.4} aria-hidden />
              {downRate.value}
              <span className="overview-card-unit">{downRate.unit}</span>
            </p>
          </div>
        </div>
        {!mapBackground && (
          <div className="overview-card-footer">{renderRating(bandwidthRating)}</div>
        )}
      </article>
    </section>
  );
}

export function NodeGrid() {
  const now = useHourlyClock();
  const nodeOnlineSummaries = useNodeOnlineSummaries();
  const allMeta = useAllNodeMeta();
  const { hydrated: storeHydrated, nodeInfoError } = useNodeStoreStatus();
  const { data: me } = useAuth();
  const { data: publicConfig } = usePublicConfig();
  const siteName = publicConfig?.sitename?.trim() || "节点概览";
  const themeSettings = useThemeSettings();
  const { mode, device } = useViewMode();
  const sort = useHomeSort();
  const isMobileViewport = useMediaQuery(MOBILE_VIEWPORT_QUERY, true);
  const mapBackgroundEnabled = themeSettings.enableMapBackground && !isMobileViewport;
  const {
    canReorder: canReorderFilters,
    reorder: reorderFilters,
    status: orderStatus,
    errorMessage: orderError,
  } = useHomeFilterOrder();
  const filterReorderingEnabled = canReorderFilters && !isMobileViewport;
  const costsVisible =
    themeSettings.isReady && canViewCosts(themeSettings, me?.logged_in === true);
  // enableHomeSort 控制访客能否改排序;关闭时无视 session 覆盖、直接用管理员默认序(默认仍是 weight)。
  const sortEnabled = themeSettings.isReady && themeSettings.enableHomeSort;
  const configuredSortField = sortEnabled ? sort.field : themeSettings.homeSortField;
  const configuredSortDirection = sortEnabled ? sort.direction : themeSettings.homeSortDirection;
  // 费用不公开时不能通过相对顺序推断价格；存量的价格排序偏好回退到默认权重顺序。
  const sortField = !costsVisible && configuredSortField === "price"
    ? "default"
    : configuredSortField;
  const sortDirection = !costsVisible && configuredSortField === "price"
    ? HOME_SORT_NATURAL_DIRECTION.default
    : configuredSortDirection;
  // 仅实时网速和累计流量排序需要订阅 2s 实时摘要，其余模式仅订阅低频在线态与元数据。
  const needsLiveSummaries = sortFieldNeedsLiveSummaries(sortField);
  const liveSummaries = useHomeNodeSummaries(needsLiveSummaries);
  const [selectedGroup, setSelectedGroup] = useState(HOME_ALL_GROUP);
  const [collapsedGroups, setCollapsedGroups] = useState<string[]>([]);
  const defaultGroupApplied = useRef(false);
  const [selectedRegion, setSelectedRegion] = useState(HOME_ALL_REGION);
  const [todayTrafficDialogOpen, setTodayTrafficDialogOpen] = useState(false);
  const [todayTrafficAnchorRect, setTodayTrafficAnchorRect] = useState<DOMRect | null>(null);
  useHomepagePingOverview(mode);

  // 摘要不含名称，先从完整 meta 解析主题隐藏列表，再统一过滤各类数据。
  const hiddenUuids = useHiddenNodeUuids();
  const includeHidden = me?.logged_in === true;
  // 资产统计与卡片使用同一可见性规则，避免泄露隐藏节点信息。
  const visibleMeta = useMemo(
    () =>
      allMeta.filter(
        (node) => (includeHidden || !node.hidden) && !hiddenUuids.has(node.uuid),
      ),
    [allMeta, includeHidden, hiddenUuids],
  );
  const onlineByUuid = useMemo(
    () => new Map(nodeOnlineSummaries.map((node) => [node.uuid, node.online] as const)),
    [nodeOnlineSummaries],
  );
  const visibleNodes = useMemo(() => {
    if (needsLiveSummaries) {
      return liveSummaries.filter(
        (node) => (includeHidden || !node.hidden) && !hiddenUuids.has(node.uuid),
      );
    }
    return visibleMeta.map((meta) => ({
      uuid: meta.uuid,
      group: String(meta.group || "").trim(),
      region: String(meta.region || "").trim(),
      hidden: meta.hidden,
      weight: meta.weight,
      online: onlineByUuid.get(meta.uuid) ?? null,
      trafficUp: 0,
      trafficDown: 0,
      netUp: 0,
      netDown: 0,
    }));
  }, [hiddenUuids, includeHidden, liveSummaries, needsLiveSummaries, onlineByUuid, visibleMeta]);
  const renewalNodes = useMemo(
    () =>
      visibleMeta.map((node) => ({
        ...node,
        online: onlineByUuid.get(node.uuid) ?? null,
      })),
    [onlineByUuid, visibleMeta],
  );
  const trafficUuids = useMemo(
    () => visibleMeta.map((node) => node.uuid),
    [visibleMeta],
  );
  // 弹窗回调保持引用稳定,避免轮询重渲染反复重绑 Escape/滚动锁。
  const openTodayTrafficDialog = useCallback((anchorRect: DOMRect | null = null) => {
    setTodayTrafficAnchorRect(anchorRect);
    setTodayTrafficDialogOpen(true);
  }, []);
  const closeTodayTrafficDialog = useCallback(() => setTodayTrafficDialogOpen(false), []);
  // 「名称」排序需要展示名(摘要无 name),从 meta 注入。
  const nameByUuid = useMemo(() => {
    const map = new Map<string, string>();
    for (const node of visibleMeta) map.set(node.uuid, node.name?.trim() || node.uuid);
    return map;
  }, [visibleMeta]);
  const showHomeOverview = themeSettings.isReady && themeSettings.showHomeOverview;
  const showTrafficPopover = themeSettings.isReady && themeSettings.showTodayTrafficPopover;
  const hasNodes = visibleMeta.length > 0;
  // 今日流量卡跟随总览区渲染;无节点时不展示(空查询无意义)。
  const showTodayTrafficCard =
    showHomeOverview && themeSettings.showTodayTrafficCard && hasNodes;
  // 累计流量卡同样跟随总览区;默认关闭,需在主题设置显式开启。
  const showTrafficCard = showHomeOverview && themeSettings.showTrafficCard && hasNodes;
  // 卡内入口与悬浮入口互斥，避免重复操作入口。
  const costOverviewNeeded = showHomeOverview && costsVisible && hasNodes;
  const showCostDetailButton =
    costOverviewNeeded && themeSettings.isReady && themeSettings.showCostSummary;
  const showCostFloatingButton =
    themeSettings.isReady &&
    costsVisible &&
    themeSettings.showCostSummaryFloatingButton &&
    hasNodes &&
    !showCostDetailButton;

  useEffect(() => {
    if (!showCostDetailButton && !showCostFloatingButton) return;

    const idleWindow = window as IdleCapableWindow;
    if (idleWindow.requestIdleCallback) {
      const handle = idleWindow.requestIdleCallback(preloadAssetsPage, { timeout: 2_000 });
      return () => idleWindow.cancelIdleCallback?.(handle);
    }

    // Safari 等无 requestIdleCallback 的浏览器，在首页稳定后再低优先级预取。
    const handle = window.setTimeout(preloadAssetsPage, 1_000);
    return () => window.clearTimeout(handle);
  }, [showCostDetailButton, showCostFloatingButton]);

  // 资产入口存在时预热汇率，供概览、价格排序和资产页复用。
  const costNeeded = costOverviewNeeded || showCostFloatingButton;
  const rateQuery = useQuery({
    queryKey: ["cost-rates", themeSettings.costRateApiUrl],
    queryFn: ({ signal }) => getExchangeRates(themeSettings.costRateApiUrl, { signal }),
    staleTime: 60 * 60 * 1000,
    // 「价格」排序也要汇率换算月化价,即便没显示资产卡也得拉一次;但空列表无需拉。
    enabled: costsVisible && (costNeeded || sortField === "price") && hasNodes,
    retry: 1,
  });
  const costSummary = useMemo(
    () =>
      costsVisible && rateQuery.data
        ? calculateCostSummary(
            visibleMeta,
            themeSettings.costIgnoredNodes,
            rateQuery.data.rates,
            themeSettings.costPremiums,
            now,
          )
        : null,
    [costsVisible, now, visibleMeta, themeSettings.costIgnoredNodes, themeSettings.costPremiums, rateQuery.data],
  );
  // 「价格」排序键:月化价格(CNY);免费/忽略/汇率缺失的节点 null,排到默认序之后。
  const priceByUuid = useMemo(() => {
    const map = new Map<string, number | null>();
    if (costSummary) {
      for (const detail of costSummary.details) {
        map.set(detail.uuid, detail.counted ? detail.monthlyCny : null);
      }
    }
    return map;
  }, [costSummary]);
  const costLoading = costNeeded && rateQuery.isLoading;
  // 分组与地区筛选仅依赖元数据，不随 2s 实时带宽波动重算。
  const groupOptions = useMemo(
    () =>
      sortHomeGroupOptions(
        getHomeGroupOptions(visibleMeta),
        themeSettings.isReady ? themeSettings.homeGroupOrder : [],
      ),
    [visibleMeta, themeSettings.homeGroupOrder, themeSettings.isReady],
  );
  const groupFilteredMeta = useMemo(
    () =>
      selectedGroup === HOME_ALL_GROUP
        ? visibleMeta
        : visibleMeta.filter((node) => getHomeGroupLabel(node.group) === selectedGroup),
    [visibleMeta, selectedGroup],
  );
  // NodeGrid 每次进入首页都会重新挂载；等配置和节点列表就绪后只应用一次默认值。
  // 随后的手动 Tab 切换不会被实时节点刷新覆盖。
  useEffect(() => {
    if (defaultGroupApplied.current || !themeSettings.isReady || !storeHydrated) return;
    defaultGroupApplied.current = true;
    if (!themeSettings.showGroupTabs) return;
    setSelectedGroup(resolveDefaultHomeGroup(themeSettings.homeDefaultGroup, groupOptions));
  }, [groupOptions, storeHydrated, themeSettings.homeDefaultGroup, themeSettings.isReady, themeSettings.showGroupTabs]);
  const groupFilteredNodes = useMemo(
    () =>
      selectedGroup === HOME_ALL_GROUP
        ? visibleNodes
        : visibleNodes.filter((node) => getHomeGroupLabel(node.group) === selectedGroup),
    [visibleNodes, selectedGroup],
  );
  // 地区选项在分组筛选之后统计,让国旗计数反映当前分组内的分布。
  const regionOptions = useMemo(
    () => getHomeRegionOptions(
      groupFilteredMeta,
      themeSettings.isReady ? themeSettings.homeRegionOrder : [],
    ),
    [groupFilteredMeta, themeSettings.homeRegionOrder, themeSettings.isReady],
  );
  const availableRegions = useMemo(
    () => getHomeRegionOptions(visibleMeta).map(({ code }) => code),
    [visibleMeta],
  );
  const reorderGroups = useCallback((visibleOrder: string[]) => {
    reorderFilters({ field: "homeGroupOrder", visibleOrder, availableOrder: groupOptions });
  }, [reorderFilters, groupOptions]);
  const reorderRegions = useCallback((visibleOrder: string[]) => {
    reorderFilters({ field: "homeRegionOrder", visibleOrder, availableOrder: availableRegions });
  }, [reorderFilters, availableRegions]);
  const filteredNodes = useMemo(
    () =>
      selectedRegion === HOME_ALL_REGION
        ? groupFilteredNodes
        : groupFilteredNodes.filter((node) => getDisplayRegionCode(node.region) === selectedRegion),
    [groupFilteredNodes, selectedRegion],
  );
  // 排序在分组筛选之后。离线永远沉底(写死,见 homeSort);实时网速走防抖(键平滑+滞回+5s 重排)。
  const orderedNodes = useHomeNodeOrder({
    nodes: filteredNodes,
    field: sortField,
    direction: sortDirection,
    nameByUuid,
    priceByUuid,
  });

  useEffect(() => {
    if (selectedGroup !== HOME_ALL_GROUP && !groupOptions.includes(selectedGroup)) {
      setSelectedGroup(HOME_ALL_GROUP);
    }
  }, [groupOptions, selectedGroup]);

  // 选中的地区在当前分组里不存在了(切换分组/节点变化)就回到全部。
  useEffect(() => {
    if (
      selectedRegion !== HOME_ALL_REGION &&
      !regionOptions.some((option) => option.code === selectedRegion)
    ) {
      setSelectedRegion(HOME_ALL_REGION);
    }
  }, [regionOptions, selectedRegion]);

  // 地区栏被配置关闭(热更新)时,清掉可能残留的地区筛选,否则会留下一个不可见的过滤条件。
  useEffect(() => {
    if (!themeSettings.showRegionBar && selectedRegion !== HOME_ALL_REGION) {
      setSelectedRegion(HOME_ALL_REGION);
    }
  }, [themeSettings.showRegionBar, selectedRegion]);

  useEffect(() => {
    if (!themeSettings.showGroupTabs && selectedGroup !== HOME_ALL_GROUP) {
      setSelectedGroup(HOME_ALL_GROUP);
    }
  }, [themeSettings.showGroupTabs, selectedGroup]);

  // 卡片列表只随 UUID 集合/顺序变化；卡片内部各自订阅实时数据。
  const uuidsKey = useMemo(
    () => orderedNodes.map((node) => node.uuid).join(UUID_KEY_SEPARATOR),
    [orderedNodes],
  );
  const orderedUuids = useMemo(
    () => (uuidsKey ? uuidsKey.split(UUID_KEY_SEPARATOR) : []),
    [uuidsKey],
  );
  const groupedUuids = useMemo(
    () => groupOptions.map((group) => ({
      group,
      uuids: orderedNodes
        .filter((node) => getHomeGroupLabel(node.group) === group)
        .map((node) => node.uuid),
    })).filter(({ uuids }) => uuids.length > 0),
    [groupOptions, orderedNodes],
  );
  const renderCards = (uuids: string[]) =>
    uuids.map((uuid) => (
            <div key={uuid} className="min-w-0">
              {mode === "mini" ? (
                <MiniNodeCard
                  uuid={uuid}
                  showTodayTraffic={showTrafficPopover}
                  showCosts={costsVisible}
                />
              ) : mode === "compact" ? (
                <CompactNodeCard
                  uuid={uuid}
                  showTodayTraffic={showTrafficPopover}
                  showCosts={costsVisible}
                />
              ) : (
                <NodeCard
                  uuid={uuid}
                  showTodayTraffic={showTrafficPopover}
                  showCosts={costsVisible}
                />
              )}
            </div>
          ));
  const showGroupTabs =
    themeSettings.isReady && themeSettings.showGroupTabs && groupOptions.length > 0;
  const showHomeSort = sortEnabled && visibleNodes.length > 1;
  // 地区栏:只有一个地区时筛选无意义,>1 才显示。
  const showRegionBar =
    themeSettings.isReady && themeSettings.showRegionBar && regionOptions.length > 1;
  // 分组标签栏与卡片网格共用列定义，让标签栏左缘对齐首卡。
  const isMini = mode === "mini";
  const isList = mode === "list";
  const { className: gridClassName, minColumnWidth } = GRID_LAYOUT[mode];
  const gridWrapClassName = isMini ? `${gridClassName} node-grid-mini` : gridClassName;
  const gridStyle = isList
    ? undefined
    : isMini
      ? ({ "--mini-card-min-width": `${minColumnWidth}px` } as MiniGridStyle)
      : { gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${minColumnWidth}px), 1fr))` };
  const gridElement = (uuids: string[]) => (
    <div className={gridWrapClassName} style={gridStyle}>
      {renderCards(uuids)}
    </div>
  );
  const renderNodes = (uuids: string[]) => isList
    ? device === "mobile"
      ? <MobileNodeListView uuids={uuids} />
      : <NodeListView uuids={uuids} showCosts={costsVisible} />
    : gridElement(uuids);
  // 迷你与列表档的控件栏借用小卡列宽，避免跟随密集内容列而被压窄。
  const borrowControlsGrid = isMini || isList;
  const controlsWrapClassName = borrowControlsGrid
    ? "grid gap-3 home-controls-bar mb-4"
    : `${gridWrapClassName} home-controls-bar mb-4`;
  const controlsStyle = borrowControlsGrid
    ? {
        gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${GRID_LAYOUT.compact.minColumnWidth}px), 1fr))`,
      }
    : gridStyle;

  if (!themeSettings.isReady || !storeHydrated) {
    if (!nodeInfoError) return null;
    return (
      <div
        className="flex h-[40vh] flex-col items-center justify-center gap-2 text-[var(--text-tertiary)]"
        aria-live="polite"
      >
        <span className="text-[14px]">节点数据暂时无法加载</span>
        <span className="text-[12px]">正在等待后端自动重试</span>
      </div>
    );
  }

  // 资产页悬浮入口 + 首页概览卡在「空节点」与正常两个分支里完全一致，提取一次复用。
  const homeHeader = (
    <>
      {showCostFloatingButton && (
        <Link
          to="/assets"
          className="cost-summary-ball show"
          aria-label="打开资产统计页"
          title="资产统计"
        >
          <span className="cost-summary-ball-icon" aria-hidden>
            <CircleDollarSign size={16} />
          </span>
        </Link>
      )}
      <HomeBrand siteName={siteName} />
      {mapBackgroundEnabled && (
        <Suspense fallback={null}>
          <NodeMapBackground nodes={renewalNodes} />
        </Suspense>
      )}
      <div
        className={
          mapBackgroundEnabled
            ? `${isList ? "grid gap-3" : gridWrapClassName} home-map-header`
            : undefined
        }
        style={mapBackgroundEnabled ? (isList ? controlsStyle : gridStyle) : undefined}
      >
        {showHomeOverview && (
          <HomeOverviewCards
            includeHidden={includeHidden}
            hiddenUuids={hiddenUuids}
            dense={mode === "mini" || mode === "list"}
            mapBackground={mapBackgroundEnabled}
            showDetailButton={showCostDetailButton}
            showCosts={costsVisible}
            renewalNodes={renewalNodes}
            costSummary={costSummary}
            costLoading={costLoading}
            showOverviewRatings={themeSettings.showOverviewRatings}
            showTrafficRating={themeSettings.showTrafficRating}
            showBandwidthRating={themeSettings.showBandwidthRating}
            showAssetRating={themeSettings.showAssetRating}
            showTodayTrafficRating={themeSettings.showTodayTrafficRating}
            trafficRatingLabels={themeSettings.trafficRatingLabels}
            bandwidthRatingLabels={themeSettings.bandwidthRatingLabels}
            assetRatingLabels={themeSettings.assetRatingLabels}
            todayTrafficRatingLabels={themeSettings.todayTrafficRatingLabels}
            showTodayTrafficCard={showTodayTrafficCard}
            showTrafficCard={showTrafficCard}
            todayTrafficUuids={trafficUuids}
            onOpenTodayTraffic={openTodayTrafficDialog}
          />
        )}
      </div>
      <TodayTrafficDialog
        open={todayTrafficDialogOpen}
        onClose={closeTodayTrafficDialog}
        anchorRect={todayTrafficAnchorRect}
      />
    </>
  );

  if (visibleNodes.length === 0) {
    return (
      <>
        {homeHeader}
        <div className="flex h-[40vh] flex-col items-center justify-center gap-2 text-[var(--text-tertiary)]">
          <span className="text-[15px]">尚未连接到任何节点</span>
          <span className="text-[12px]">等待后端推送或前往管理后台添加</span>
        </div>
      </>
    );
  }

  return (
    <>
      {homeHeader}
      <span className="sr-only" role="status">{orderStatus}</span>
      {orderError && (
        <div className="home-filter-order-error" role="alert">{orderError}</div>
      )}
      {(showGroupTabs || showHomeSort) && (
        // 分组标签落首列、排序钉在末列右侧；窄屏时两者保持在同一控件栏内。
        <div className={controlsWrapClassName} style={controlsStyle}>
          {showGroupTabs && (
            <GroupTabs
              groups={groupOptions}
              selectedGroup={selectedGroup}
              onSelectGroup={setSelectedGroup}
              canReorder={filterReorderingEnabled}
              onReorder={reorderGroups}
            />
          )}
          {showHomeSort && <HomeSortControl state={sort} showPrice={costsVisible} />}
        </div>
      )}
      {showRegionBar && (
        <RegionTabs
          regions={regionOptions}
          selectedRegion={selectedRegion}
          onSelectRegion={setSelectedRegion}
          canReorder={filterReorderingEnabled}
          onReorder={reorderRegions}
        />
      )}
      <TodayTrafficDialogContext.Provider value={openTodayTrafficDialog}>
        <TodayTrafficStatsProvider uuids={showTrafficPopover ? trafficUuids : []}>
          {showGroupTabs && selectedGroup === HOME_ALL_GROUP ? (
            <div className="home-group-sections">
              {groupedUuids.map(({ group, uuids }) => {
                const collapsed = collapsedGroups.includes(group);
                return (
                  <section key={group} className="home-group-section" aria-label={`${group}分组`}>
                    <button
                      type="button"
                      className="home-group-section-toggle"
                      aria-expanded={!collapsed}
                      onClick={() => setCollapsedGroups((current) =>
                        current.includes(group)
                          ? current.filter((value) => value !== group)
                          : [...current, group]
                      )}
                    >
                      <span className="home-group-section-chevron">
                        <ChevronDown size={14} className={collapsed ? "is-collapsed" : ""} aria-hidden />
                      </span>
                      <span className="home-group-section-title">{group}</span>
                      <span className="home-group-section-count">{uuids.length}</span>
                      <span className="home-group-section-rule" aria-hidden />
                    </button>
                    {!collapsed && <div className="home-group-section-content">{renderNodes(uuids)}</div>}
                  </section>
                );
              })}
            </div>
          ) : renderNodes(orderedUuids)}
        </TodayTrafficStatsProvider>
      </TodayTrafficDialogContext.Provider>
    </>
  );
}
