import React, { useState } from "react";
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
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  Settings,
  User,
  X,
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
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";
import { ROLE_LABELS, ROLE_PANEL_TITLES } from "@/types/auth";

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

export function AppShell({
  navItems,
  activeKey,
  onSelectNav,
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
  const isMobile = Platform.OS !== "web" || width < 768;
  const queryClient = useQueryClient();

  const { user, clearSession } = useAuthStore();
  const {
    sidebarOpen,
    setSidebarOpen,
    searchQuery,
    setSearchQuery,
    notifications,
    markAllNotificationsRead,
    showToast,
  } = useUiStore();

  const [notifModalOpen, setNotifModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const unreadCount = notifications.filter((n) => n.unread).length;
  const resolvedPanelTitle =
    panelTitle !== undefined
      ? panelTitle
      : user
      ? ROLE_PANEL_TITLES[user.role]
      : "Başlyk Paneli";

  const handleLogout = async () => {
    setSidebarOpen(false);
    setSearchQuery("");
    queryClient.clear();
    await clearSession();
    showToast("Ulgamdan üstünlikli çykdyňyz", "info");
    router.replace("/login");
  };

  const renderSidebarContent = () => (
    <View
      style={getGlassSurfaceStyle("sidebar")}
      className="liquid-surface flex-1 border-r justify-between"
    >
      <View>
        {/* Brand Header */}
        <View className="px-4 py-3.5 border-b border-slate-200/70 flex-row items-center justify-between">
          <View className="flex-row items-center gap-2.5">
            <Image
              source={require("../../../assets/images/logo-saylan.png")}
              style={{ width: 34, height: 34 }}
              resizeMode="contain"
              accessibilityLabel="Saýlan Mebel logotipi"
            />
            <View className="justify-center">
              <Image
                source={require("../../../assets/images/saylan-wordmark.png")}
                style={{ width: 108, height: 30 }}
                resizeMode="contain"
                accessibilityLabel="Saýlan since 2020"
              />
              <Text className="text-[9.5px] font-medium text-slate-muted -mt-0.5">
                Mebel CRM
              </Text>
            </View>
          </View>
          {!isDesktop && (
            <Pressable
              onPress={() => setSidebarOpen(false)}
              accessibilityRole="button"
              accessibilityLabel="Menýuny ýapmak"
              className="w-9 h-9 rounded-[8px] items-center justify-center active:bg-slate-100"
            >
              <X size={20} color="#64748B" />
            </Pressable>
          )}
        </View>

        {/* Primary Nav */}
        <View className="px-2.5 py-3 gap-1">
          {navItems.map((item) => {
            const isActive = item.key === activeKey;
            const isSoftActive = isActive && activeNavStyle === "soft";
            const isSolidActive = isActive && activeNavStyle === "solid";
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  onSelectNav(item.key);
                  if (!isDesktop) setSidebarOpen(false);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                style={
                  isSolidActive
                    ? getLiquidButtonStyle("primary", isMobile)
                    : isSoftActive
                    ? getGlassSurfaceStyle("pill")
                    : undefined
                }
                className={`liquid-btn flex-row items-center justify-between px-3 py-2.5 min-h-[44px] border ${
                  isMobile ? "rounded-full" : "rounded-[12px]"
                } ${
                  isSolidActive
                    ? ""
                    : isSoftActive
                    ? "bg-[#FEF2F2]/85 border-brand/25"
                    : "border-transparent bg-transparent active:bg-white/60"
                }`}
              >
                <View className="flex-row items-center gap-3 flex-1">
                  {item.icon(
                    isSolidActive
                      ? "#FFFFFF"
                      : isSoftActive
                      ? "#991B1B"
                      : "#475569"
                  )}
                  <Text
                    numberOfLines={1}
                    className={`text-[14px] flex-1 ${
                      isSolidActive
                        ? "font-semibold text-white"
                        : isSoftActive
                        ? "font-semibold text-brand"
                        : "font-medium text-slate-ink"
                    }`}
                  >
                    {item.label}
                  </Text>
                </View>
                {typeof item.badgeCount === "number" &&
                (item.badgeCount > 0 || item.showZeroBadge) ? (
                  <View
                    className={`rounded-full min-w-[20px] h-5 px-1.5 items-center justify-center ${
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
                      className={`text-[11px] font-bold ${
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

      {/* Bottom Footer Nav */}
      <View className="px-2.5 py-3 border-t border-slate-200/70 gap-1">
        <Pressable
          onPress={() => {
            if (hasSettingsView) {
              onSelectNav("settings");
            } else {
              setSettingsOpen(true);
            }
            if (!isDesktop) setSidebarOpen(false);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: activeKey === "settings" }}
          style={
            activeKey === "settings" && activeNavStyle === "solid"
              ? getLiquidButtonStyle("primary", isMobile)
              : undefined
          }
          className={`liquid-btn flex-row items-center gap-3 px-3 py-2.5 min-h-[44px] border ${
            isMobile ? "rounded-full" : "rounded-[12px]"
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
          <Text
            className={`text-[14px] ${
              activeKey === "settings"
                ? activeNavStyle === "soft"
                  ? "font-semibold text-brand"
                  : "font-semibold text-white"
                : "font-medium text-slate-ink"
            }`}
          >
            Sazlamalar
          </Text>
        </Pressable>
        <Pressable
          onPress={handleLogout}
          accessibilityRole="button"
          className="flex-row items-center gap-3 px-3 py-2.5 rounded-[10px] min-h-[44px] active:bg-red-50"
        >
          <LogOut size={18} color="#991B1B" />
          <Text className="text-[14px] font-medium text-brand">Ulgamdan çyk</Text>
        </Pressable>
      </View>
    </View>
  );

  const dockItems = navItems.slice(0, 4);

  return (
    <View style={getAmbientCanvasStyle()} className="flex-1 flex-row relative">
      {/* Desktop Fixed Sidebar */}
      {isDesktop && <View className="w-[248px]">{renderSidebarContent()}</View>}

      {/* Mobile Drawer Overlay */}
      {!isDesktop && sidebarOpen && (
        <View
          className="absolute inset-0 z-40 flex-row"
          style={
            Platform.OS === "web"
              ? ({ backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)" } as object)
              : undefined
          }
        >
          <View className="w-[272px] h-full shadow-lg z-50">
            {renderSidebarContent()}
          </View>
          <Pressable
            className="flex-1 bg-slate-900/35"
            onPress={() => setSidebarOpen(false)}
          />
        </View>
      )}

      {/* Main Column */}
      <View className="flex-1 min-w-0">
        {/* Top Liquid Glass Header */}
        <View
          style={getGlassSurfaceStyle("chrome")}
          className="liquid-surface h-[64px] border-b px-4 md:px-6 flex-row items-center justify-between gap-3 relative z-30"
        >
          <View className="flex-row items-center gap-3">
            {!isDesktop && (
              <Pressable
                onPress={() => setSidebarOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Menýuny açmak"
                style={getLiquidButtonStyle("secondary", true)}
                className="liquid-btn w-10 h-10 rounded-full border items-center justify-center"
              >
                <Menu size={19} color="#1E293B" />
              </Pressable>
            )}
            <View className="flex-shrink">
              {resolvedPanelTitle ? (
                <Text
                  className="text-[18px] font-bold text-slate-ink tracking-tight leading-tight"
                  numberOfLines={1}
                >
                  {resolvedPanelTitle}
                </Text>
              ) : null}
              {panelSubtitle ? (
                <Text
                  className="text-[12px] text-slate-muted mt-0.5"
                  numberOfLines={1}
                >
                  {panelSubtitle}
                </Text>
              ) : null}
            </View>
          </View>

          <View className="flex-row items-center gap-2.5 md:gap-4">
            {showSearch ? (
              <View
                style={getGlassSurfaceStyle("pill")}
                className="liquid-surface hidden sm:flex flex-row items-center border rounded-full px-3.5 h-10 w-[220px] lg:w-[260px]"
              >
                <Search size={15} color="#94A3B8" />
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
                className="liquid-surface hidden sm:flex flex-row items-center gap-2 border rounded-full px-3 py-1.5"
              >
                <View className="w-2 h-2 rounded-full bg-status-success" />
                <Text className="text-[12px] font-medium text-slate-ink">
                  {statusPillText}
                </Text>
              </View>
            ) : null}

            {/* Notifications Bell */}
            <Pressable
              onPress={() => setNotifModalOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Duýduryşlar"
              style={getGlassSurfaceStyle("pill")}
              className="liquid-btn w-10 h-10 rounded-full border items-center justify-center relative"
            >
              <Bell size={18} color="#1E293B" />
              {unreadCount > 0 ? (
                <View className="w-2.5 h-2.5 rounded-full bg-status-danger absolute top-2 right-2 border-2 border-white" />
              ) : null}
            </Pressable>

            {/* User Profile Pill */}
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
                accessibilityLabel="Profil maglumatlary"
                style={
                  activeKey === "profile" || profileMenuOpen
                    ? getLiquidButtonStyle("secondary", isMobile)
                    : getGlassSurfaceStyle("pill")
                }
                className={`liquid-btn flex-row items-center gap-2.5 py-1 px-2.5 rounded-full border ${
                  activeKey === "profile" || profileMenuOpen
                    ? "border-brand/35"
                    : ""
                }`}
              >
                <Avatar name={profileDisplayName || user?.name || "SM"} accent />
                <View className="hidden md:flex">
                  <Text className="text-[13px] font-semibold text-slate-ink leading-tight">
                    {profileDisplayName || user?.name || "Döwran S."}
                  </Text>
                  <Text className="text-[11px] text-slate-muted leading-tight">
                    ({profileRoleLabel || (user?.role === "BOSS" ? "Eýesi" : user?.titleTm || (user ? ROLE_LABELS[user.role] : ""))})
                  </Text>
                </View>
                <ChevronDown size={15} color="#64748B" />
              </Pressable>

              {useProfileDropdown && profileMenuOpen ? (
                <View
                  className="liquid-surface absolute right-0 top-[52px] w-[232px] border rounded-[16px] py-1.5 z-50"
                  style={getGlassSurfaceStyle("modal")}
                >
                  {/* Dropdown Header: Avatar + Full Name + Role */}
                  <View className="flex-row items-center gap-2.5 px-3.5 py-2.5 border-b border-slate-200/70 mb-1">
                    <Avatar
                      name={profileFullName || user?.name || "Aýna M."}
                      accent
                    />
                    <View className="flex-1">
                      <Text
                        className="text-[13px] font-bold text-slate-ink leading-tight"
                        numberOfLines={1}
                      >
                        {profileFullName || user?.name || "Aýna Meredowa"}
                      </Text>
                      <Text
                        className="text-[11px] text-slate-muted mt-0.5"
                        numberOfLines={1}
                      >
                        {user?.titleTm || (user ? ROLE_LABELS[user.role] : "Kassir")}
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
                      onSelectNav("settings");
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

        {/* Scrollable Workspace */}
        <ScrollView
          className="flex-1"
          contentContainerStyle={{
            padding: isDesktop ? 24 : 16,
            paddingBottom: isDesktop ? 40 : 112,
          }}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>

        {/* Mobile Floating Liquid Glass Navigation Dock */}
        {!isDesktop && (
          <View
            pointerEvents="box-none"
            className="absolute bottom-3.5 left-3 right-3 z-30 items-center"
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
                    accessibilityState={{ selected: isActive }}
                    style={
                      isActive
                        ? getLiquidButtonStyle("primary", true)
                        : undefined
                    }
                    className={`liquid-btn flex-1 items-center justify-center py-2 px-2 rounded-full border relative ${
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
                onPress={() => setSidebarOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Ähli bölümler"
                className="liquid-btn items-center justify-center py-2 px-3 rounded-full border border-transparent"
              >
                <Menu size={18} color="#475569" />
                <Text className="text-[10px] font-medium text-slate-600 mt-0.5">
                  Menýu
                </Text>
              </Pressable>
            </View>
          </View>
        )}
      </View>

      {/* Notifications Modal */}
      <ModalSheet
        visible={notifModalOpen}
        title="Duýduryşlar"
        subtitle={`${unreadCount} okalmadyk habarnama`}
        onClose={() => setNotifModalOpen(false)}
      >
        <View className="gap-3">
          {notifications.map((n) => (
            <View
              key={n.id}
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
            </View>
          ))}
          <Button
            label="Hemmesini okaldy belle"
            variant="secondary"
            onPress={() => {
              markAllNotificationsRead();
              showToast("Ähli duýduryşlar okaldy bellendi", "success");
            }}
          />
        </View>
      </ModalSheet>

      {/* Profile Modal */}
      <ModalSheet
        visible={profileOpen}
        title="Şahsy Profil"
        subtitle="Saýlan Mebel CRM işgär maglumatlary"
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
            <View className="flex-row justify-between">
              <Text className="text-[13px] text-slate-muted">Dil</Text>
              <Text className="text-[13px] font-semibold text-slate-ink">
                Türkmençe (TM)
              </Text>
            </View>
          </View>

          <Button label="Ulgamdan çyk" variant="danger" onPress={handleLogout} />
        </View>
      </ModalSheet>

      {/* Settings Modal */}
      <ModalSheet
        visible={settingsOpen}
        title="Ulgam Sazlamalary"
        subtitle="Logo Tiger we WhatsApp integrasiýa ýagdaýy"
        onClose={() => setSettingsOpen(false)}
      >
        <View className="gap-3.5">
          <View className="p-3.5 rounded-[10px] border border-slate-border bg-slate-canvas">
            <Text className="text-[14px] font-semibold text-slate-ink">
              Logo Tiger ERP Integrasiýasy
            </Text>
            <Text className="text-[12px] text-slate-muted mt-1">
              Awto-sinhronizasiýa her 10 minutdan bir gezek işleýär.
            </Text>
          </View>
          <View className="p-3.5 rounded-[10px] border border-slate-border bg-slate-canvas">
            <Text className="text-[14px] font-semibold text-slate-ink">
              WhatsApp Business Habarnamalary
            </Text>
            <Text className="text-[12px] text-slate-muted mt-1">
              Görkezmeler we gyssagly sargytlar awtomatiki ugradylýar.
            </Text>
          </View>
          <Button
            label="Sazlamalary ýatda sakla"
            onPress={() => {
              setSettingsOpen(false);
              showToast("Sazlamalar üstünlikli ýatda saklandy", "success");
            }}
          />
        </View>
      </ModalSheet>

      {/* Global Overlays: Team Chat (all 8 roles) + Boss AI Assistant (BOSS only) */}
      <GlobalOverlayHost />
    </View>
  );
}
