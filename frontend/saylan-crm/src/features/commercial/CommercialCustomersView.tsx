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
  Building2,
  Check,
  ChevronDown,
  Crown,
  Download,
  FileText,
  Plus,
  Search,
  ShoppingCart,
  Users,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCommercialCustomersQuery,
  useCreateCommercialContractMutation,
  useCreateCommercialCustomerMutation,
} from "@/hooks/useCommercialQueries";
import { exportCsv, notConnected, printDocument } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import {
  CommercialCustomerStatus,
  CommercialCustomerType,
} from "@/types/commercial";

type CustomerTabKey = "all" | "vip" | "new" | "logs";

function formatNumberSpaced(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function formatTmt(n: number): string {
  return `${formatNumberSpaced(n)} TMT`;
}

function parseDigits(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

function renderCustomerStatusBadge(status: CommercialCustomerStatus) {
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
      <Text className="text-[11.5px] font-semibold text-[#15803D]">
        {status}
      </Text>
    </View>
  );
}

const CONTRACT_COMPANIES = [
  "Mekan we Doganlar HJ",
  "Aşgabat Gurluşyk HJ",
  "Gurluşyk Önümleri HJ",
  "Altyn Şöhle HK",
];

const CONTRACT_TYPES = [
  "Korporatiw (Mebel üpjünçiligi)",
  "VIP Şahsy (Ýyllyk şertnama)",
  "Ofis toplumy (B2B)",
];

export function CommercialCustomersView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const [activeTab, setActiveTab] = useState<CustomerTabKey>("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState("cust-4021");

  const segmentParam =
    activeTab === "vip" ? "vip" : activeTab === "new" ? "new" : undefined;

  const { data, isLoading, refetch } = useCommercialCustomersQuery({
    segment: segmentParam,
    status: statusFilter,
  });
  const createCustomerMutation = useCreateCommercialCustomerMutation();
  const createContractMutation = useCreateCommercialContractMutation();

  // Right bottom contract form
  const [contractCompany, setContractCompany] = useState(CONTRACT_COMPANIES[0]);
  const [companyPickerOpen, setCompanyPickerOpen] = useState(false);
  const [contractType, setContractType] = useState(CONTRACT_TYPES[0]);
  const [contractTypePickerOpen, setContractTypePickerOpen] = useState(false);
  const [plannedPriceInput, setPlannedPriceInput] = useState("150 000 TMT");
  const [contractDiscountInput, setContractDiscountInput] = useState("5%");

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("+993 65 ");
  const [newCompany, setNewCompany] = useState("");
  const [newType, setNewType] = useState<CommercialCustomerType>("VIP Müşderi");

  const [contractModalOpen, setContractModalOpen] = useState(false);
  const [noteModalOpen, setNoteModalOpen] = useState(false);
  const [crmNoteText, setCrmNoteText] = useState("");

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const customers = data?.customers ?? [];
  const crmLogs = data?.crmLogs ?? [];

  const selectedCustomer = useMemo(() => {
    return (
      customers.find((c) => c.id === selectedCustomerId) ?? customers[0] ?? null
    );
  }, [customers, selectedCustomerId]);

  const filteredCustomers = useMemo(() => {
    if (!effectiveSearch) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(effectiveSearch) ||
        c.code.toLowerCase().includes(effectiveSearch) ||
        c.phone.toLowerCase().includes(effectiveSearch) ||
        c.companyName.toLowerCase().includes(effectiveSearch) ||
        c.type.toLowerCase().includes(effectiveSearch)
    );
  }, [customers, effectiveSearch]);

  const filteredLogs = useMemo(() => {
    if (!effectiveSearch) return crmLogs;
    return crmLogs.filter(
      (l) =>
        l.customerName.toLowerCase().includes(effectiveSearch) ||
        l.note.toLowerCase().includes(effectiveSearch) ||
        l.author.toLowerCase().includes(effectiveSearch)
    );
  }, [crmLogs, effectiveSearch]);

  const handleAddCustomer = async () => {
    if (!newName.trim()) {
      showToast("Müşderiniň adyny giriziň", "error");
      return;
    }
    try {
      const res = await createCustomerMutation.mutateAsync({
        name: newName.trim(),
        phone: newPhone.trim(),
        type: newType,
        companyName: newCompany.trim() || undefined,
      });
      setAddModalOpen(false);
      setNewName("");
      setNewPhone("+993 65 ");
      setNewCompany("");
      showToast(res.message, "success");
    } catch {
      showToast("Müşderi goşmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleCreateContract = async () => {
    const amount = parseDigits(plannedPriceInput);
    const discount = parseDigits(contractDiscountInput);
    if (!amount || amount < 1000) {
      showToast("Meýilleşdirilen baha möçberini giriziň (TMT)", "error");
      return;
    }
    try {
      const res = await createContractMutation.mutateAsync({
        customerName: contractCompany,
        contractType,
        plannedAmountTmt: amount,
        discountPercent: discount,
      });
      showToast(res.message, "success");
    } catch {
      showToast("Şertnama döretmekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Müşderiler we CRM bazasy ýüklenýär..." />
      </View>
    );
  }

  const { kpi, counts } = data;

  const tabs: { key: CustomerTabKey; label: string; countText: string }[] = [
    {
      key: "all",
      label: "Ähli müşderiler",
      countText: formatNumberSpaced(counts.all),
    },
    {
      key: "vip",
      label: "VIP & Korporatiw",
      countText: String(counts.vipCorporate),
    },
    {
      key: "new",
      label: "Täze müşderiler",
      countText: String(counts.newCustomers),
    },
    {
      key: "logs",
      label: "Aragatnaşyk taryhy",
      countText: String(counts.crmLogs),
    },
  ];

  const statusOptions = [
    { value: "all", label: "Ähli statuslar" },
    { value: "Aktiw", label: "Aktiw" },
    { value: "Şertnamaly", label: "Şertnamaly" },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header Row */}
      <View className="flex-row flex-wrap items-start justify-between gap-4">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Müşderiler & CRM
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Müşderiler we CRM Dolandyryşy
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Müşderi bazasy, VIP satyn alyjylar, korporatiw şertnamalar, sargyt
            taryhy we CRM aragatnaşyk gözegçiligi.
          </Text>
        </View>

        <View className="flex-row flex-wrap items-center gap-2.5 pt-1">
          <Button requires="commercial.customers:export"
            label="Müşderileri ýükle (Excel)"
            variant="secondary"
            icon={<Download size={15} color="#1E293B" />}
            onPress={() => exportCsv("musderiler", ["Kod","Müşderi","Kompaniýa","Telefon","Şäher","Satuw (TMT)","Sargyt","Satyjy","Status"], filteredCustomers.map((r) => [r.code, r.name, r.companyName, r.phone, r.city, r.totalSalesTmt, r.ordersCount, r.assignedSeller, r.status]))}
          />
          <Button requires="commercial.customers:edit"
            label="Täze müşderi goş"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setAddModalOpen(true)}
          />
        </View>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Users size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Jemi müşderiler
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatNumberSpaced(kpi.totalCustomersCount)} müşderi
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            +{kpi.newThisMonthCount} täze • şu aý
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Crown size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              VIP / Korporatiw
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.vipCorporateCount} müşderi
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Satuwyň {kpi.vipSalesSharePercent}%-i • Aýratyn şertler
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <ShoppingCart size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Aktiw satyn alyjylar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.activeBuyersCount} müşderi
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Soňky 30 günde satyn alan
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <FileText size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Garaşylýan soraglar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2 tracking-tight">
            {kpi.pendingContractRequestsCount} arza
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Täze korporatiw şertnama
          </Text>
        </Card>
      </View>

      {/* Main Content: 2 Columns (65% Left / 35% Right) */}
      <View className={`crm-grid crm-split ${isWide ? "flex-row items-start gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
        {/* Left Card (65%) */}
        <Card className={isWide ? "flex-[65] rounded-[12px]" : "rounded-[12px]"}>
          <Text className="text-[16px] font-bold text-slate-ink">
            Müşderi Bazasy we CRM Gözegçiligi
          </Text>

          {/* Underline Tabs */}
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
                    {tab.label} ({tab.countText})
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Search Bar + Status Filter */}
          <View className="flex-row flex-wrap items-center gap-2.5 mt-4 relative z-20">
            <View className="flex-1 min-w-[220px] flex-row items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-[10px] px-3 h-11 lg:h-9">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Müşderi ady, telefon, kompaniýa ýa-da ID boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink"
              />
            </View>

            <View className="relative">
              <Pressable
                onPress={() => setStatusMenuOpen((p) => !p)}
                accessibilityRole="button"
                className="flex-row items-center gap-2 px-3.5 h-11 lg:h-9 rounded-[10px] border border-[#E2E8F0] bg-white"
              >
                <Text className="text-[14px] font-medium text-slate-ink">
                  {statusOptions.find((o) => o.value === statusFilter)?.label ??
                    "Ähli statuslar"}
                </Text>
                <ChevronDown size={15} color="#64748B" />
              </Pressable>

              {statusMenuOpen && (
                <View className="absolute right-0 top-[44px] w-[160px] bg-white border border-[#E2E8F0] rounded-[10px] py-1 shadow-sm z-30">
                  {statusOptions.map((opt) => (
                    <Pressable
                      key={opt.value}
                      onPress={() => {
                        setStatusFilter(opt.value);
                        setStatusMenuOpen(false);
                      }}
                      className={`px-3 py-2 flex-row items-center justify-between ${
                        statusFilter === opt.value ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12.5px] ${
                          statusFilter === opt.value
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {opt.label}
                      </Text>
                      {statusFilter === opt.value && (
                        <Check size={13} color="#991B1B" />
                      )}
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </View>

          {/* Table or CRM Logs */}
          {activeTab !== "logs" ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-4"
            >
              <View className="min-w-[700px] flex-1">
                <View className="flex-row items-center bg-[#F8FAFC] border-y border-[#E2E8F0] px-3 py-2.5">
                  <Text className="flex-1 min-w-[185px] text-[12px] font-semibold text-slate-600">
                    Müşderi / ID
                  </Text>
                  <Text className="w-[98px] text-[12px] font-semibold text-slate-600">
                    Görnüşi
                  </Text>
                  <Text className="w-[132px] text-[12px] font-semibold text-slate-600">
                    Telefon
                  </Text>
                  <Text className="w-[105px] text-[12px] font-semibold text-slate-600">
                    Jemi söwda
                  </Text>
                  <Text className="w-[110px] text-[12px] font-semibold text-slate-600">
                    Soňky sargyt
                  </Text>
                  <Text className="w-[94px] text-[12px] font-semibold text-slate-600">
                    Status
                  </Text>
                </View>

                {filteredCustomers.length === 0 ? (
                  <View className="py-8">
                    <EmptyState
                      title="Müşderi tapylmady"
                      description="Gözleg ýa-da süzgüç şertine laýyk gelýän müşderi ýok."
                    />
                  </View>
                ) : (
                  filteredCustomers.map((customer) => {
                    const isSelected = selectedCustomer?.id === customer.id;
                    return (
                      <Pressable
                        key={customer.id}
                        onPress={() => setSelectedCustomerId(customer.id)}
                        className={`crm-row flex-row items-center border-b border-[#E2E8F0] px-3 py-3.5 ${
                          isSelected
                            ? "bg-[#FEF2F2]/80 border-l-[3px] border-l-[#991B1B]"
                            : "bg-white"
                        }`}
                      >
                        <View className="flex-1 min-w-[185px] flex-row items-center gap-2.5 pr-2">
                          {customer.isCompany ? (
                            <View className="w-9 h-9 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] items-center justify-center">
                              <Building2 size={16} color="#475569" />
                            </View>
                          ) : (
                            <Avatar name={customer.name} size="md" />
                          )}
                          <View className="flex-1">
                            <Text
                              className="text-[14px] font-semibold text-slate-ink"
                              numberOfLines={1}
                            >
                              {customer.name}
                            </Text>
                            <Text className="text-[11.5px] text-slate-muted mt-0.5">
                              {customer.code}
                            </Text>
                          </View>
                        </View>

                        <Text className="w-[98px] text-[12.5px] text-slate-700">
                          {customer.type}
                        </Text>

                        <Text className="w-[132px] text-[12.5px] text-slate-700">
                          {customer.phone}
                        </Text>

                        <Text className="w-[105px] text-[12.5px] font-semibold text-slate-ink">
                          {formatTmt(customer.totalSalesTmt)}
                        </Text>

                        <Text className="w-[110px] text-[12px] text-slate-600">
                          {customer.lastOrderDate}
                        </Text>

                        <View className="w-[94px] items-start">
                          {renderCustomerStatusBadge(customer.status)}
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </View>
            </ScrollView>
          ) : (
            /* CRM History Tab */
            <View className="mt-4 gap-2.5">
              {filteredLogs.map((log) => (
                <View
                  key={log.id}
                  className="p-3.5 rounded-[10px] border border-[#E2E8F0] bg-[#F8FAFC] gap-1"
                >
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="text-[14px] font-bold text-slate-ink">
                      {log.customerName} •{" "}
                      <Text className="font-medium text-slate-600">
                        {log.channel}
                      </Text>
                    </Text>
                    <Text className="text-[11.5px] text-slate-muted">
                      {log.time}
                    </Text>
                  </View>
                  <Text className="text-[12.5px] text-slate-700">
                    {log.note}
                  </Text>
                  <Text className="text-[11px] text-slate-muted">
                    Jogapkär: {log.author}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </Card>

        {/* Right Column (35% — 2 Stacked Cards) */}
        <View className={`crm-stack ${isWide ? "flex-[35] gap-3 lg:gap-4" : "gap-3 lg:gap-4"}`}>
          {/* Card 1: Selected Customer */}
          {selectedCustomer && (
            <Card className="rounded-[12px]">
              <Text className="text-[16px] font-bold text-slate-ink">
                Saýlanan Müşderi — {selectedCustomer.name}
              </Text>

              <View className="flex-row items-center gap-3 mt-3.5">
                {selectedCustomer.isCompany ? (
                  <View className="w-12 h-12 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] items-center justify-center">
                    <Building2 size={20} color="#475569" />
                  </View>
                ) : (
                  <Avatar name={selectedCustomer.name} size="lg" />
                )}
                <View className="flex-1 gap-1">
                  <Text className="text-[16px] font-bold text-slate-ink">
                    {selectedCustomer.name}
                  </Text>
                  <Text className="text-[11.5px] text-slate-muted">
                    ID: {selectedCustomer.code} • {selectedCustomer.city}
                  </Text>
                  <View className="flex-row items-center gap-2 flex-wrap mt-0.5">
                    <View className="px-2 py-0.5 rounded-[6px] bg-[#FEF3C7]">
                      <Text className="text-[11px] font-semibold text-[#B45309]">
                        {selectedCustomer.type}
                      </Text>
                    </View>
                    <View className="px-2 py-0.5 rounded-[6px] bg-[#DCFCE7] flex-row items-center gap-1">
                      <View className="w-1.5 h-1.5 rounded-full bg-[#16A34A]" />
                      <Text className="text-[11px] font-semibold text-[#15803D]">
                        {selectedCustomer.status}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>

              <View className="mt-4 gap-2.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Telefon
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink">
                    {selectedCustomer.phone}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Kompaniýa
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedCustomer.companyName}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Jemi satyn alnan
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {formatTmt(selectedCustomer.totalSalesTmt)} (
                    {selectedCustomer.ordersCount} sargyt)
                  </Text>
                </View>
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Şahsy arzanladyş
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedCustomer.personalDiscountLabel}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="text-[12.5px] text-slate-muted">
                    Jogapkär satyjy
                  </Text>
                  <Text className="text-[12.5px] font-semibold text-slate-ink text-right">
                    {selectedCustomer.assignedSeller}
                  </Text>
                </View>
              </View>

              <View className="flex-row gap-2.5 mt-4">
                <View className="flex-[58]">
                  <Button
                    label="Şertnamany gör / Üýtget"
                    onPress={() => setContractModalOpen(true)}
                    fullWidth
                  />
                </View>
                <View className="flex-[42]">
                  <Button
                    label="CRM Bellik goş"
                    variant="secondary"
                    onPress={() => setNoteModalOpen(true)}
                    fullWidth
                  />
                </View>
              </View>
            </Card>
          )}

          {/* Card 2: New Corporate / VIP Contract */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink">
              Täze Korporatiw / VIP Şertnama
            </Text>

            <View className="mt-3.5 relative z-30">
              <Text className="text-[11.5px] font-medium text-slate-600 mb-1">
                Müşderi / Kompaniýa
              </Text>
              <Pressable
                onPress={() => {
                  setCompanyPickerOpen((p) => !p);
                  setContractTypePickerOpen(false);
                }}
                accessibilityRole="button"
                className="flex-row items-center justify-between border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 bg-white"
              >
                <Text
                  className="text-[12.5px] text-slate-ink flex-1"
                  numberOfLines={1}
                >
                  {contractCompany}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {companyPickerOpen && (
                <View className="absolute left-0 right-0 top-[62px] bg-white border border-[#E2E8F0] rounded-[8px] py-1 shadow-sm z-40">
                  {CONTRACT_COMPANIES.map((comp) => (
                    <Pressable
                      key={comp}
                      onPress={() => {
                        setContractCompany(comp);
                        setCompanyPickerOpen(false);
                      }}
                      className={`px-3 py-2 ${
                        contractCompany === comp ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12px] ${
                          contractCompany === comp
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {comp}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            <View className="mt-3 relative z-20">
              <Text className="text-[11.5px] font-medium text-slate-600 mb-1">
                Şertnama görnüşi
              </Text>
              <Pressable
                onPress={() => {
                  setContractTypePickerOpen((p) => !p);
                  setCompanyPickerOpen(false);
                }}
                accessibilityRole="button"
                className="flex-row items-center justify-between border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 bg-white"
              >
                <Text
                  className="text-[12.5px] text-slate-ink flex-1"
                  numberOfLines={1}
                >
                  {contractType}
                </Text>
                <ChevronDown size={14} color="#64748B" />
              </Pressable>

              {contractTypePickerOpen && (
                <View className="absolute left-0 right-0 top-[62px] bg-white border border-[#E2E8F0] rounded-[8px] py-1 shadow-sm z-30">
                  {CONTRACT_TYPES.map((ct) => (
                    <Pressable
                      key={ct}
                      onPress={() => {
                        setContractType(ct);
                        setContractTypePickerOpen(false);
                      }}
                      className={`px-3 py-2 ${
                        contractType === ct ? "bg-[#FEF2F2]" : ""
                      }`}
                    >
                      <Text
                        className={`text-[12px] ${
                          contractType === ct
                            ? "font-semibold text-[#991B1B]"
                            : "text-slate-700"
                        }`}
                      >
                        {ct}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>

            <View className="flex-row gap-2.5 mt-3">
              <View className="flex-1">
                <Text className="text-[11.5px] font-medium text-slate-600 mb-1">
                  Meýilleşdirilen baha
                </Text>
                <TextInput
                  value={plannedPriceInput}
                  onChangeText={setPlannedPriceInput}
                  placeholder="150 000 TMT"
                  placeholderTextColor="#94A3B8"
                  className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
                />
              </View>
              <View className="flex-1">
                <Text className="text-[11.5px] font-medium text-slate-600 mb-1">
                  Şahsy arzanladyş
                </Text>
                <TextInput
                  value={contractDiscountInput}
                  onChangeText={setContractDiscountInput}
                  placeholder="5%"
                  placeholderTextColor="#94A3B8"
                  className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
                />
              </View>
            </View>

            <View className="mt-4">
              <Button requires="commercial.customers:edit"
                label="Şertnama döret"
                icon={<Check size={15} color="#FFFFFF" />}
                loading={createContractMutation.isPending}
                onPress={handleCreateContract}
                fullWidth
              />
            </View>
          </Card>
        </View>
      </View>

      {/* Modal 1: Add Customer */}
      <ModalSheet
        visible={addModalOpen}
        title="Täze Müşderi Goşmak"
        subtitle="CRM bazasyna täze şahsy, VIP ýa-da korporatiw müşderi hasaba almak"
        onClose={() => setAddModalOpen(false)}
      >
        <View className="gap-3.5">
          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Müşderiniň ady / Kompaniýa
            </Text>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Mysal: Döwlet Myradow"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
            />
          </View>

          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Telefon belgi
            </Text>
            <TextInput
              value={newPhone}
              onChangeText={setNewPhone}
              placeholder="+993 65 00-00-00"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
            />
          </View>

          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Segment / Görnüşi
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {(["VIP Müşderi", "Korporatiw", "Bölekleýin"] as CommercialCustomerType[]).map(
                (t) => (
                  <Pressable
                    key={t}
                    onPress={() => setNewType(t)}
                    className={`px-3 py-1.5 rounded-[8px] border ${
                      newType === t
                        ? "bg-[#FEF2F2] border-[#991B1B]"
                        : "bg-white border-[#E2E8F0]"
                    }`}
                  >
                    <Text
                      className={`text-[12px] font-semibold ${
                        newType === t ? "text-[#991B1B]" : "text-slate-700"
                      }`}
                    >
                      {t}
                    </Text>
                  </Pressable>
                )
              )}
            </View>
          </View>

          <View>
            <Text className="text-[12px] font-semibold text-slate-700 mb-1">
              Kompaniýa (islege görä)
            </Text>
            <TextInput
              value={newCompany}
              onChangeText={setNewCompany}
              placeholder="Kompaniýa ady"
              placeholderTextColor="#94A3B8"
              className="border border-[#E2E8F0] rounded-[8px] px-3 h-11 lg:h-9 text-[14px] text-slate-ink bg-white"
            />
          </View>

          <View className="flex-row flex-wrap justify-end gap-2 pt-1">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setAddModalOpen(false)}
            />
            <Button requires="commercial.customers:edit"
              label="Müşderini goş"
              loading={createCustomerMutation.isPending}
              onPress={handleAddCustomer}
            />
          </View>
        </View>
      </ModalSheet>

      {/* Modal 2: View / Edit Contract */}
      <ModalSheet
        visible={contractModalOpen}
        title="Müşderi Şertnamasy"
        subtitle={
          selectedCustomer
            ? `${selectedCustomer.name} (${selectedCustomer.code})`
            : undefined
        }
        onClose={() => setContractModalOpen(false)}
      >
        {selectedCustomer ? (
          <View className="gap-4">
            <View className="p-3.5 rounded-[10px] bg-[#F8FAFC] border border-[#E2E8F0] gap-2">
              <Text className="text-[14px] font-bold text-slate-ink">
                {selectedCustomer.companyName}
              </Text>
              <Text className="text-[12.5px] text-slate-600">
                Şahsy arzanladyş: {selectedCustomer.personalDiscountLabel}
              </Text>
              <Text className="text-[12.5px] text-slate-600">
                Jogapkär satyjy: {selectedCustomer.assignedSeller}
              </Text>
            </View>
            <View className="flex-row flex-wrap justify-end gap-2">
              <Button
                label="Ýap"
                variant="secondary"
                onPress={() => setContractModalOpen(false)}
              />
              <Button
                requires="commercial.customers:export"
                label="Müşderi kartasyny çap et"
                onPress={() => {
                  printDocument(`Müşderi ${selectedCustomer.name}`, [{ facts: [
                    ["Kody", selectedCustomer.code],
                    ["Kärhana", selectedCustomer.companyName],
                    ["Şahsy arzanladyş", selectedCustomer.personalDiscountLabel],
                    ["Jogapkär satyjy", selectedCustomer.assignedSeller],
                  ] }]);
                }}
              />
            </View>
          </View>
        ) : null}
      </ModalSheet>

      {/* Modal 3: CRM Note */}
      <ModalSheet
        visible={noteModalOpen}
        title="CRM Bellik Goşmak"
        subtitle={
          selectedCustomer
            ? `${selectedCustomer.name} (${selectedCustomer.code})`
            : undefined
        }
        onClose={() => setNoteModalOpen(false)}
      >
        <View className="gap-4">
          <TextInput
            value={crmNoteText}
            onChangeText={setCrmNoteText}
            multiline
            numberOfLines={3}
            placeholder="Müşderi bilen geçirilen duşuşyk ýa-da jaň barada bellik..."
            placeholderTextColor="#94A3B8"
            className="border border-[#E2E8F0] rounded-[8px] px-3 py-2.5 text-[14px] text-slate-ink bg-white min-h-[82px]"
          />
          <View className="flex-row flex-wrap justify-end gap-2">
            <Button
              label="Ýatyr"
              variant="secondary"
              onPress={() => setNoteModalOpen(false)}
            />
            <Button
              label="Belligi sakla"
              onPress={() => {
                if (!crmNoteText.trim()) {
                  showToast("Bellik tekstini giriziň", "error");
                  return;
                }
                notConnected("CRM belligi");
              }}
            />
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
