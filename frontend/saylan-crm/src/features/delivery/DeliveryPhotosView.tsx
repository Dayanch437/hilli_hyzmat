import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  Download,
  Eye,
  Image as ImageIcon,
  PenLine,
  PenTool,
  Plus,
  RefreshCw,
} from "lucide-react-native";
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
import Svg, { Line, Path, Rect } from "react-native-svg";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { API_BASE_URL } from "@/config/env";
import {
  useDeliveryPhotosQuery,
  useUploadDeliveryPhotoMutation,
} from "@/hooks/useCrmQueries";
import { apiClient } from "@/lib/api";
import { notConnected, printDocument, openWhatsApp } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { DeliveryPhotoAsset, DeliveryPhotoOrderItem } from "@/types/crm";

type PhotoFilterTab = "all" | "approved" | "pending";

function resolveProtectedPhotoUrl(rawUrl: string): string {
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const origin = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
  return `${origin}${rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`}`;
}

function PhotoAssetPreview({ asset }: { asset: DeliveryPhotoAsset }) {
  const [blobUri, setBlobUri] = useState<string | null>(null);

  useEffect(() => {
    if (!asset.url || Platform.OS !== "web") return;
    let active = true;
    let createdUrl: string | null = null;
    apiClient
      .get<Blob>(resolveProtectedPhotoUrl(asset.url), {
        responseType: "blob",
        baseURL: "",
      })
      .then((res) => {
        if (!active) return;
        createdUrl = URL.createObjectURL(res.data);
        setBlobUri(createdUrl);
      })
      .catch(() => {
        // Fallback to SVG preview when offline or file unavailable
      });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [asset.url]);

  if (blobUri) {
    return (
      <View className="w-full h-[142px] rounded-t-[10px] overflow-hidden bg-slate-100">
        <Image
          source={{ uri: blobUri }}
          className="w-full h-full"
          resizeMode="cover"
          accessibilityLabel={asset.label}
        />
      </View>
    );
  }

  if (asset.previewTheme === "signature") {
    return (
      <View className="w-full h-[142px] rounded-t-[10px] bg-[#1E293B] p-2.5 items-center justify-center">
        <View className="w-full h-full rounded-[6px] bg-white px-2.5 py-2 justify-between border border-slate-200">
          <View className="gap-1">
            <Text className="text-[7px] font-bold text-slate-700 text-center">
              SAÝLAN MEBEL • KABUL EDIŞ AKTY
            </Text>
            <View className="h-[1px] bg-slate-200" />
            <View className="flex-row justify-between">
              <View className="w-10 h-1.5 rounded bg-slate-200" />
              <View className="w-8 h-1.5 rounded bg-slate-200" />
            </View>
            <View className="w-14 h-1.5 rounded bg-slate-100" />
          </View>

          <View className="items-center py-1">
            <Text
              className="text-[17px] text-slate-900"
              style={{ fontStyle: "italic", fontWeight: "600" }}
            >
              {asset.signerName || "-"}
            </Text>
            <Svg width="90" height="14" viewBox="0 0 90 14">
              <Path
                d="M 8 10 Q 32 2 55 8 T 84 6"
                stroke="#0F172A"
                strokeWidth="1.5"
                fill="none"
              />
            </Svg>
          </View>

          <View className="flex-row justify-between items-center border-t border-slate-100 pt-1">
            <Text className="text-[7px] text-slate-400">Sanly gol</Text>
            <Text className="text-[7px] font-semibold text-[#10B981]">
              ✓ Tassyklanan
            </Text>
          </View>
        </View>
      </View>
    );
  }

  const bgByTheme =
    asset.previewTheme === "wardrobe"
      ? "#D9CFC3"
      : asset.previewTheme === "dining"
      ? "#DCD5C9"
      : asset.previewTheme === "sofa"
      ? "#D5DBE2"
      : "#DFD6C7";

  return (
    <View
      className="w-full h-[142px] rounded-t-[10px] overflow-hidden"
      style={{ backgroundColor: bgByTheme }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 220 142" preserveAspectRatio="none">
        <Rect x="0" y="0" width="220" height="96" fill={bgByTheme} />
        <Rect x="0" y="96" width="220" height="46" fill="#C4B5A2" />
        <Rect x="155" y="16" width="46" height="62" rx="3" fill="#F8FAFC" opacity={0.85} />
        <Line x1="178" y1="16" x2="178" y2="78" stroke="#CBD5E1" strokeWidth="2" />

        {asset.previewTheme === "wardrobe" ? (
          <>
            <Rect x="58" y="22" width="84" height="88" rx="3" fill="#6F4E37" />
            <Rect x="64" y="28" width="22" height="76" fill="#8B654A" />
            <Rect x="90" y="28" width="24" height="76" fill="#E2E8F0" opacity={0.85} />
            <Rect x="118" y="28" width="18" height="76" fill="#8B654A" />
          </>
        ) : asset.previewTheme === "dining" ? (
          <>
            <Rect x="44" y="72" width="110" height="12" rx="3" fill="#7C5438" />
            <Rect x="56" y="84" width="8" height="32" fill="#5C3D28" />
            <Rect x="134" y="84" width="8" height="32" fill="#5C3D28" />
            <Rect x="24" y="64" width="16" height="44" rx="2" fill="#9A7254" />
            <Rect x="158" y="64" width="16" height="44" rx="2" fill="#9A7254" />
          </>
        ) : asset.previewTheme === "sofa" ? (
          <>
            <Rect x="28" y="64" width="132" height="44" rx="6" fill="#64748B" />
            <Rect x="36" y="74" width="116" height="24" rx="4" fill="#94A3B8" />
            <Rect x="28" y="84" width="46" height="34" rx="4" fill="#475569" />
          </>
        ) : (
          <>
            <Rect x="34" y="50" width="96" height="48" rx="4" fill="#78563E" />
            <Rect x="40" y="68" width="116" height="42" rx="5" fill="#F1ECE4" />
            <Rect x="46" y="60" width="34" height="14" rx="4" fill="#FFFFFF" />
            <Rect x="86" y="60" width="34" height="14" rx="4" fill="#FFFFFF" />
            <Rect x="40" y="96" width="116" height="16" rx="3" fill="#5E412F" />
          </>
        )}
      </Svg>
    </View>
  );
}

export function DeliveryPhotosView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);

  const { data: photosData, isLoading, refetch } = useDeliveryPhotosQuery();
  const uploadMutation = useUploadDeliveryPhotoMutation();

  const [activeTab, setActiveTab] = useState<PhotoFilterTab>("all");
  const [selectedOrderId, setSelectedOrderId] = useState<string>("del-1025");

  const [previewAsset, setPreviewAsset] = useState<DeliveryPhotoAsset | null>(
    null
  );
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadKind, setUploadKind] = useState<"photo" | "signature">("photo");
  const [uploadLabel, setUploadLabel] = useState("");
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const orders = photosData?.orders ?? [];
  const kpi = photosData?.kpi;

  const approvedCount = orders.filter((o) => o.status === "approved").length;
  const pendingCount = orders.length - approvedCount;

  const filteredOrders = useMemo(() => {
    if (activeTab === "all") return orders;
    if (activeTab === "approved") {
      return orders.filter((o) => o.status === "approved");
    }
    return orders.filter((o) => o.status !== "approved");
  }, [orders, activeTab]);

  const selectedOrder: DeliveryPhotoOrderItem | null = useMemo(() => {
    return orders.find((o) => o.id === selectedOrderId) || orders[0] || null;
  }, [orders, selectedOrderId]);

  const handleUploadAsset = async () => {
    if (!selectedOrder) return;
    if (Platform.OS === "web" && !selectedFile) {
      showToast("Surat faýlyny saýlaň (JPG, PNG ýa-da WEBP)", "warning");
      return;
    }
    if (selectedFile && selectedFile.size > 10 * 1024 * 1024) {
      showToast("Faýl 10 MB-dan uly bolmaly däl", "error");
      return;
    }
    try {
      const res = await uploadMutation.mutateAsync({
        orderId: selectedOrder.id,
        payload: {
          label: uploadLabel.trim() || selectedFile?.name || "Gurnalan mebel",
          kind: uploadKind,
          file: selectedFile,
        },
      });
      setUploadModalOpen(false);
      setUploadLabel("");
      setSelectedFile(null);
      showToast(res.message, "success");
    } catch (err: any) {
      const msg =
        err?.response?.data?.file?.[0] ||
        err?.response?.data?.detail ||
        "Foto subutnamany ýüklemekde näsazlyk ýüze çykdy";
      showToast(msg, "error");
    }
  };

  const handleSaveNote = () => {
    if (!noteText.trim()) {
      showToast("Sargyt barada belligi ýazyň", "error");
      return;
    }
    notConnected("Sargyt belligi");
  };

  if (!photosData && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !photosData || !kpi) {
    return (
      <View className="py-12">
        <LoadingState label="Foto subutnamalar ýüklenýär..." />
      </View>
    );
  }

  const tabs: { key: PhotoFilterTab; label: string; count: number }[] = [
    { key: "all", label: "Ähli sargytlar", count: orders.length },
    { key: "approved", label: "Tassyklanan", count: approvedCount },
    { key: "pending", label: "Garaşylýan", count: pendingCount },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-ink flex-1">
              Şu günki foto subutnamalar
            </Text>
            <Camera size={18} color="#475569" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.todayRatioLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.todaySub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-ink flex-1">
              Tassyklanan
            </Text>
            <CheckCircle2 size={18} color="#475569" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.approvedCountLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.approvedSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-ink flex-1">
              Garaşylýan foto
            </Text>
            <ImageIcon size={18} color="#475569" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.pendingCountLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.pendingSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[14px] font-medium text-slate-ink flex-1">
              Kabul ediş gollary
            </Text>
            <PenTool size={18} color="#475569" />
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.signaturesCountLabel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.signaturesSub}
          </Text>
        </Card>
      </View>

      <View
        className="crm-grid crm-half gap-3 lg:gap-4"
        style={{ flexDirection: isWide ? "row" : "column" }}
      >
        <Card
          className="rounded-[12px]"
          style={isWide ? { flex: 48 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink mb-3">
            Sargytlaryň foto ýagdaýy
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="border-b border-slate-border mb-3.5"
          >
            <View className="flex-row items-center gap-3 lg:gap-4">
              {tabs.map((tab) => {
                const isActive = tab.key === activeTab;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setActiveTab(tab.key)}
                    className={`pb-2.5 border-b-2 ${
                      isActive ? "border-brand" : "border-transparent"
                    }`}
                  >
                    <Text
                      className={`text-[14px] ${
                        isActive
                          ? "font-semibold text-brand"
                          : "font-medium text-slate-muted"
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>

          <View className="gap-3">
            {filteredOrders.length === 0 ? (
              <EmptyState title="Bu bölümde sargyt ýok" />
            ) : (
              filteredOrders.map((order) => {
                const isSelected = order.id === selectedOrder?.id;
                const isApproved = order.status === "approved";
                const isAwaiting = order.status === "awaiting_photo";

                return (
                  <Pressable
                    key={order.id}
                    onPress={() => setSelectedOrderId(order.id)}
                    className={`p-3.5 rounded-[12px] border flex-row items-start justify-between gap-3 ${
                      isSelected
                        ? "border-brand bg-[#FEF2F2]/75"
                        : "border-slate-border bg-white active:bg-slate-50"
                    }`}
                  >
                    <View className="flex-row items-start gap-2.5 flex-1">
                      <View
                        className={`w-4 h-4 rounded-full mt-1 items-center justify-center border ${
                          isSelected
                            ? "bg-brand border-brand"
                            : "bg-white border-slate-300"
                        }`}
                      >
                        {isSelected ? (
                          <View className="w-1.5 h-1.5 rounded-full bg-white" />
                        ) : null}
                      </View>

                      <View className="flex-1 gap-0.5">
                        <Text
                          className="text-[14px] font-bold text-slate-ink"
                          numberOfLines={1}
                        >
                          Sargyt {order.code} • {order.productName}
                        </Text>
                        <Text
                          className="text-[12.5px] text-slate-600"
                          numberOfLines={1}
                        >
                          Müşderi: {order.customerName} • {order.address}
                        </Text>
                        <Text className="text-[12px] text-slate-muted">
                          {order.metaSummary}
                        </Text>
                      </View>
                    </View>

                    <View className="items-end gap-2">
                      {isApproved ? (
                        <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
                          <Text className="text-[11.5px] font-semibold text-[#15803D]">
                            {order.statusBadge}
                          </Text>
                        </View>
                      ) : isAwaiting ? (
                        <>
                          <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7] flex-row items-center gap-1">
                            <AlertTriangle size={11} color="#B45309" />
                            <Text className="text-[11px] font-semibold text-[#B45309]">
                              Foto garaşylýar
                            </Text>
                          </View>
                          <ActionPressable requires="delivery.photos:edit"
                            onPress={() => {
                              setSelectedOrderId(order.id);
                              setUploadKind("photo");
                              setUploadModalOpen(true);
                            }}
                            className="px-3 py-1.5 rounded-[8px] border border-slate-border bg-white active:bg-slate-50"
                          >
                            <Text className="text-[12px] font-medium text-slate-ink">
                              Foto ýükle
                            </Text>
                          </ActionPressable>
                        </>
                      ) : (
                        <View className="px-2.5 py-1 rounded-[6px] bg-[#F1F5F9]">
                          <Text className="text-[11.5px] font-semibold text-slate-600">
                            Garaşylýar
                          </Text>
                        </View>
                      )}
                    </View>
                  </Pressable>
                );
              })
            )}
          </View>
        </Card>

        <Card
          className="rounded-[12px] justify-between"
          style={isWide ? { flex: 52 } : undefined}
        >
          {selectedOrder ? (
            <View className="gap-4 flex-1 justify-between">
              <View className="gap-4">
                <View className="gap-1">
                  <View className="flex-row items-center justify-between flex-wrap gap-2">
                    <Text className="text-[16px] font-bold text-slate-ink flex-1">
                      Sargyt {selectedOrder.code} — {selectedOrder.productName}
                    </Text>
                    {selectedOrder.status === "approved" ? (
                      <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
                        <Text className="text-[11.5px] font-semibold text-[#15803D]">
                          ✓ Tassyklanan
                          {selectedOrder.approvedAt
                            ? ` • ${selectedOrder.approvedAt}`
                            : ""}
                        </Text>
                      </View>
                    ) : (
                      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
                        <Text className="text-[11.5px] font-semibold text-[#B45309]">
                          {selectedOrder.statusBadge}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text className="text-[12.5px] text-slate-muted">
                    Müşderi: {selectedOrder.customerName} (
                    {selectedOrder.customerPhone}) • Salgy:{" "}
                    {selectedOrder.address}
                  </Text>
                </View>

                {selectedOrder.assets.length === 0 ? (
                  <View className="p-6 rounded-[12px] bg-[#F8FAFC] border border-slate-border items-center justify-center gap-2">
                    <Camera size={28} color="#94A3B8" />
                    <Text className="text-[14px] font-semibold text-slate-ink">
                      Bu sargyt üçin entek foto ýüklenmedik
                    </Text>
                    <Text className="text-[12.5px] text-slate-muted text-center">
                      Mebel gurnalansoň aşakdaky zolakdan suraty we müşderi
                      goluny ýükläň.
                    </Text>
                  </View>
                ) : (
                  <View className="flex-row flex-wrap gap-3">
                    {selectedOrder.assets.map((asset) => (
                      <View
                        key={asset.id}
                        className="flex-1 min-w-[165px] rounded-[12px] border border-slate-border bg-white overflow-hidden justify-between"
                      >
                        <View>
                          <PhotoAssetPreview asset={asset} />
                          <View className="p-2.5">
                            <Text
                              className="text-[12.5px] font-semibold text-slate-ink"
                              numberOfLines={2}
                            >
                              {asset.label}
                            </Text>
                            <Text className="text-[11px] text-slate-muted mt-0.5">
                              {asset.timestamp}
                            </Text>
                          </View>
                        </View>

                        <View className="px-2.5 pb-2.5 flex-row items-center gap-1.5">
                          {asset.kind === "signature" ? (
                            <Pressable
                              onPress={() => setPreviewAsset(asset)}
                              className="flex-1 flex-row items-center justify-center gap-1.5 py-1.5 px-2 rounded-[7px] border border-slate-border bg-white active:bg-slate-50"
                            >
                              <PenLine size={12} color="#475569" />
                              <Text className="text-[11.5px] font-medium text-slate-ink">
                                Gol görkez
                              </Text>
                            </Pressable>
                          ) : (
                            <>
                              <Pressable
                                onPress={() => setPreviewAsset(asset)}
                                className="flex-1 flex-row items-center justify-center gap-1 py-1.5 px-2 rounded-[7px] border border-slate-border bg-white active:bg-slate-50"
                              >
                                <Eye size={12} color="#475569" />
                                <Text className="text-[11.5px] font-medium text-slate-ink">
                                  Görkez
                                </Text>
                              </Pressable>
                              <ActionPressable requires="delivery.photos:edit"
                                onPress={() => {
                                  setUploadKind("photo");
                                  setUploadLabel(asset.label);
                                  setUploadModalOpen(true);
                                }}
                                className="flex-1 flex-row items-center justify-center gap-1 py-1.5 px-2 rounded-[7px] border border-slate-border bg-white active:bg-slate-50"
                              >
                                <RefreshCw size={12} color="#475569" />
                                <Text className="text-[11.5px] font-medium text-slate-ink">
                                  Täzele
                                </Text>
                              </ActionPressable>
                            </>
                          )}
                        </View>
                      </View>
                    ))}
                  </View>
                )}

                <ActionPressable requires="delivery.photos:edit"
                  onPress={() => {
                    setUploadKind("photo");
                    setUploadLabel("");
                    setUploadModalOpen(true);
                  }}
                  className="border border-dashed border-slate-300 bg-[#F8FAFC] rounded-[12px] py-6 px-4 items-center justify-center gap-1 active:bg-slate-100"
                >
                  <View className="flex-row items-center gap-1.5">
                    <Plus size={15} color="#1E293B" />
                    <Text className="text-[14px] font-semibold text-slate-ink">
                      Täze foto goş (Kamera ýa-da faýl)
                    </Text>
                  </View>
                  <Text className="text-[12px] text-slate-muted">
                    Maksimum 5 MB, JPEG / PNG
                  </Text>
                </ActionPressable>
              </View>

              <View className="flex-row flex-wrap gap-2.5 pt-2">
                <ActionPressable requires="delivery.photos:export"
                  onPress={() => printDocument(`Foto hasabat ${selectedOrder.code}`, [{ facts: [["Haryt", selectedOrder.productName], ["Müşderi", selectedOrder.customerName], ["Salgy", selectedOrder.address], ["Status", selectedOrder.statusBadge], ["Surat sany", selectedOrder.assets.length]] }])}
                  className="flex-1 min-w-[165px] min-h-[44px] lg:min-h-[36px] px-3 py-2 rounded-[9px] border border-slate-border bg-white flex-row items-center justify-center gap-1.5 active:bg-slate-50"
                >
                  <Download size={14} color="#475569" />
                  <Text
                    className="text-[12px] font-medium text-slate-ink"
                    numberOfLines={1}
                  >
                    Arhiwden hasabaty ýükle
                  </Text>
                </ActionPressable>

                <Pressable
                  onPress={() => openWhatsApp(`Sargyt ${selectedOrder.code}: ${selectedOrder.productName}, ${selectedOrder.address}. Surat sany: ${selectedOrder.assets.length}`)}
                  className="flex-1 min-w-[175px] min-h-[44px] lg:min-h-[36px] px-3 py-2 rounded-[9px] bg-[#10B981] flex-row items-center justify-center gap-1.5 active:opacity-90"
                >
                  <Check size={14} color="#FFFFFF" strokeWidth={2.5} />
                  <Text
                    className="text-[12px] font-semibold text-white"
                    numberOfLines={1}
                  >
                    Başlyga hasabat iberildi
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => setNoteModalOpen(true)}
                  className="flex-1 min-w-[155px] min-h-[44px] lg:min-h-[36px] px-3 py-2 rounded-[9px] border border-slate-border bg-white items-center justify-center active:bg-slate-50"
                >
                  <Text
                    className="text-[12px] font-medium text-slate-ink"
                    numberOfLines={1}
                  >
                    Sargyt barada bellik goş
                  </Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <EmptyState title="Sargyt saýlaň" />
          )}
        </Card>
      </View>

      <ModalSheet
        visible={Boolean(previewAsset)}
        title={previewAsset?.label || "Foto subutnama"}
        subtitle={
          selectedOrder
            ? `${selectedOrder.code} • ${selectedOrder.customerName} • ${
                previewAsset?.timestamp || ""
              }`
            : ""
        }
        onClose={() => setPreviewAsset(null)}
      >
        {previewAsset ? (
          <View className="gap-4 py-2">
            <View className="rounded-[12px] overflow-hidden border border-slate-border">
              <PhotoAssetPreview asset={previewAsset} />
            </View>
            <Button
              label="Ýap"
              variant="secondary"
              onPress={() => setPreviewAsset(null)}
              fullWidth
            />
          </View>
        ) : null}
      </ModalSheet>

      <ModalSheet
        visible={uploadModalOpen}
        title="Täze foto subutnama ýüklemek"
        subtitle={
          selectedOrder
            ? `${selectedOrder.code} • ${selectedOrder.productName}`
            : ""
        }
        onClose={() => setUploadModalOpen(false)}
      >
        <View className="gap-4 py-1">
          <View className="flex-row gap-2">
            {(
              [
                { key: "photo", label: "Mebel suraty" },
                { key: "signature", label: "Kabul ediş goly" },
              ] as const
            ).map((opt) => {
              const active = uploadKind === opt.key;
              return (
                <Pressable
                  key={opt.key}
                  onPress={() => setUploadKind(opt.key)}
                  className={`flex-1 py-1.5 min-h-[44px] lg:min-h-[36px] px-3 rounded-[10px] border items-center ${
                    active
                      ? "bg-[#FEF2F2] border-brand"
                      : "bg-white border-slate-border"
                  }`}
                >
                  <Text
                    className={`text-[14px] font-semibold ${
                      active ? "text-brand" : "text-slate-600"
                    }`}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="gap-1.5">
            <Text className="text-[12.5px] font-medium text-slate-ink">
              Suratyň ady / Düşündiriş
            </Text>
            <TextInput
              value={uploadLabel}
              onChangeText={setUploadLabel}
              placeholder="Mysal: Gurnalan mebel • Umumy görnüş"
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[10px] px-3 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          {Platform.OS === "web" && (
            <View className="gap-1.5">
              <Text className="text-[12.5px] font-medium text-slate-ink">
                Surat faýly (JPG, PNG, WEBP • iň köp 10 MB)
              </Text>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                style={{ display: "none" }}
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null;
                  setSelectedFile(f);
                  if (f && !uploadLabel.trim()) {
                    setUploadLabel(f.name.replace(/\.[^.]+$/, ""));
                  }
                }}
              />
              <Pressable
                onPress={() => fileInputRef.current?.click()}
                className="flex-row items-center justify-between border border-dashed border-slate-300 rounded-[10px] px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] bg-[#F8FAFC]"
              >
                <View className="flex-row items-center gap-2 flex-1">
                  <ImageIcon size={16} color="#475569" />
                  <Text
                    className="text-[14px] text-slate-700 flex-1"
                    numberOfLines={1}
                  >
                    {selectedFile
                      ? `${selectedFile.name} (${(
                          selectedFile.size /
                          (1024 * 1024)
                        ).toFixed(2)} MB)`
                      : "Surat faýlyny saýlamak üçin basyň"}
                  </Text>
                </View>
                <Text className="text-[12px] font-semibold text-brand">
                  Saýla
                </Text>
              </Pressable>
            </View>
          )}

          <Button requires="delivery.photos:edit"
            label="Suraty ýükle we tassykla"
            icon={<Camera size={16} color="#FFFFFF" />}
            loading={uploadMutation.isPending}
            onPress={handleUploadAsset}
            fullWidth
          />
        </View>
      </ModalSheet>

      <ModalSheet
        visible={noteModalOpen}
        title="Sargyt barada bellik goş"
        subtitle={
          selectedOrder
            ? `${selectedOrder.code} • ${selectedOrder.productName}`
            : ""
        }
        onClose={() => setNoteModalOpen(false)}
      >
        <View className="gap-4 py-1">
          <TextInput
            value={noteText}
            onChangeText={setNoteText}
            placeholder="Müşderiniň teswiri ýa-da gurnama barada bellik..."
            placeholderTextColor="#94A3B8"
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            className="border border-slate-border rounded-[10px] p-3 text-[14px] text-slate-ink bg-[#F8FAFC] min-h-[100px]"
          />
          <Button label="Belligi sakla" onPress={handleSaveNote} fullWidth />
        </View>
      </ModalSheet>
    </View>
  );
}
