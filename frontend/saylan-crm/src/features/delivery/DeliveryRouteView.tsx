import React, { useMemo, useState } from "react";
import * as Linking from "expo-linking";
import Svg, {
  Circle,
  Line,
  Path,
  Polygon,
  Polyline,
  Rect,
} from "react-native-svg";
import {
  Check,
  Clock,
  Compass,
  Gauge,
  Hourglass,
  MapPin,
  Navigation,
  Phone,
  Settings,
  Smartphone,
  Truck,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import { Pressable, Text, useWindowDimensions, View } from "react-native";
import { Card } from "@/components/ui/Card";
import { LoadingState } from "@/components/ui/DataState";
import {
  useDeliveryRouteQuery,
  useOptimizeDeliveryRouteMutation,
} from "@/hooks/useCrmQueries";
import { useUiStore } from "@/store/uiStore";
import { DeliveryRouteStop } from "@/types/crm";

export function DeliveryRouteView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;

  const showToast = useUiStore((s) => s.showToast);

  const { data: routeData, isLoading } = useDeliveryRouteQuery();
  const optimizeMutation = useOptimizeDeliveryRouteMutation();

  const [selectedStopId, setSelectedStopId] = useState<string>("stop-2");
  const [navActive, setNavActive] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);

  const stops = routeData?.stops ?? [];
  const kpi = routeData?.kpi;

  const selectedStop: DeliveryRouteStop | null = useMemo(() => {
    return stops.find((s) => s.id === selectedStopId) || stops[1] || stops[0] || null;
  }, [stops, selectedStopId]);

  const handleOptimize = async () => {
    try {
      const res = await optimizeMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Marşruty optimizirlemekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleOpenExternalMap = async (provider: "google" | "yandex") => {
    const target = selectedStop ?? stops[1];
    if (!target) return;
    const url =
      provider === "google"
        ? `https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}`
        : `https://yandex.com/maps/?rtext=~${target.lat},${target.lng}&rtt=auto`;
    try {
      await Linking.openURL(url);
    } catch {
      // Fallback toast on environments without browser handler
    }
    showToast(
      provider === "google"
        ? `Google Maps açyldy: ${target.address}`
        : `Ýandeks Nawigasiýa açyldy: ${target.address}`,
      "info"
    );
  };

  const handleToggleNavigation = () => {
    const next = !navActive;
    setNavActive(next);
    showToast(
      next
        ? `GPS Nawigasiýa başlandy: ${selectedStop?.title ?? ""}`
        : "GPS Nawigasiýa wagtlaýyn togtadyldy",
      next ? "success" : "info"
    );
  };

  const handleToggleVoice = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    showToast(
      next ? "Sesli ugur görkeziji açyldy" : "Sesli ugur görkeziji öçürildi",
      "info"
    );
  };

  if (isLoading || !routeData || !kpi) {
    return (
      <View className="py-12">
        <LoadingState label="Marşrut we karta ýüklenýär..." />
      </View>
    );
  }

  const activeOverlayTitle =
    selectedStop && selectedStop.id !== "stop-2"
      ? `${selectedStop.customerName || "Ammar"} • ${selectedStop.address.split(",")[0]}`
      : routeData.etaOverlay.title;
  const activeOverlayEta =
    selectedStop && selectedStop.id !== "stop-2"
      ? `${selectedStop.distanceLabel || "Başlangyç"} • ${selectedStop.etaLabel || "09:15"}`
      : routeData.etaOverlay.distanceEta;

  return (
    <View className="gap-5">
      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Jemi aralyk / Ugur
            </Text>
            <Navigation size={18} color="#475569" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.totalDistanceLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.totalStopsSummary}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Şu wagtky ýagdaý
            </Text>
            <Truck size={18} color="#475569" />
          </View>
          <Text className="text-[24px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.currentStatusLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.currentStatusSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Garaşylýan wagt
            </Text>
            <Clock size={18} color="#475569" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.etaLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.etaSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Ulag & Ýangyç
            </Text>
            <Gauge size={18} color="#475569" />
          </View>
          <Text
            className="text-[20px] font-bold text-slate-ink mt-2.5 tracking-tight"
            numberOfLines={1}
          >
            {kpi.vehicleLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1.5">
            {kpi.vehicleSub}
          </Text>
        </Card>
      </View>

      {/* Split View: Left 48% / Right 52% */}
      <View
        className="gap-5"
        style={{ flexDirection: isWide ? "row" : "column" }}
      >
        {/* Left Card (48%): Ordered Route Stops */}
        <Card
          className="rounded-[12px]"
          style={isWide ? { flex: 48 } : undefined}
        >
          <View className="flex-row items-start justify-between flex-wrap gap-2 mb-4">
            <View>
              <Text className="text-[17px] font-bold text-slate-ink">
                Marşrut & Duralgalar
              </Text>
              <Text className="text-[12.5px] text-slate-muted mt-0.5">
                Ugur tertibi (Optimizirlenen)
              </Text>
            </View>

            <Pressable
              onPress={handleOptimize}
              disabled={optimizeMutation.isPending}
              className="flex-row items-center gap-1.5 px-3 py-2 rounded-[9px] border border-slate-border bg-white active:bg-slate-50"
            >
              <Settings size={14} color="#475569" />
              <Text className="text-[12.5px] font-medium text-slate-ink">
                {optimizeMutation.isPending
                  ? "Optimizirlenýär..."
                  : "Marşruty üýtget / Optimizirle"}
              </Text>
            </Pressable>
          </View>

          {/* Vertical Timeline Stop Cards */}
          <View className="gap-3">
            {stops.map((stop, idx) => {
              const isSelected = stop.id === selectedStop?.id;
              const isActiveRoute = stop.status === "active";
              const isCompleted = stop.status === "completed";
              const isHighlighted = isActiveRoute || isSelected;

              return (
                <View key={stop.id} className="relative">
                  {/* Vertical connecting line */}
                  {idx < stops.length - 1 ? (
                    <View
                      pointerEvents="none"
                      className="absolute left-[18px] top-[34px] bottom-[-14px] w-[1.5px] bg-slate-200 z-0"
                    />
                  ) : null}

                  <Pressable
                    onPress={() => setSelectedStopId(stop.id)}
                    className={`relative z-10 p-3.5 rounded-[12px] border ${
                      isActiveRoute
                        ? "border-brand bg-[#FEF2F2]/75"
                        : isHighlighted
                        ? "border-brand/60 bg-[#FEF2F2]/35"
                        : "border-slate-border bg-white active:bg-slate-50"
                    }`}
                  >
                    <View className="flex-row items-start justify-between gap-2.5">
                      <View className="flex-row items-start gap-2.5 flex-1">
                        {/* Step Status Icon */}
                        <View className="mt-0.5 items-center gap-1">
                          {isCompleted ? (
                            <View className="w-5 h-5 rounded-full bg-[#10B981] items-center justify-center">
                              <Check
                                size={12}
                                color="#FFFFFF"
                                strokeWidth={2.8}
                              />
                            </View>
                          ) : isActiveRoute ? (
                            <>
                              <MapPin size={18} color="#991B1B" />
                              <Hourglass size={13} color="#D97706" />
                            </>
                          ) : (
                            <View className="w-5 h-5 rounded-full border border-dashed border-slate-400 bg-white" />
                          )}
                        </View>

                        {/* Stop Details */}
                        <View className="flex-1 gap-0.5">
                          <Text className="text-[14px] font-bold text-slate-ink">
                            {stop.title}
                          </Text>

                          {stop.warehouseNote ? (
                            <Text className="text-[12.5px] text-slate-muted">
                              {stop.warehouseNote}
                            </Text>
                          ) : (
                            <>
                              <Text className="text-[12.5px] text-slate-600">
                                Müşderi: {stop.customerName} •{" "}
                                {stop.customerPhone}
                              </Text>
                              <Text className="text-[12.5px] text-slate-600">
                                Salgy: {stop.address}
                              </Text>
                              {stop.distanceLabel ? (
                                <Text className="text-[12px] text-slate-muted">
                                  Aralyk: {stop.distanceLabel} • {stop.etaLabel}
                                </Text>
                              ) : null}
                            </>
                          )}

                          {/* Quick Action Buttons for Active Stop */}
                          {isActiveRoute ? (
                            <View className="flex-row flex-wrap items-center gap-2 mt-2">
                              <Pressable
                                onPress={() =>
                                  showToast(
                                    `${stop.customerName} (${stop.customerPhone}) jaň edilýär...`,
                                    "info"
                                  )
                                }
                                className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
                              >
                                <Phone size={13} color="#475569" />
                                <Text className="text-[12px] font-medium text-slate-ink">
                                  Jaň et
                                </Text>
                              </Pressable>

                              <Pressable
                                onPress={() => handleOpenExternalMap("google")}
                                className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
                              >
                                <Compass size={13} color="#475569" />
                                <Text className="text-[12px] font-medium text-slate-ink">
                                  GPS Nawigator
                                </Text>
                              </Pressable>
                            </View>
                          ) : null}
                        </View>
                      </View>

                      {/* Status Badge */}
                      <View
                        className={`px-2.5 py-1 rounded-[6px] ${
                          isCompleted
                            ? "bg-[#DCFCE7]"
                            : isActiveRoute
                            ? "bg-[#FEF3C7]"
                            : "bg-[#F1F5F9]"
                        }`}
                      >
                        <Text
                          className={`text-[11px] font-semibold ${
                            isCompleted
                              ? "text-[#15803D]"
                              : isActiveRoute
                              ? "text-[#B45309]"
                              : "text-slate-600"
                          }`}
                        >
                          {stop.statusBadge}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                </View>
              );
            })}
          </View>
        </Card>

        {/* Right Card (52%): Interactive Ashgabat City Map */}
        <Card
          className="rounded-[12px] justify-between"
          style={isWide ? { flex: 52 } : undefined}
        >
          <View className="flex-1">
            <View className="flex-row items-center justify-between mb-3">
              <Text className="text-[17px] font-bold text-slate-ink">
                Ýol kartasy (Aşgabat şäheri)
              </Text>
              {navActive ? (
                <View className="px-2.5 py-1 rounded-full bg-[#DCFCE7] flex-row items-center gap-1.5">
                  <View className="w-2 h-2 rounded-full bg-[#10B981]" />
                  <Text className="text-[11.5px] font-semibold text-[#15803D]">
                    Nawigasiýa aktiw
                  </Text>
                </View>
              ) : null}
            </View>

            {/* Interactive Vector Ashgabat Map */}
            <View className="relative w-full h-[430px] rounded-[12px] border border-slate-border overflow-hidden bg-[#E5EAF0]">
              <Svg
                width="100%"
                height="100%"
                viewBox="0 0 600 430"
                preserveAspectRatio="none"
              >
                {/* City Blocks & Parks */}
                <Rect x="0" y="0" width="600" height="430" fill="#E8EDF2" />
                <Polygon
                  points="10,120 120,105 140,210 15,220"
                  fill="#DDE7DD"
                />
                <Polygon
                  points="360,215 470,215 485,310 350,310"
                  fill="#DDE7DD"
                />
                <Polygon
                  points="490,30 585,40 580,150 475,135"
                  fill="#E1E8DF"
                />
                <Polygon
                  points="220,25 360,20 350,125 210,115"
                  fill="#DFE6EC"
                />

                {/* Secondary Street Grid */}
                <Line
                  x1="0"
                  y1="75"
                  x2="600"
                  y2="115"
                  stroke="#FFFFFF"
                  strokeWidth="4"
                />
                <Line
                  x1="0"
                  y1="260"
                  x2="600"
                  y2="290"
                  stroke="#FFFFFF"
                  strokeWidth="4"
                />
                <Line
                  x1="165"
                  y1="0"
                  x2="155"
                  y2="430"
                  stroke="#FFFFFF"
                  strokeWidth="4"
                />
                <Line
                  x1="395"
                  y1="0"
                  x2="420"
                  y2="430"
                  stroke="#FFFFFF"
                  strokeWidth="4"
                />

                {/* Major Ashgabat Avenues */}
                {/* Magtymguly sayoly */}
                <Path
                  d="M 0 148 Q 180 165 360 198 T 600 242"
                  stroke="#FFFFFF"
                  strokeWidth="10"
                  fill="none"
                />
                {/* Andalyp kocesi */}
                <Line
                  x1="56"
                  y1="0"
                  x2="48"
                  y2="430"
                  stroke="#FFFFFF"
                  strokeWidth="9"
                />
                {/* Bitarap Turkmenistan sayoly */}
                <Path
                  d="M 275 430 L 285 275 L 330 145 L 420 0"
                  stroke="#FFFFFF"
                  strokeWidth="11"
                  fill="none"
                />
                {/* 10 yyl Abadancylyk sayoly */}
                <Path
                  d="M 0 345 L 310 355 L 600 385"
                  stroke="#FFFFFF"
                  strokeWidth="10"
                  fill="none"
                />
                {/* Gurbansoltan eje sayoly */}
                <Path
                  d="M 330 145 L 485 0"
                  stroke="#F8FAFC"
                  strokeWidth="9"
                  fill="none"
                />

                {/* Upcoming Dashed Route: #1024 -> #1025 -> #1026 -> #1027 */}
                <Polyline
                  points="324,138 450,70 504,172 438,340"
                  fill="none"
                  stroke="#94A3B8"
                  strokeWidth="3.5"
                  strokeDasharray="7,7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Active Route Polyline: 1. Ammar -> 2. Sargyt #1024 */}
                <Polyline
                  points="114,314 148,314 148,266 282,272 288,210 324,138"
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={0.85}
                />
                <Polyline
                  points="205,268 282,272 288,210 324,138"
                  fill="none"
                  stroke="#DC2626"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />

                {/* Active Truck Halo */}
                <Circle
                  cx="324"
                  cy="138"
                  r="24"
                  fill="#F59E0B"
                  opacity={0.22}
                />
              </Svg>

              {/* Street & District Labels */}
              <View pointerEvents="none" className="absolute inset-0">
                <Text
                  className="absolute text-[10.5px] font-medium text-slate-500"
                  style={{ top: "36%", left: "9%" }}
                >
                  Magtymguly şaýoly
                </Text>
                <Text
                  className="absolute text-[10.5px] font-medium text-slate-500"
                  style={{ top: "68%", left: "48%" }}
                >
                  Parahat 4
                </Text>
                <Text
                  className="absolute text-[10.5px] font-medium text-slate-600"
                  style={{ top: "55%", left: "69%" }}
                >
                  Berkarar
                </Text>
                <Text
                  className="absolute text-[10.5px] font-medium text-slate-500"
                  style={{ top: "89%", left: "73%" }}
                >
                  Gurtly
                </Text>
                <Text
                  className="absolute text-[10px] font-medium text-slate-500"
                  style={{ top: "82%", left: "44%" }}
                >
                  10 ýyl Abadançylyk şaýoly
                </Text>
              </View>

              {/* Floating Top-Left ETA Overlay Card */}
              <View className="absolute top-3 left-3 bg-white/95 border border-slate-border rounded-[12px] px-3.5 py-2.5 shadow-sm max-w-[235px]">
                <Text className="text-[13.5px] font-bold text-slate-ink">
                  {activeOverlayTitle}
                </Text>
                <Text className="text-[12px] text-slate-600 mt-0.5">
                  {activeOverlayEta}
                </Text>
                <Text className="text-[11.5px] text-slate-muted mt-0.5">
                  {routeData.etaOverlay.traffic}
                </Text>
              </View>

              {/* Interactive Map Pins */}
              {stops.map((stop) => {
                const isSelected = stop.id === selectedStop?.id;
                const isActive = stop.status === "active";
                const isCompleted = stop.status === "completed";

                return (
                  <Pressable
                    key={stop.id}
                    onPress={() => setSelectedStopId(stop.id)}
                    className="absolute items-center"
                    style={{
                      left: `${stop.mapX}%`,
                      top: `${stop.mapY}%`,
                      transform: [{ translateX: -48 }, { translateY: -22 }],
                    }}
                  >
                    {isActive ? (
                      <View className="w-9 h-9 rounded-full bg-[#F59E0B] border-2 border-white items-center justify-center shadow-sm">
                        <Truck size={17} color="#FFFFFF" />
                      </View>
                    ) : isCompleted ? (
                      <View className="w-7 h-7 rounded-full bg-[#10B981] border-2 border-white items-center justify-center shadow-sm">
                        <MapPin size={14} color="#FFFFFF" />
                      </View>
                    ) : (
                      <View
                        className={`w-7 h-7 rounded-full border-2 border-white items-center justify-center shadow-sm ${
                          isSelected ? "bg-brand" : "bg-slate-500"
                        }`}
                      >
                        <MapPin size={13} color="#FFFFFF" />
                      </View>
                    )}

                    <View
                      className={`mt-1 px-2.5 py-1 rounded-[7px] border shadow-sm ${
                        isActive
                          ? "bg-white border-[#F59E0B]"
                          : isSelected
                          ? "bg-white border-brand"
                          : "bg-white/95 border-slate-border"
                      }`}
                    >
                      <Text
                        className={`text-[11px] font-semibold text-center ${
                          isActive ? "text-[#B45309]" : "text-slate-ink"
                        }`}
                        numberOfLines={1}
                      >
                        {stop.mapPinLabel}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Bottom Navigation Bar (4 Outline Buttons) */}
          <View className="flex-row flex-wrap gap-2 mt-4">
            <Pressable
              onPress={() => handleOpenExternalMap("google")}
              className="flex-1 min-w-[130px] flex-row items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-[9px] border border-slate-border bg-white active:bg-slate-50"
            >
              <MapPin size={14} color="#2563EB" />
              <Text
                className="text-[12px] font-medium text-slate-ink"
                numberOfLines={1}
              >
                Google Maps-da aç
              </Text>
            </Pressable>

            <Pressable
              onPress={() => handleOpenExternalMap("yandex")}
              className="flex-1 min-w-[135px] flex-row items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-[9px] border border-slate-border bg-white active:bg-slate-50"
            >
              <MapPin size={14} color="#DC2626" />
              <Text
                className="text-[12px] font-medium text-slate-ink"
                numberOfLines={1}
              >
                Ýandeks Nawigasiýa
              </Text>
            </Pressable>

            <Pressable
              onPress={handleToggleNavigation}
              className={`flex-1 min-w-[135px] flex-row items-center justify-center gap-1.5 px-2.5 py-2.5 rounded-[9px] border ${
                navActive
                  ? "bg-brand border-brand"
                  : "bg-white border-slate-border active:bg-slate-50"
              }`}
            >
              <Smartphone size={14} color={navActive ? "#FFFFFF" : "#475569"} />
              <Text
                className={`text-[12px] font-medium ${
                  navActive ? "text-white" : "text-slate-ink"
                }`}
                numberOfLines={1}
              >
                {navActive ? "Nawigasiýa işjeň" : "Nawigasiýany başlat"}
              </Text>
            </Pressable>

            <Pressable
              onPress={handleToggleVoice}
              className={`flex-row items-center justify-center gap-1.5 px-3 py-2.5 rounded-[9px] border ${
                voiceEnabled
                  ? "bg-white border-slate-border active:bg-slate-50"
                  : "bg-slate-100 border-slate-border"
              }`}
            >
              {voiceEnabled ? (
                <Volume2 size={14} color="#475569" />
              ) : (
                <VolumeX size={14} color="#94A3B8" />
              )}
              <Text className="text-[12px] font-medium text-slate-ink">
                Sesli ugur
              </Text>
            </Pressable>
          </View>
        </Card>
      </View>
    </View>
  );
}
