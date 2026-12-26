import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  FileText,
  Plus,
  Search,
  TrendingUp,
  Users,
} from "lucide-react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useApproveCommercialRequestMutation,
  useCommercialDashboardQuery,
  useCreateCommercialDirectiveMutation,
  useRefreshLogoTigerPricesMutation,
  useRejectCommercialRequestMutation,
  useSendCommercialReportToBossMutation,
} from "@/hooks/useCommercialQueries";
import { useUiStore } from "@/store/uiStore";
import { apiErrorText, printDocument } from "@/lib/fileActions";
import {
  CommercialApprovalItem,
  CommercialStaffStatus,
} from "@/types/commercial";

type DashboardTabKey = "all" | "sellers" | "logo-tiger" | "orders";

function formatTmtSpaced(amount: number): string {
  return `${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} TMT`;
}

function renderStaffStatusBadge(status: CommercialStaffStatus) {
  if (status === "Pes KPI") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
        <Text className="text-[11.5px] font-semibold text-[#B45309]">
          Pes KPI
        </Text>
      </View>
    );
  }
  if (status === "ERP Aktiw") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
        <Text className="text-[11.5px] font-semibold text-[#15803D]">
          ERP Aktiw
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
      <Text className="text-[11.5px] font-semibold text-[#15803D]">Işde</Text>
    </View>
  );
}

