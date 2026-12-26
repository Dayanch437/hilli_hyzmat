import React, { useEffect, useRef, useState } from "react";
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { router, usePathname } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Boxes,
  Briefcase,
  Calculator,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Database,
  Factory,
  LayoutGrid,
  LogOut,
  LucideIcon,
  Receipt,
  Search,
  Settings,
  Ship,
  ShoppingCart,
  Store,
  Truck,
  User,
  Users,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { Button } from "@/components/ui/Button";
import { GlobalOverlayHost } from "@/components/overlays/GlobalOverlayHost";
import {
  getAmbientCanvasStyle,
  getGlassSurfaceStyle,
  getLiquidButtonStyle,
} from "@/lib/liquidGlass";
import { AccessSection, ACCESS_SECTIONS, allowedSections, can } from "@/lib/access";
import { apiClient } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";
import {
  NotificationItem,
  playNotificationBeep,
  useUiStore,
} from "@/store/uiStore";
import { ROLE_LABELS, ROLE_PANEL_TITLES, UserRole } from "@/types/auth";

export interface NavItem {
  key: string;
  label: string;
  icon: (color: string) => React.ReactNode;
  badgeCount?: number;
  badgeVariant?: "soft" | "solid" | "neutral";
  showZeroBadge?: boolean;
}

interface AppShellProps {
  navItems: NavItem[];
  activeKey: string;
  onSelectNav: (key: string) => void;
  panelTitle?: string;
  panelSubtitle?: string;
  hasSettingsView?: boolean;
  hasProfileView?: boolean;
  showSearch?: boolean;
  searchPlaceholder?: string;
  statusPillText?: string;
  activeNavStyle?: "solid" | "soft";
  useProfileDropdown?: boolean;
  profileFullName?: string;
  profileDisplayName?: string;
  profileRoleLabel?: string;
  children: React.ReactNode;
}

const PANEL_ICONS: Record<UserRole, LucideIcon> = {
  BOSS: LayoutGrid,
  KOMMERSIYA_DIR: Briefcase,
  SATYJY: Store,
  KASSIR: Receipt,
  BUHGALTER: Calculator,
  SKLADCY: Boxes,
  ELTIP_BERIJI: Truck,
  HR: Users,
  LOGISTIKACY: Ship,
  UPJUNCILIK: ShoppingCart,
  TIGER_OPERATOR: Database,
  ONUMCILIK: Factory,
};

/** Menu row for a section the Boss gave from another panel. */
function sectionNavItem(section: AccessSection): NavItem {
  const Icon = PANEL_ICONS[section.panel];
  return {
    key: section.id,
    label: section.id.endsWith(".dashboard") ? ROLE_PANEL_TITLES[section.panel] : section.label,
    icon: (color) => <Icon size={18} color={color} />,
  };
}

const EXPANDED_SIDEBAR_WIDTH = 220;
const RAIL_SIDEBAR_WIDTH = 64;