export function CommercialDashboardView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useCommercialDashboardQuery();
  const approveMutation = useApproveCommercialRequestMutation();
  const rejectMutation = useRejectCommercialRequestMutation();
  const sendReportMutation = useSendCommercialReportToBossMutation();
  const directiveMutation = useCreateCommercialDirectiveMutation();
  const refreshPricesMutation = useRefreshLogoTigerPricesMutation();

  const [activeTab, setActiveTab] = useState<DashboardTabKey>("all");
  const [localSearch, setLocalSearch] = useState("");

  const [directiveModalOpen, setDirectiveModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [inspectApproval, setInspectApproval] =
    useState<CommercialApprovalItem | null>(null);

  const [selectedStaffId, setSelectedStaffId] = useState("comm-staff-1");
  const [directiveTitle, setDirectiveTitle] = useState("");
  const [directiveTarget, setDirectiveTarget] = useState("125000");
  const [directiveNote, setDirectiveNote] = useState("");

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredStaff = useMemo(() => {
    const staff = data?.staff ?? [];
    const byTab =
      activeTab === "sellers"
        ? staff.filter((s) => s.category === "seller")
        : activeTab === "logo-tiger"
        ? staff.filter((s) => s.category === "logo-tiger")
        : staff;

    if (!effectiveSearch) return byTab;
    return byTab.filter(
      (item) =>
        item.name.toLowerCase().includes(effectiveSearch) ||
        item.code.toLowerCase().includes(effectiveSearch) ||
        item.roleTitle.toLowerCase().includes(effectiveSearch) ||
        item.todayWorkText.toLowerCase().includes(effectiveSearch) ||
        item.monthlyProgressText.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.staff, activeTab, effectiveSearch]);

  const filteredOrders = useMemo(() => {
    const orders = data?.orders ?? [];
    if (!effectiveSearch) return orders;
    return orders.filter(
      (item) =>
        item.orderCode.toLowerCase().includes(effectiveSearch) ||
        item.customerName.toLowerCase().includes(effectiveSearch) ||
        item.sellerName.toLowerCase().includes(effectiveSearch)
    );
  }, [data?.orders, effectiveSearch]);

  const handleApprove = async (item: CommercialApprovalItem) => {
    try {
      const res = await approveMutation.mutateAsync({ id: item.id });
      if (inspectApproval?.id === item.id) setInspectApproval(null);
      showToast(res.message, "success");
    } catch {
      showToast("Soragy tassyklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleReject = async (item: CommercialApprovalItem) => {
    try {
      const res = await rejectMutation.mutateAsync({ id: item.id });
      if (inspectApproval?.id === item.id) setInspectApproval(null);
      showToast(res.message, "info");
    } catch {
      showToast("Soragy ret etmekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSubmitDirective = async () => {
    if (!directiveTitle.trim()) {
      showToast("Görkezme ýa-da meýilnama adyny giriziň", "error");
      return;
    }
    const targetStaff = data?.staff.find((s) => s.id === selectedStaffId);
    try {
      const res = await directiveMutation.mutateAsync({
        recipientId: selectedStaffId,
        recipientName: targetStaff?.name ?? "Satyjy",
        title: directiveTitle.trim(),
        planTargetTmt: Number(directiveTarget) || undefined,
        note: directiveNote.trim() || undefined,
      });
      setDirectiveModalOpen(false);
      setDirectiveTitle("");
      setDirectiveNote("");
      showToast(res.message, "success");
    } catch {
      showToast("Görkezme ibermekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleRefreshLogoTigerPrices = async () => {
    try {
      const res = await refreshPricesMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Logo Tiger bahalaryny täzelemekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Kommersiýa dolandyryş paneli ýüklenýär..." />
      </View>
    );
  }

  const { kpi, approvals, logoTigerSyncBanner } = data;
  const sellersCount = data.staff.filter((s) => s.category === "seller").length;
  const operatorsCount = data.staff.filter(
    (s) => s.category === "logo-tiger"
  ).length;

  const tabs: { key: DashboardTabKey; label: string; count: number }[] = [
    { key: "all", label: "Ähli tabynlyk", count: data.staff.length },
    { key: "sellers", label: "Satyjylar", count: sellersCount },
    {
      key: "logo-tiger",
      label: "Logo Tiger Operatory",
      count: operatorsCount,
    },
    { key: "orders", label: "Sargytlar", count: kpi.todayOrdersCount },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Kommersiýa Direktory
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Kommersiýa Direktory — Esasy Panel
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Satyjylaryň dolandyryşy, Logo Tiger operatorynyň gözegçiligi, satuw
            meýilnamasy we bahalar syýasaty.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button requires="commercial.reports:view"
            label="Başlyga hasabat (PDF)"
            variant="secondary"
            icon={<FileText size={15} color="#1E293B" />}
            onPress={() => setReportModalOpen(true)}
          />
          <Button requires="commercial.sellers:edit"
            label="Görkezme / Meýilnama ber"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setDirectiveModalOpen(true)}
          />
        </View>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <TrendingUp size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Aýlyk satuw (Dekabr)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmtSpaced(kpi.monthlySalesTmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Meýilnama: {formatTmtSpaced(kpi.monthlyPlanTmt)} •{" "}
            {kpi.planCompletionPercent}%
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Users size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Satyjylar topary
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.activeSellersCount} / {kpi.totalSellersCount} işde
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Ortaça KPI: {kpi.averageKpiPercent}% • {kpi.todayOrdersCount} sargyt
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Database size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Logo Tiger Operatory
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            Aktiw • {kpi.logoTigerActivePercent}%
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.logoTigerInvoicesCount} faktura geçirildi •{" "}
            {kpi.logoTigerErrorsCount} säwlik
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <AlertTriangle size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Tassyklama soraglary
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.pendingApprovalsCount} sorag
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Arzanladyş we baha rugsady
          </Text>
        </Card>
      </View>

      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        <Card className={isWide ? "flex-[65] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Satyjylar we Logo Tiger Operatorynyň Gözegçiligi
          </Text>

          <View className="flex-row flex-wrap gap-5 border-b border-[#E2E8F0] mt-3">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  accessibilityRole="tab"
                  className={`pb-2.5 border-b-2 ${
                    isActive ? "border-[#991B1B]" : "border-transparent"
                  }`}
                >
                  <Text
                    className={`text-[14px] ${
                      isActive
                        ? "font-semibold text-[#991B1B]"
                        : "font-medium text-slate-muted"
                    }`}
                  >
                    {tab.label} ({tab.count})
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View className="flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-11 lg:h-9 mt-4">
            <Search size={15} color="#94A3B8" />
            <TextInput
              value={localSearch}
              onChangeText={setLocalSearch}
              placeholder="Işgär, sargyt #, faktura ýa-da müşderi boýunça gözleg..."
              placeholderTextColor="#94A3B8"
              className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink"
            />
          </View>

          {activeTab !== "orders" ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-4"
            >
              <View className="min-w-[680px] flex-1">
                <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                  <Text className="flex-1 min-w-[175px] text-[12px] font-semibold text-slate-600">
                    Jogapkär işgär
                  </Text>
                  <Text className="w-[130px] text-[12px] font-semibold text-slate-600">
                    Wezipe
                  </Text>
                  <Text className="w-[155px] text-[12px] font-semibold text-slate-600">
                    Şu günki iş / Faktura
                  </Text>
                  <Text className="w-[150px] text-[12px] font-semibold text-slate-600">
                    Aýlyk görkeziji
                  </Text>
                  <Text className="w-[56px] text-[12px] font-semibold text-slate-600">
                    KPI
                  </Text>
                  <Text className="w-[84px] text-[12px] font-semibold text-slate-600">
                    Status
                  </Text>
                </View>

                {filteredStaff.length === 0 ? (
                  <View className="py-8">
                    <EmptyState
                      title="Işgär tapylmady"
                      description="Gözleg şertine laýyk gelýän işgär ýok."
                    />
                  </View>
                ) : (
                  filteredStaff.map((member) => (
                    <View
                      key={member.id}
                      className="crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5"
                    >
                      <View className="flex-1 min-w-[175px] flex-row items-center gap-2.5 pr-2">
                        <Avatar name={member.name} size="md" />
                        <View className="flex-1">
                          <Text
                            className="text-[14px] font-semibold text-slate-ink"
                            numberOfLines={1}
                          >
                            {member.name}
                          </Text>
                          <Text className="text-[11.5px] text-slate-muted mt-0.5">
                            {member.code}
                          </Text>
                        </View>
                      </View>

                      <Text
                        className="w-[130px] text-[12.5px] text-slate-700 pr-2"
                        numberOfLines={1}
                      >
                        {member.roleTitle}
                      </Text>

                      <Text
                        className="w-[155px] text-[12.5px] font-medium text-slate-ink pr-2"
                        numberOfLines={1}
                      >
                        {member.todayWorkText}
                      </Text>

                      <Text
                        className="w-[150px] text-[12.5px] text-slate-700 pr-2"
                        numberOfLines={1}
                      >
                        {member.monthlyProgressText}
                      </Text>

                      <Text className="w-[56px] text-[12.5px] font-semibold text-slate-ink">
                        {member.kpiPercent}%
                      </Text>

                      <View className="w-[84px] items-start">
                        {renderStaffStatusBadge(member.status)}
                      </View>
                    </View>
                  ))
                )}
              </View>
            </ScrollView>
          ) : (
            /* Orders Tab Table */
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-4"
            >
              <View className="min-w-[660px] flex-1">
                <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                  <Text className="w-[88px] text-[12px] font-semibold text-slate-600">
                    Sargyt #
                  </Text>
                  <Text className="flex-1 min-w-[160px] text-[12px] font-semibold text-slate-600">
                    Müşderi
                  </Text>
                  <Text className="w-[135px] text-[12px] font-semibold text-slate-600">
                    Satyjy
                  </Text>
                  <Text className="w-[110px] text-[12px] font-semibold text-slate-600">
                    Jemi baha
                  </Text>
                  <Text className="w-[95px] text-[12px] font-semibold text-slate-600">
                    Logo Tiger
                  </Text>
                  <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                    Status
                  </Text>
                </View>

                {filteredOrders.length === 0 ? (
                  <View className="py-8">
                    <EmptyState
                      title="Sargyt tapylmady"
                      description="Gözleg şertine laýyk gelýän sargyt ýok."
                    />
                  </View>
                ) : (
                  filteredOrders.map((order) => (
                    <View
                      key={order.id}
                      className="crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5"
                    >
                      <View className="w-[88px]">
                        <Text className="text-[14px] font-bold text-slate-ink">
                          {order.orderCode}
                        </Text>
                        <Text className="text-[11px] text-slate-muted">
                          {order.time}
                        </Text>
                      </View>
                      <Text
                        className="flex-1 min-w-[160px] text-[14px] font-semibold text-slate-ink pr-2"
                        numberOfLines={1}
                      >
                        {order.customerName}
                      </Text>
                      <Text
                        className="w-[135px] text-[12.5px] text-slate-700 pr-2"
                        numberOfLines={1}
                      >
                        {order.sellerName}
                      </Text>
                      <Text className="w-[110px] text-[12.5px] font-semibold text-slate-ink">
                        {order.amountText}
                      </Text>
                      <View className="w-[95px] items-start">
                        <View
                          className={`px-2 py-0.5 rounded-[6px] ${
                            order.logoTigerStatus === "Geçirildi"
                              ? "bg-[#DCFCE7]"
                              : "bg-[#FEF3C7]"
                          }`}
                        >
                          <Text
                            className={`text-[11px] font-semibold ${
                              order.logoTigerStatus === "Geçirildi"
                                ? "text-[#15803D]"
                                : "text-[#B45309]"
                            }`}
                          >
                            {order.logoTigerStatus}
                          </Text>
                        </View>
                      </View>
                      <View className="w-[100px] items-start">
                        <View className="px-2 py-0.5 rounded-[6px] bg-[#F1F5F9]">
                          <Text className="text-[11px] font-semibold text-slate-700">
                            {order.status}
                          </Text>
                        </View>
                      </View>
                    </View>
                  ))
                )}
              </View>
            </ScrollView>
          )}
        </Card>

        <View className={`crm-stack ${isWide ? "flex-[35] gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Tassyklama Garaşýan Soraglar ({approvals.length})
            </Text>

            {approvals.length === 0 ? (
              <View className="mt-4 py-4 px-3 rounded-[10px] bg-[#ECFDF5] border border-[#A7F3D0] flex-row items-center gap-2">
                <CheckCircle2 size={16} color="#15803D" />
                <Text className="text-[12.5px] font-medium text-[#15803D] flex-1">
                  Ähli tassyklama soraglary çözüldi.
                </Text>
              </View>
            ) : (
              <View className="mt-3.5 gap-4">
                {approvals.map((item, idx) => (
                  <View
                    key={item.id}
                    className={
                      idx < approvals.length - 1
                        ? "pb-3.5 border-b border-[#E2E8F0]"
                        : ""
                    }
                  >
                    <Text className="text-[14px] font-medium text-slate-ink leading-[18px]">
                      {item.title}
                    </Text>

                    <View className="flex-row items-center gap-2 mt-2.5">
                      <ActionPressable requires="commercial.dashboard:approve"
                        onPress={() => handleApprove(item)}
                        disabled={
                          approveMutation.isPending || rejectMutation.isPending
                        }
                        accessibilityRole="button"
                        className="px-3.5 py-1.5 rounded-[7px] bg-[#16A34A]"
                      >
                        <Text className="text-[12px] font-semibold text-white">
                          Tassykla
                        </Text>
                      </ActionPressable>

                      {item.secondaryAction === "view" ? (
                        <ActionPressable requires="commercial.dashboard:approve"
                          onPress={() => setInspectApproval(item)}
                          accessibilityRole="button"
                          className="px-3.5 py-1.5 rounded-[7px] border border-[#E2E8F0] bg-white"
                        >
                          <Text className="text-[12px] font-semibold text-slate-ink">
                            Gör
                          </Text>
                        </ActionPressable>
                      ) : (
                        <ActionPressable requires="commercial.dashboard:approve"
                          onPress={() => handleReject(item)}
                          disabled={
                            approveMutation.isPending ||
                            rejectMutation.isPending
                          }
                          accessibilityRole="button"
                          className="px-3.5 py-1.5 rounded-[7px] border border-[#E2E8F0] bg-white"
                        >
                          <Text className="text-[12px] font-semibold text-slate-ink">
                            Ret et
                          </Text>
                        </ActionPressable>
                      )}
                    </View>
                  </View>
                ))}
              </View>
            )}
          </Card>

          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Logo Tiger & Kommersiýa Amallary
            </Text>

            <View className="mt-3.5 px-3 py-2.5 rounded-[8px] bg-[#ECFDF5] border border-[#D1FAE5] flex-row items-center gap-2">
              <CheckCircle2 size={15} color="#15803D" />
              <Text className="text-[12.5px] font-semibold text-[#15803D] flex-1">
                {logoTigerSyncBanner.text}
              </Text>
            </View>

            <View className="mt-3.5 gap-2.5">
              <Button requires="commercial.sellers:edit"
                label="Satyja görkezme / Meýilnama ber"
                icon={<Plus size={15} color="#FFFFFF" />}
                onPress={() => setDirectiveModalOpen(true)}
                fullWidth
              />
              <Button requires="commercial.logo-tiger-operator:edit"
                label="Logo Tiger bahalaryny täzele"
                variant="secondary"
                loading={refreshPricesMutation.isPending}
                onPress={handleRefreshLogoTigerPrices}
                fullWidth
              />
              <Button
                label="Başlyk üçin gündelik hasabat"
                variant="secondary"
                onPress={() => setReportModalOpen(true)}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>

      <ModalSheet
        visible={directiveModalOpen}
        title="Görkezme / Meýilnama ber"
        subtitle="Satyjylara ýa-da Logo Tiger operatoryna täze tabşyryk we meýilnama ibermek"
        onClose={() => setDirectiveModalOpen(false)}
      >
        <View className="gap-4">
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1.5">
              Jogapkär işgäri saýlaň
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {data.staff.map((member) => {
                const selected = selectedStaffId === member.id;
                return (
                  <Pressable
                    key={member.id}
                    onPress={() => setSelectedStaffId(member.id)}
                    className={`px-3 py-1.5 rounded-[8px] border ${
                      selected
                        ? "bg-[#FEF2F2] border-[#991B1B]"
                        : "bg-white border-[#E2E8F0]"
                    }`}
                  >
                    <Text
                      className={`text-[12px] font-semibold ${
                        selected ? "text-[#991B1B]" : "text-slate-700"
                      }`}
                    >
                      {member.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1.5">
              Görkezme / Meýilnama ady
            </Text>
            <TextInput
              value={directiveTitle}
              onChangeText={setDirectiveTitle}
              placeholder="Mysal: şu aý üçin VIP müşderi meýilnamasy"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
            />
          </View>

          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1.5">
              Aýlyk satuw meýilnamasy (TMT)
            </Text>
            <TextInput
              value={directiveTarget}
              onChangeText={setDirectiveTarget}
              keyboardType="numeric"
              placeholder="125000"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
            />
          </View>

          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1.5">
              Goşmaça bellik
            </Text>
            <TextInput
              value={directiveNote}
              onChangeText={setDirectiveNote}
              multiline
              numberOfLines={3}
              placeholder="Tabşyryk boýunça jikme-jik düşündiriş..."
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[8px] px-3 py-2.5 text-[14px] text-slate-ink bg-white min-h-[76px]"
            />
          </View>

          <View className="flex-row flex-wrap justify-end gap-2 pt-1">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setDirectiveModalOpen(false)}
            />
            <Button requires="commercial.sellers:edit"
              label="Görkezme iber"
              loading={directiveMutation.isPending}
              onPress={handleSubmitDirective}
            />
          </View>
        </View>
      </ModalSheet>

      <ModalSheet
        visible={Boolean(inspectApproval)}
        title="Tassyklama soragynyň jikme-jigi"
        subtitle={
          inspectApproval
            ? `${inspectApproval.requesterName} (${inspectApproval.requesterRole}) • ${inspectApproval.createdAt}`
            : undefined
        }
        onClose={() => setInspectApproval(null)}
      >
        {inspectApproval ? (
          <View className="gap-4">
            <View className="p-3.5 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] gap-1.5">
              <Text className="text-[14px] font-bold text-slate-ink">
                {inspectApproval.title}
              </Text>
              <Text className="text-[12.5px] text-slate-600 leading-[18px]">
                {inspectApproval.summary}
              </Text>
              <Text className="text-[12.5px] text-slate-700 leading-[19px] mt-1">
                {inspectApproval.detailNote}
              </Text>
            </View>

            <View className="flex-row justify-end gap-2">
              <Button requires="commercial.dashboard:approve"
                label="Ret et"
                variant="secondary"
                loading={rejectMutation.isPending}
                onPress={() => handleReject(inspectApproval)}
              />
              <ActionPressable requires="commercial.dashboard:approve"
                onPress={() => handleApprove(inspectApproval)}
                disabled={approveMutation.isPending}
                className="px-4 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[8px] bg-[#16A34A] justify-center"
              >
                <Text className="text-[14px] font-semibold text-white">
                  Tassykla
                </Text>
              </ActionPressable>
            </View>
          </View>
        ) : null}
      </ModalSheet>

      <ModalSheet
        visible={reportModalOpen}
        title="Başlyk üçin Kommersiýa Hasabaty (PDF)"
        subtitle="Aman Geldiýew (#KD-002) → Döwran S. (Başlyk)"
        onClose={() => setReportModalOpen(false)}
      >
        <View className="gap-4">
          <View className="p-4 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] gap-2">
            <View className="flex-row justify-between">
              <Text className="text-[12.5px] text-slate-600">
                Aýlyk satuw (Dekabr):
              </Text>
              <Text className="text-[12.5px] font-bold text-slate-ink">
                {formatTmtSpaced(kpi.monthlySalesTmt)} ({kpi.planCompletionPercent}
                %)
              </Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-[12.5px] text-slate-600">
                Satyjylar topary:
              </Text>
              <Text className="text-[12.5px] font-bold text-slate-ink">
                {kpi.activeSellersCount}/{kpi.totalSellersCount} işde • Ortaça KPI{" "}
                {kpi.averageKpiPercent}%
              </Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-[12.5px] text-slate-600">
                Logo Tiger ERP:
              </Text>
              <Text className="text-[12.5px] font-bold text-[#15803D]">
                {kpi.logoTigerInvoicesCount} faktura • {kpi.logoTigerErrorsCount}{" "}
                säwlik (100%)
              </Text>
            </View>
            <View className="flex-row justify-between">
              <Text className="text-[12.5px] text-slate-600">
                Garaşýan tassyklamalar:
              </Text>
              <Text className="text-[12.5px] font-bold text-slate-ink">
                {kpi.pendingApprovalsCount} sorag
              </Text>
            </View>
          </View>

          <View className="flex-row flex-wrap justify-end gap-2">
            <Button
              label="Ýap"
              variant="secondary"
              onPress={() => setReportModalOpen(false)}
            />
            <Button
              requires="commercial.reports:export"
              label="PDF çap et"
              variant="secondary"
              icon={<FileText size={15} color="#1E293B" />}
              onPress={() =>
                printDocument("Kommersiýa hasabaty", [{ facts: [
                  ["Aýlyk satuw", `${formatTmtSpaced(kpi.monthlySalesTmt)} (${kpi.planCompletionPercent}%)`],
                  ["Işdäki satyjylar", `${kpi.activeSellersCount} / ${kpi.totalSellersCount}`],
                  ["Ortaça KPI", `${kpi.averageKpiPercent}%`],
                  ["Logo Tiger fakturalary", kpi.logoTigerInvoicesCount],
                  ["Logo Tiger säwlikleri", kpi.logoTigerErrorsCount],
                  ["Garaşýan tassyklamalar", kpi.pendingApprovalsCount],
                ] }])
              }
            />
            <Button
              requires="commercial.reports:edit"
              label="Başlyga iber"
              loading={sendReportMutation.isPending}
              onPress={async () => {
                try {
                  const res = await sendReportMutation.mutateAsync(
                    new Date().toISOString().slice(0, 7)
                  );
                  setReportModalOpen(false);
                  showToast(res.message, "success");
                } catch (err) {
                  showToast(apiErrorText(err, "Hasabaty ugradyp bolmady"), "error");
                }
              }}
            />
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