export function AppShell({
  navItems: panelNavItems,
  activeKey,
  onSelectNav: onSelectPanelNav,
  panelTitle,
  panelSubtitle,
  hasSettingsView = false,
  hasProfileView = false,
  showSearch = false,
  searchPlaceholder = "Gözleg...",
  statusPillText,
  activeNavStyle = "solid",
  useProfileDropdown = false,
  profileFullName,
  profileDisplayName,
  profileRoleLabel,
  children,
}: AppShellProps) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const isTablet = width >= 600 && width < 1024;
  const isMobile = width < 600;
  const isTouch = Platform.OS !== "web" || width < 1024;
  const queryClient = useQueryClient();

  const { user, clearSession } = useAuthStore();
  const panelPath = usePathname().split("/")[1];

  // Only what the Boss gave: this panel's own rows, then sections of other panels.
  const navItems =
    !user || user.role === "BOSS"
      ? panelNavItems
      : [
          ...panelNavItems.filter((item) => can(user, `${panelPath}.${item.key}:view`)),
          ...(user.access ? allowedSections(user) : [])
            .filter((s) => !s.id.startsWith(`${panelPath}.`))
            .map(sectionNavItem),
        ];

  const onSelectNav = (key: string) => {
    const other = ACCESS_SECTIONS.find((s) => s.id === key);
    if (other) router.push(other.route as never);
    else onSelectPanelNav(key);
  };
  const {
    sidebarCollapsed,
    toggleSidebarCollapsed,
    searchQuery,
    setSearchQuery,
    notifications,
    setNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    requestOpenChatChannel,
    showToast,
    wsConnected,
  } = useUiStore();

  const prevUnreadRef = useRef<number | null>(null);

  const notificationsQuery = useQuery<{
    unreadCount: number;
    items: NotificationItem[];
  }>({
    queryKey: ["notifications"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        unreadCount: number;
        items: NotificationItem[];
      }>("/notifications");
      return data;
    },
    enabled: Boolean(user),
    refetchInterval: wsConnected ? 60_000 : 30_000,
    staleTime: 15_000,
  });

  useEffect(() => {
    const data = notificationsQuery.data;
    if (!data?.items) return;
    const shown = useUiStore.getState().notifications;
    setNotifications(data.items);
    if (prevUnreadRef.current !== null && data.unreadCount > prevUnreadRef.current) {
      const newest = data.items.find((i) => i.unread);
      // Already announced when it came through the live connection
      const announced = shown.some(
        (n) => n.id === newest?.id && n.createdAt === newest?.createdAt
      );
      if (newest && !announced) {
        showToast(`${newest.title}: ${newest.body}`, "info");
        playNotificationBeep();
      }
    }
    prevUnreadRef.current = data.unreadCount;
  }, [notificationsQuery.data, setNotifications, showToast]);

  const handleNotificationPress = (n: NotificationItem) => {
    if (n.unread) {
      markNotificationRead(n.id);
    }
    setNotifModalOpen(false);
    if (n.kind === "chat" && n.target) {
      requestOpenChatChannel(n.target);
      return;
    }
    if (n.kind === "task") {
      router.push(
        (user?.role === "BOSS" ? "/boss/directives" : "/seller/directives") as never
      );
      return;
    }
    if (n.kind === "order") {
      const map: Partial<Record<UserRole, string>> = {
        KASSIR: "/cashier/pending-payments",
        SKLADCY: "/warehouse/loading",
        ELTIP_BERIJI: "/delivery/orders",
        SATYJY: "/seller/sales",
        BOSS: "/boss/dashboard",
      };
      const dest = (user?.role && map[user.role]) || "/boss/dashboard";
      router.push(dest as never);
      return;
    }
    if (n.kind === "approval") {
      if (n.target?.startsWith("HF-") || user?.role === "BUHGALTER") {
        router.push("/accountant/expenses" as never);
      } else if (user?.role === "BOSS") {
        router.push("/boss/approvals" as never);
      } else {
        router.push("/commercial/dashboard" as never);
      }
    }
  };

  // Tablet always uses 64px icon rail; desktop toggles between 220px and 64px
  const isRailMode = isTablet || sidebarCollapsed;
  const showSidebar = isDesktop || isTablet;

  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);

  const unreadCount = notifications.filter((n) => n.unread).length;
  const resolvedPanelTitle =
    panelTitle !== undefined
      ? panelTitle
      : user
      ? ROLE_PANEL_TITLES[user.role]
      : "Başlyk Paneli";

  const handleLogout = async () => {
    setMobileMoreOpen(false);
    setSearchQuery("");
    queryClient.clear();
    await clearSession();
    showToast("Ulgamdan çykdyňyz", "info");
    router.replace("/login");
  };

  const openSettings = () => {
    setMobileMoreOpen(false);
    if (hasSettingsView) {
      onSelectNav("settings");
    } else {
      setSettingsOpen(true);
    }
  };

  const sidebarWidth = isRailMode ? RAIL_SIDEBAR_WIDTH : EXPANDED_SIDEBAR_WIDTH;
  const sidebarTransitionStyle =
    Platform.OS === "web"
      ? ({
          width: sidebarWidth,
          transition: "width 220ms cubic-bezier(0.22, 1, 0.36, 1)",
        } as object)
      : { width: sidebarWidth };

  const renderSidebar = () => (
    <View style={sidebarTransitionStyle} className="relative z-30 shrink-0">
      <View
        style={getGlassSurfaceStyle("sidebar")}
        className="liquid-surface flex-1 border-r justify-between overflow-hidden"
      >
        <View>
          <View
            className={`h-[56px] border-b border-slate-200/70 flex-row items-center ${
              isRailMode ? "justify-center px-1.5" : "justify-between px-3.5"
            }`}
          >
            <Pressable
              onPress={() => onSelectNav(navItems[0]?.key || "overview")}
              accessibilityRole="button"
              accessibilityLabel="Saýlan Mebel CRM"
              className="flex-row items-center gap-2"
            >
              <Image
                source={require("../../../assets/images/logo-saylan.png")}
                style={{ width: 28, height: 34 }}
                resizeMode="contain"
                accessibilityLabel="Saýlan logotipi"
              />
              {!isRailMode && (
                <View className="justify-center">
                  <Image
                    source={require("../../../assets/images/saylan-wordmark.png")}
                    style={{ width: 92, height: 25 }}
                    resizeMode="contain"
                    accessibilityLabel="Saýlan"
                  />
                  <Text className="text-[9px] font-medium text-slate-muted -mt-0.5">
                    Mebel CRM
                  </Text>
                </View>
              )}
            </Pressable>

            {isDesktop && !isRailMode && (
              <Pressable
                onPress={toggleSidebarCollapsed}
                accessibilityRole="button"
                accessibilityLabel="Menýuny ýygna"
                className="w-7 h-7 rounded-[7px] items-center justify-center active:bg-slate-100"
              >
                <ChevronLeft size={16} color="#64748B" />
              </Pressable>
            )}
          </View>

          {isDesktop && isRailMode && (
            <View className="items-center pt-2 pb-1">
              <Pressable
                onPress={toggleSidebarCollapsed}
                accessibilityRole="button"
                accessibilityLabel="Menýuny aç"
                className="w-9 h-7 rounded-[7px] border border-slate-200/80 bg-white/80 items-center justify-center active:bg-slate-100"
              >
                <ChevronRight size={15} color="#475569" />
              </Pressable>
            </View>
          )}

          <View
            className={`py-2.5 gap-1 ${isRailMode ? "px-1.5 items-center" : "px-2"}`}
          >
            {navItems.map((item) => {
              const isActive = item.key === activeKey;
              const isSoftActive = isActive && activeNavStyle === "soft";
              const isSolidActive = isActive && activeNavStyle === "solid";
              const showBadge =
                typeof item.badgeCount === "number" &&
                (item.badgeCount > 0 || item.showZeroBadge);

              return (
                <Pressable
                  key={item.key}
                  onPress={() => onSelectNav(item.key)}
                  accessibilityRole="button"
                  accessibilityLabel={item.label}
                  accessibilityState={{ selected: isActive }}
                  {...(Platform.OS === "web" && isRailMode
                    ? ({ title: item.label } as object)
                    : {})}
                  style={
                    isSolidActive
                      ? getLiquidButtonStyle("primary", false)
                      : isSoftActive
                      ? getGlassSurfaceStyle("pill")
                      : undefined
                  }
                  className={`liquid-btn flex-row items-center border rounded-[10px] relative ${
                    isRailMode
                      ? "w-11 h-11 justify-center px-0"
                      : "w-full justify-between px-2.5 min-h-[38px] py-2"
                  } ${
                    isSolidActive
                      ? ""
                      : isSoftActive
                      ? "bg-[#FEF2F2]/85 border-brand/25"
                      : "border-transparent bg-transparent active:bg-white/60"
                  }`}
                >
                  <View
                    className={`flex-row items-center ${
                      isRailMode ? "justify-center" : "gap-2.5 flex-1"
                    }`}
                  >
                    {item.icon(
                      isSolidActive
                        ? "#FFFFFF"
                        : isSoftActive
                        ? "#991B1B"
                        : "#475569"
                    )}
                    {!isRailMode && (
                      <Text
                        numberOfLines={1}
                        className={`text-[13.5px] flex-1 ${
                          isSolidActive
                            ? "font-semibold text-white"
                            : isSoftActive
                            ? "font-semibold text-brand"
                            : "font-medium text-slate-ink"
                        }`}
                      >
                        {item.label}
                      </Text>
                    )}
                  </View>

                  {showBadge && isRailMode ? (
                    <View className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-status-danger items-center justify-center border border-white">
                      <Text className="text-[9px] font-bold text-white">
                        {item.badgeCount}
                      </Text>
                    </View>
                  ) : null}

                  {showBadge && !isRailMode ? (
                    <View
                      className={`rounded-full min-w-[19px] h-[19px] px-1.5 items-center justify-center ${
                        isSolidActive
                          ? "bg-white/25"
                          : item.badgeVariant === "solid"
                          ? "bg-status-danger"
                          : item.badgeVariant === "neutral"
                          ? "bg-slate-200/80"
                          : "bg-brand-soft"
                      }`}
                    >
                      <Text
                        className={`text-[10.5px] font-bold ${
                          isSolidActive || item.badgeVariant === "solid"
                            ? "text-white"
                            : item.badgeVariant === "neutral"
                            ? "text-slate-600"
                            : "text-brand"
                        }`}
                      >
                        {item.badgeCount}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </View>

        <View
          className={`py-2.5 border-t border-slate-200/70 gap-1 ${
            isRailMode ? "px-1.5 items-center" : "px-2"
          }`}
        >
          <Pressable
            onPress={openSettings}
            accessibilityRole="button"
            accessibilityLabel="Sazlamalar"
            accessibilityState={{ selected: activeKey === "settings" }}
            {...(Platform.OS === "web" && isRailMode
              ? ({ title: "Sazlamalar" } as object)
              : {})}
            style={
              activeKey === "settings" && activeNavStyle === "solid"
                ? getLiquidButtonStyle("primary", false)
                : undefined
            }
            className={`liquid-btn flex-row items-center border rounded-[10px] ${
              isRailMode
                ? "w-11 h-11 justify-center px-0"
                : "w-full gap-2.5 px-2.5 min-h-[38px] py-2"
            } ${
              activeKey === "settings"
                ? activeNavStyle === "soft"
                  ? "bg-[#FEF2F2]/85 border-brand/25"
                  : ""
                : "border-transparent bg-transparent active:bg-white/60"
            }`}
          >
            <Settings
              size={18}
              color={
                activeKey === "settings"
                  ? activeNavStyle === "soft"
                    ? "#991B1B"
                    : "#FFFFFF"
                  : "#475569"
              }
            />
            {!isRailMode && (
              <Text
                className={`text-[13.5px] ${
                  activeKey === "settings"
                    ? activeNavStyle === "soft"
                      ? "font-semibold text-brand"
                      : "font-semibold text-white"
                    : "font-medium text-slate-ink"
                }`}
              >
                Sazlamalar
              </Text>
            )}
          </Pressable>

          <Pressable
            onPress={handleLogout}
            accessibilityRole="button"
            accessibilityLabel="Ulgamdan çyk"
            {...(Platform.OS === "web" && isRailMode
              ? ({ title: "Ulgamdan çyk" } as object)
              : {})}
            className={`flex-row items-center rounded-[10px] active:bg-red-50 ${
              isRailMode
                ? "w-11 h-11 justify-center px-0"
                : "w-full gap-2.5 px-2.5 min-h-[38px] py-2"
            }`}
          >
            <LogOut size={18} color="#991B1B" />
            {!isRailMode && (
              <Text className="text-[13.5px] font-medium text-brand">
                Ulgamdan çyk
              </Text>
            )}
          </Pressable>
        </View>
      </View>
    </View>
  );

  const dockItems = navItems.slice(0, 4);
  const overflowItems = navItems.slice(4);
  const overflowHasBadge = overflowItems.some(
    (item) => typeof item.badgeCount === "number" && item.badgeCount > 0
  );

  return (
    <View
      style={getAmbientCanvasStyle()}
      className="flex-1 flex-row relative overflow-hidden"
    >
      {showSidebar && renderSidebar()}

      <View className="flex-1 min-w-0">
        <View
          style={getGlassSurfaceStyle("chrome")}
          className="liquid-surface h-[56px] border-b px-4 lg:px-6 flex-row items-center justify-between gap-3 relative z-30"
        >
          <View className="flex-row items-center gap-2.5 flex-1 min-w-0">
            {isMobile && (
              <Image
                source={require("../../../assets/images/logo-saylan.png")}
                style={{ width: 24, height: 30 }}
                resizeMode="contain"
                accessibilityLabel="Saýlan"
              />
            )}
            <View className="flex-shrink min-w-0">
              {resolvedPanelTitle ? (
                <Text
                  className="text-[16px] lg:text-[17px] font-bold text-slate-ink tracking-tight leading-tight"
                  numberOfLines={1}
                >
                  {resolvedPanelTitle}
                </Text>
              ) : null}
              {panelSubtitle ? (
                <Text
                  className="text-[11.5px] text-slate-muted mt-0.5"
                  numberOfLines={1}
                >
                  {panelSubtitle}
                </Text>
              ) : null}
            </View>
          </View>

          <View className="flex-row items-center gap-2 lg:gap-3">
            {showSearch ? (
              <View
                style={getGlassSurfaceStyle("pill")}
                className="liquid-surface hidden sm:flex flex-row items-center border rounded-full px-3 h-[44px] lg:h-[36px] w-[190px] lg:w-[240px]"
              >
                <Search size={14} color="#94A3B8" />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder={searchPlaceholder}
                  placeholderTextColor="#94A3B8"
                  className="flex-1 ml-2 text-[13px] text-slate-ink outline-none"
                />
              </View>
            ) : null}

            {statusPillText ? (
              <View
                style={getGlassSurfaceStyle("pill")}
                className="liquid-surface hidden lg:flex flex-row items-center gap-2 border rounded-full px-3 py-1"
              >
                <View className="w-2 h-2 rounded-full bg-status-success" />
                <Text className="text-[12px] font-medium text-slate-ink">
                  {statusPillText}
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={() => setNotifModalOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Duýduryşlar"
              style={getGlassSurfaceStyle("pill")}
              className="liquid-btn w-11 h-11 lg:w-9 lg:h-9 rounded-full border items-center justify-center relative"
            >
              <Bell size={17} color="#1E293B" />
              {unreadCount > 0 ? (
                <View className="w-2 h-2 rounded-full bg-status-danger absolute top-2 right-2 border border-white" />
              ) : null}
            </Pressable>

            <View className="relative">
              <Pressable
                onPress={() => {
                  if (useProfileDropdown) {
                    setProfileMenuOpen((v) => !v);
                  } else if (hasProfileView) {
                    onSelectNav("profile");
                  } else {
                    setProfileOpen(true);
                  }
                }}
                accessibilityRole="button"
                accessibilityLabel="Profil"
                style={
                  activeKey === "profile" || profileMenuOpen
                    ? getLiquidButtonStyle("secondary", isTouch)
                    : getGlassSurfaceStyle("pill")
                }
                className={`liquid-btn flex-row items-center gap-2 py-1 px-2 rounded-full border ${
                  activeKey === "profile" || profileMenuOpen
                    ? "border-brand/35"
                    : ""
                }`}
              >
                <Avatar name={profileDisplayName || user?.name || "SM"} accent />
                <View className="hidden md:flex">
                  <Text className="text-[12.5px] font-semibold text-slate-ink leading-tight">
                    {profileDisplayName || user?.name || "Işgär"}
                  </Text>
                  <Text className="text-[10.5px] text-slate-muted leading-tight">
                    {profileRoleLabel ||
                      (user?.role === "BOSS"
                        ? "Eýesi"
                        : user?.titleTm || (user ? ROLE_LABELS[user.role] : ""))}
                  </Text>
                </View>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {useProfileDropdown && profileMenuOpen ? (
                <View
                  className="liquid-surface absolute right-0 top-[48px] w-[224px] border rounded-[14px] py-1.5 z-50"
                  style={getGlassSurfaceStyle("modal")}
                >
                  <View className="flex-row items-center gap-2.5 px-3.5 py-2 border-b border-slate-200/70 mb-1">
                    <Avatar
                      name={profileFullName || user?.name || "SM"}
                      accent
                    />
                    <View className="flex-1">
                      <Text
                        className="text-[13px] font-bold text-slate-ink leading-tight"
                        numberOfLines={1}
                      >
                        {profileFullName || user?.name || "Işgär"}
                      </Text>
                      <Text
                        className="text-[11px] text-slate-muted mt-0.5"
                        numberOfLines={1}
                      >
                        {user?.titleTm || (user ? ROLE_LABELS[user.role] : "")}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => {
                      setProfileMenuOpen(false);
                      onSelectNav("profile");
                    }}
                    className={`flex-row items-center gap-2.5 px-3.5 py-2.5 ${
                      activeKey === "profile"
                        ? "bg-[#FDF2F2]"
                        : "active:bg-white/60"
                    }`}
                  >
                    <User
                      size={16}
                      color={activeKey === "profile" ? "#991B1B" : "#475569"}
                    />
                    <Text
                      className={`text-[13px] ${
                        activeKey === "profile"
                          ? "font-semibold text-brand"
                          : "font-medium text-slate-ink"
                      }`}
                    >
                      Şahsy profil
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => {
                      setProfileMenuOpen(false);
                      openSettings();
                    }}
                    className={`flex-row items-center gap-2.5 px-3.5 py-2.5 ${
                      activeKey === "settings"
                        ? "bg-[#FDF2F2]"
                        : "active:bg-white/60"
                    }`}
                  >
                    <Settings
                      size={16}
                      color={activeKey === "settings" ? "#991B1B" : "#475569"}
                    />
                    <Text
                      className={`text-[13px] ${
                        activeKey === "settings"
                          ? "font-semibold text-brand"
                          : "font-medium text-slate-ink"
                      }`}
                    >
                      Sazlamalar
                    </Text>
                  </Pressable>
                  <View className="h-[1px] bg-slate-200/70 my-1" />
                  <Pressable
                    onPress={() => {
                      setProfileMenuOpen(false);
                      handleLogout();
                    }}
                    className="flex-row items-center gap-2.5 px-3.5 py-2.5 active:bg-red-50/70"
                  >
                    <LogOut size={16} color="#991B1B" />
                    <Text className="text-[13px] font-semibold text-brand">
                      Ulgamdan çyk
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          </View>
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            padding: isDesktop ? 24 : 16,
            paddingBottom: isMobile ? 104 : 32,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="w-full max-w-[1440px] self-center min-w-0">
            {children}
          </View>
        </ScrollView>

        {/* Mobile-only (<600px) bottom navigation bar */}
        {isMobile && (
          <View
            pointerEvents="box-none"
            className="absolute bottom-3 left-3 right-3 z-30 items-center"
          >
            <View
              style={getGlassSurfaceStyle("dock")}
              className="liquid-surface w-full max-w-[540px] flex-row items-center justify-between gap-1 px-2 py-1.5 rounded-full border"
            >
              {dockItems.map((item) => {
                const isActive = item.key === activeKey;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => onSelectNav(item.key)}
                    accessibilityRole="button"
                    accessibilityLabel={item.label}
                    accessibilityState={{ selected: isActive }}
                    style={
                      isActive
                        ? getLiquidButtonStyle("primary", true)
                        : undefined
                    }
                    className={`liquid-btn flex-1 items-center justify-center py-1.5 px-1.5 rounded-full border min-h-[44px] relative ${
                      isActive ? "" : "border-transparent"
                    }`}
                  >
                    <View className="relative">
                      {item.icon(isActive ? "#FFFFFF" : "#475569")}
                      {typeof item.badgeCount === "number" &&
                      item.badgeCount > 0 ? (
                        <View className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-status-danger items-center justify-center border border-white">
                          <Text className="text-[9px] font-bold text-white">
                            {item.badgeCount}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Text
                      numberOfLines={1}
                      className={`text-[10px] mt-0.5 ${
                        isActive
                          ? "font-semibold text-white"
                          : "font-medium text-slate-600"
                      }`}
                    >
                      {item.label.split(" ")[0]}
                    </Text>
                  </Pressable>
                );
              })}

              <Pressable
                onPress={() => setMobileMoreOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Köp bölümler"
                className="liquid-btn items-center justify-center py-1.5 px-3 rounded-full border border-transparent min-h-[44px] relative"
              >
                <View className="relative">
                  <LayoutGrid size={18} color="#475569" />
                  {overflowHasBadge ? (
                    <View className="w-2 h-2 rounded-full bg-status-danger absolute -top-0.5 -right-1" />
                  ) : null}
                </View>
                <Text className="text-[10px] font-medium text-slate-600 mt-0.5">
                  Köp
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>

      <ModalSheet
        visible={mobileMoreOpen}
        title="Bölümler"
        onClose={() => setMobileMoreOpen(false)}
      >
        <View className="gap-2">
          {overflowItems.map((item) => {
            const isActive = item.key === activeKey;
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  onSelectNav(item.key);
                  setMobileMoreOpen(false);
                }}
                accessibilityRole="button"
                className={`flex-row items-center justify-between px-3.5 py-3 rounded-[12px] border min-h-[44px] ${
                  isActive
                    ? "bg-brand-light border-brand/30"
                    : "bg-slate-canvas border-slate-border"
                }`}
              >
                <View className="flex-row items-center gap-3 flex-1">
                  {item.icon(isActive ? "#991B1B" : "#475569")}
                  <Text
                    className={`text-[14px] ${
                      isActive
                        ? "font-semibold text-brand"
                        : "font-medium text-slate-ink"
                    }`}
                  >
                    {item.label}
                  </Text>
                </View>
                {typeof item.badgeCount === "number" && item.badgeCount > 0 ? (
                  <View className="bg-brand rounded-full min-w-[20px] h-5 px-1.5 items-center justify-center">
                    <Text className="text-[11px] font-bold text-white">
                      {item.badgeCount}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            );
          })}

          <View className="h-[1px] bg-slate-border my-1" />

          <Pressable
            onPress={openSettings}
            accessibilityRole="button"
            className="flex-row items-center gap-3 px-3.5 py-3 rounded-[12px] bg-slate-canvas border border-slate-border min-h-[44px]"
          >
            <Settings size={18} color="#475569" />
            <Text className="text-[14px] font-medium text-slate-ink">
              Sazlamalar
            </Text>
          </Pressable>

          <Pressable
            onPress={handleLogout}
            accessibilityRole="button"
            className="flex-row items-center gap-3 px-3.5 py-3 rounded-[12px] bg-brand-light/60 border border-brand-soft min-h-[44px]"
          >
            <LogOut size={18} color="#991B1B" />
            <Text className="text-[14px] font-semibold text-brand">
              Ulgamdan çyk
            </Text>
          </Pressable>
        </View>
      </ModalSheet>

      <ModalSheet
        visible={notifModalOpen}
        title="Duýduryşlar"
        subtitle={`${unreadCount} okalmadyk`}
        onClose={() => setNotifModalOpen(false)}
      >
        <View className="gap-3">
          {notifications.length === 0 ? (
            <Text className="text-[13.5px] text-slate-600 py-4 text-center">
              Täze duýduryş ýok
            </Text>
          ) : null}
          {notifications.map((n) => (
            <Pressable
              key={n.id}
              onPress={() => handleNotificationPress(n)}
              accessibilityRole="button"
              className={`p-3.5 rounded-[10px] border ${
                n.unread
                  ? "bg-brand-light/40 border-brand-soft"
                  : "bg-slate-canvas border-slate-border"
              }`}
            >
              <View className="flex-row items-center justify-between gap-2">
                <Text className="text-[14px] font-semibold text-slate-ink flex-1">
                  {n.title}
                </Text>
                <Text className="text-[11px] text-slate-muted">{n.time}</Text>
              </View>
              <Text className="text-[13px] text-slate-600 mt-1">{n.body}</Text>
            </Pressable>
          ))}
          {unreadCount > 0 ? <Button
            label="Hemmesini okaldy belle"
            variant="secondary"
            onPress={() => {
              markAllNotificationsRead();
              showToast("Ähli duýduryşlar okaldy", "success");
            }}
          /> : null}
        </View>
      </ModalSheet>

      <ModalSheet
        visible={profileOpen}
        title="Şahsy Profil"
        onClose={() => setProfileOpen(false)}
      >
        <View className="gap-4">
          <View className="flex-row items-center gap-3.5">
            <Avatar name={user?.name || "SM"} size="lg" accent />
            <View>
              <Text className="text-[18px] font-bold text-slate-ink">
                {user?.name}
              </Text>
              <Text className="text-[13px] text-slate-muted">
                {user ? ROLE_LABELS[user.role] : ""} • {user?.phone}
              </Text>
            </View>
          </View>

          <View className="bg-slate-canvas border border-slate-border rounded-[10px] p-3.5 gap-2">
            <View className="flex-row justify-between">
              <Text className="text-[13px] text-slate-muted">Işgär ID</Text>
              <Text className="text-[13px] font-semibold text-slate-ink">
                {user?.id}
              </Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-[13px] text-slate-muted">Işe başlan wagty</Text>
              <Text className="text-[13px] font-semibold text-slate-ink">
                {user?.shiftStart || "09:00"}
              </Text>
            </View>
          </View>

          <Button label="Ulgamdan çyk" variant="danger" onPress={handleLogout} />
        </View>
      </ModalSheet>

      <ModalSheet
        visible={settingsOpen}
        title="Sazlamalar"
        onClose={() => setSettingsOpen(false)}
      >
        <View className="gap-3.5">
          <View className="p-3.5 rounded-[10px] border border-slate-border bg-slate-canvas">
            <Text className="text-[14px] font-semibold text-slate-ink">
              Logo Tiger ERP
            </Text>
            <Text className="text-[12px] text-slate-muted mt-1">
              Awto-sinhronizasiýa her 10 minutdan bir gezek işleýär.
            </Text>
          </View>
          <View className="p-3.5 rounded-[10px] border border-slate-border bg-slate-canvas">
            <Text className="text-[14px] font-semibold text-slate-ink">
              WhatsApp Habarnamalary
            </Text>
            <Text className="text-[12px] text-slate-muted mt-1">
              Görkezmeler we gyssagly sargytlar awtomatiki ugradylýar.
            </Text>
          </View>
          <Button
            label="Ýatda sakla"
            onPress={() => {
              setSettingsOpen(false);
              showToast("Sazlamalar ýatda saklandy", "success");
            }}
          />
        </View>
      </ModalSheet>

      <GlobalOverlayHost />
    </View>
  );
}
