import React, { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowLeftRight,
  Banknote,
  ChevronDown,
  ChevronRight,
  CreditCard,
  Download,
  FileText,
  Landmark,
  Plus,
  Printer,
  Search,
  Send,
  Wallet,
} from "lucide-react-native";
import { ActionPressable } from "@/components/auth/ActionPressable";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useAccountantAccountsQuery,
  useCreateAccountantAccountMutation,
  useCreateAccountantTransferMutation,
  useSendAccountantReportMutation,
} from "@/hooks/useCrmQueries";
import { formatTmt } from "@/lib/format";
import { exportCsv, printDocument, parseAmount } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { AccountantAccountItem } from "@/types/crm";

type AccountsTabKey = "all" | "bank" | "cash" | "archived";

const transferSchema = z
  .object({
    fromAccountId: z.string().min(1, "Ugradýan hasaby saýlaň"),
    toAccountId: z.string().min(1, "Kabul edýän hasaby saýlaň"),
    amountInput: z
      .string()
      .min(1, "Möçberi giriziň")
      .refine((val) => {
        const cleaned = Number(val.replace(/[^\d.]/g, ""));
        return Number.isFinite(cleaned) && cleaned > 0;
      }, "Möçber 0-dan uly bolmaly"),
    dateTime: z.string().min(3, "Sene / Wagt giriziň"),
    note: z.string().min(3, "Düşündiriş / Bellik giriziň"),
  })
  .refine((data) => data.fromAccountId !== data.toAccountId, {
    message: "Ugradýan we kabul edýän hasap dürli bolmaly",
    path: ["toAccountId"],
  });

type TransferFormValues = z.infer<typeof transferSchema>;

function formatSignedTmt(amount: number): string {
  const prefix = amount >= 0 ? "+" : "-";
  return `${prefix}${formatTmt(Math.abs(amount))}`;
}

export function AccountantAccountsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const showToast = useUiStore((s) => s.showToast);
  const globalSearch = useUiStore((s) => s.searchQuery);

  const { data, isLoading, refetch } = useAccountantAccountsQuery();
  const transferMutation = useCreateAccountantTransferMutation();
  const createAccountMutation = useCreateAccountantAccountMutation();
  const sendReportMutation = useSendAccountantReportMutation();

  const [activeTab, setActiveTab] = useState<AccountsTabKey>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [fromDropdownOpen, setFromDropdownOpen] = useState(false);
  const [toDropdownOpen, setToDropdownOpen] = useState(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newAccName, setNewAccName] = useState("");
  const [newAccCode, setNewAccCode] = useState("");
  const [newAccCategory, setNewAccCategory] = useState<"bank" | "cash">("cash");
  const [newAccBranch, setNewAccBranch] = useState("Saýlan Baş Salon");
  const [newAccBalance, setNewAccBalance] = useState("");

  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<TransferFormValues>({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      fromAccountId: "acc-ks-01",
      toAccountId: "acc-halkbank",
      amountInput: "15 000 TMT",
      dateTime: "19.12.2026 • 13:00",
      note: "Inkassasiýa (Nagt pul bank hasabyna geçirildi)",
    },
  });

  const selectedFromId = watch("fromAccountId");
  const selectedToId = watch("toAccountId");

  const accounts: AccountantAccountItem[] = data?.accounts ?? [];

  useEffect(() => {
    if (accounts.length === 0) return;
    const hasFrom = accounts.some((a) => a.id === selectedFromId);
    const hasTo = accounts.some((a) => a.id === selectedToId);
    if (!hasFrom) {
      setValue("fromAccountId", accounts[0].id);
    }
    if (!hasTo && accounts.length > 1) {
      setValue("toAccountId", accounts[1].id);
    }
  }, [accounts, selectedFromId, selectedToId, setValue]);
  const effectiveQuery = (localSearch || globalSearch).trim().toLowerCase();

  const counts = useMemo(() => {
    const bank = accounts.filter((a) => a.category === "bank").length;
    const cash = accounts.filter((a) => a.category === "cash").length;
    const archived = accounts.filter((a) => a.category === "archived").length;
    return {
      all: bank + cash,
      bank,
      cash,
      archived,
    };
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    return accounts.filter((acc) => {
      if (activeTab === "all" && acc.category === "archived") return false;
      if (activeTab === "bank" && acc.category !== "bank") return false;
      if (activeTab === "cash" && acc.category !== "cash") return false;
      if (activeTab === "archived" && acc.category !== "archived") return false;
      if (!effectiveQuery) return true;
      return (
        acc.name.toLowerCase().includes(effectiveQuery) ||
        acc.code.toLowerCase().includes(effectiveQuery) ||
        acc.accountTypeLabel.toLowerCase().includes(effectiveQuery) ||
        acc.branchName.toLowerCase().includes(effectiveQuery) ||
        acc.lastActivityNote.toLowerCase().includes(effectiveQuery)
      );
    });
  }, [accounts, activeTab, effectiveQuery]);

  const selectedFromAcc = accounts.find((a) => a.id === selectedFromId);
  const selectedToAcc = accounts.find((a) => a.id === selectedToId);

  const onSubmitTransfer = async (values: TransferFormValues) => {
    const numericAmount = Number(values.amountInput.replace(/[^\d.]/g, ""));
    if (selectedFromAcc && numericAmount > selectedFromAcc.balanceTmt) {
      showToast(
        `Ugradýan hasapda ýeterlik serişde ýok (Galyndy: ${formatTmt(
          selectedFromAcc.balanceTmt
        )})`,
        "error"
      );
      return;
    }
    try {
      const res = await transferMutation.mutateAsync({
        fromAccountId: values.fromAccountId,
        toAccountId: values.toAccountId,
        amountTmt: numericAmount,
        dateTime: values.dateTime,
        note: values.note,
      });
      showToast(res.message, "success");
    } catch {
      showToast("Pul transferini ýerine ýetirmekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handlePrintReceipt = () => {
    const v = watch();
    const from = (data?.accounts ?? []).find((a) => a.id === v.fromAccountId);
    const to = (data?.accounts ?? []).find((a) => a.id === v.toAccountId);
    if (!parseAmount(v.amountInput.replace(/TMT/i, ""))) {
      showToast("Ilki geçiriljek möçberi giriziň", "error");
      return;
    }
    printDocument("Inkassasiýa çeki", [
      {
        facts: [
          ["Haýsy hasapdan", from?.name],
          ["Haýsy hasaba", to?.name],
          ["Möçber", v.amountInput],
          ["Wagty", v.dateTime],
          ["Bellik", v.note],
        ],
      },
    ]);
  };

  const handleExportTable = () => {
    exportCsv("hasaplar", ["Hasap","Kod","Görnüşi","Şahamça","Galyndy (TMT)","Soňky amal","Status"], filteredAccounts.map((r) => [r.name, r.code, r.accountTypeLabel, r.branchName, r.balanceTmt, r.lastActivityDate, r.status]));
  };

  const handleExportExtract = () => {
    printDocument("Hasaplaşyk göçürmesi", [{ table: { headers: ["Hasap","Kod","Görnüşi","Şahamça","Galyndy (TMT)","Soňky amal","Status"], rows: filteredAccounts.map((r) => [r.name, r.code, r.accountTypeLabel, r.branchName, r.balanceTmt, r.lastActivityDate, r.status]) } }]);
  };

  const handleSendBankReport = async () => {
    try {
      await sendReportMutation.mutateAsync();
      showToast(
        "Bank we kassa balans hasabaty Başlyga (Döwran S.) üstünlikli ugradyldy",
        "success"
      );
    } catch {
      showToast("Bank hasabatyny ugratmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleCreateAccount = async () => {
    const initialBal = Number(newAccBalance.replace(/[^\d.]/g, "")) || 0;
    if (!newAccName.trim()) {
      showToast("Hasabyň ýa-da kassanyň adyny giriziň", "error");
      return;
    }
    try {
      await createAccountMutation.mutateAsync({
        name: newAccName.trim(),
        code:
          newAccCode.trim() ||
          (newAccCategory === "bank" ? "№ ...780003" : "KS-03"),
        category: newAccCategory,
        branchName: newAccBranch.trim() || "Saýlan Baş Salon",
        initialBalanceTmt: initialBal,
      });
      setNewAccName("");
      setNewAccCode("");
      setNewAccBalance("");
      setAddModalOpen(false);
      showToast("Täze hasap / kassa üstünlikli goşuldy", "success");
    } catch {
      showToast("Täze hasap goşmakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data) {
    return <LoadingState label="Maliýe we bank hasaplary ýüklenýär..." />;
  }

  const kpi = data.kpi;

  const distribution = data.distribution;

  const tabs: { key: AccountsTabKey; label: string }[] = [
    { key: "all", label: `Ähli hasaplar (${counts.all})` },
    { key: "bank", label: `Bank hasaplary (${counts.bank})` },
    { key: "cash", label: `Nagt kassalar (${counts.cash})` },
    { key: "archived", label: `Arhiw / Ýapyk (${counts.archived})` },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      <View className="gap-1">
        <View className="flex-row items-center gap-1.5">
          <Text className="text-[12px] font-medium text-slate-muted">Esasy</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-ink">
            Maliýe &amp; Hasaplar
          </Text>
        </View>
        <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink tracking-tight mt-0.5">
          Maliýe we Bank Hasaplary
        </Text>
        <Text className="text-[14px] text-slate-muted">
          Kassa galyndylary, bank hasaplary, puluň hereketi, hasapara transferler
          we pul balansynyň gözegçiligi.
        </Text>
      </View>

      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[14px] font-semibold text-slate-700 flex-1"
              numberOfLines={2}
            >
              Jemi pul serişdesi
            </Text>
            <Wallet size={18} color="#64748B" />
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.total_balance_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={2}>
            Ähli hasaplarda jemi balans
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[14px] font-semibold text-slate-700 flex-1"
              numberOfLines={2}
            >
              Nagt kassa galyndysy
            </Text>
            <Banknote size={18} color="#64748B" />
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.cash_register_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={2}>
            Esasy kassa (Salon)
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[14px] font-semibold text-slate-700 flex-1"
              numberOfLines={2}
            >
              Bank hasaby (Halkbank)
            </Text>
            <Landmark size={18} color="#64748B" />
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.halkbank_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={2}>
            {kpi.halkbank_number}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[220px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text
              className="text-[14px] font-semibold text-slate-700 flex-1"
              numberOfLines={2}
            >
              Karta hasaby (Senagat)
            </Text>
            <CreditCard size={18} color="#64748B" />
          </View>
          <Text className="text-[20px] font-bold text-slate-ink mt-2 tracking-tight">
            {formatTmt(kpi.senagat_tmt)}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-2" numberOfLines={2}>
            {kpi.senagat_number}
          </Text>
        </Card>
      </View>

      <View
        className="crm-grid crm-split gap-3 lg:gap-4"
        style={{
          flexDirection: isWide ? "row" : "column",
          alignItems: "flex-start",
        }}
      >
        <Card
          className="w-full"
          style={isWide ? { flex: 1.78, minWidth: 0 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink">
            Bank we Kassa Hasaplarynyň Sanawy
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-3 border-b border-slate-200"
            contentContainerStyle={{ gap: 20 }}
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isActive }}
                  className={`pb-2.5 border-b-2 ${
                    isActive ? "border-[#991B1B]" : "border-transparent"
                  }`}
                >
                  <Text
                    className={`text-[14px] ${
                      isActive
                        ? "font-semibold text-[#991B1B]"
                        : "font-medium text-slate-500"
                    }`}
                  >
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View className="flex-row flex-wrap items-center justify-between gap-2.5 mt-4">
            <View className="flex-row items-center bg-slate-50 border border-slate-200 rounded-[10px] px-3 h-11 lg:h-9 flex-1 min-w-[200px] max-w-[320px]">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Amal #, sargyt ýa-da kontragent..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 ml-2 text-[14px] text-slate-ink outline-none"
              />
            </View>

            <ActionPressable requires="accountant.accounts:export"
              onPress={handleExportTable}
              accessibilityRole="button"
              className="flex-row items-center gap-1.5 px-3.5 h-11 lg:h-9 rounded-[10px] bg-white border border-slate-200 active:bg-slate-50"
            >
              <Download size={14} color="#334155" />
              <Text className="text-[12.5px] font-semibold text-slate-700">
                Eksport (Excel/PDF)
              </Text>
            </ActionPressable>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-4"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <View className="flex-1 min-w-[710px] border border-slate-200 rounded-[10px] overflow-hidden">
              <View className="flex-row bg-slate-50 border-b border-slate-200 px-3.5 py-2.5">
                <Text className="flex-[1.55] text-[12px] font-semibold text-slate-600 pr-2">
                  Hasap ady / Belgisi
                </Text>
                <Text className="w-[92px] text-[12px] font-semibold text-slate-600 pr-2">
                  Görnüşi
                </Text>
                <Text className="flex-[1.1] text-[12px] font-semibold text-slate-600 pr-2">
                  Bank / Şahamça
                </Text>
                <Text className="w-[115px] text-[12px] font-semibold text-slate-600 pr-2">
                  Galyndy (TMT)
                </Text>
                <Text className="w-[132px] text-[12px] font-semibold text-slate-600 pr-2">
                  Soňky amaly
                </Text>
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
              </View>

              {filteredAccounts.length === 0 ? (
                <View className="p-6">
                  <EmptyState
                    title="Hasap tapylmady"
                    description="Saýlanan bölümde ýa-da gözleg boýunça hiç hili bank ýa-da kassa hasaby ýok."
                  />
                </View>
              ) : (
                filteredAccounts.map((acc, idx) => {
                  const isPos = acc.lastActivityAmountTmt >= 0;
                  return (
                    <View
                      key={acc.id}
                      className={`crm-row flex-row items-center px-3.5 py-3.5 bg-white ${
                        idx < filteredAccounts.length - 1
                          ? "border-b border-slate-100"
                          : ""
                      }`}
                    >
                      <View className="flex-[1.55] pr-2">
                        <View className="flex-row items-start gap-2">
                          <View className="w-2 h-2 rounded-full bg-[#991B1B] mt-1.5" />
                          <View className="flex-1">
                            <Text className="text-[14px] font-semibold text-slate-ink leading-snug">
                              {acc.name}
                            </Text>
                            <Text className="text-[12px] text-slate-500 mt-0.5">
                              {acc.code}
                            </Text>
                          </View>
                        </View>
                      </View>

                      <View className="w-[92px] pr-2">
                        <Text className="text-[12.5px] text-slate-700 leading-snug">
                          {acc.accountTypeLabel}
                        </Text>
                      </View>

                      <View className="flex-[1.1] pr-2">
                        <Text className="text-[12.5px] text-slate-700 leading-snug">
                          {acc.branchName}
                        </Text>
                        {acc.branchSub ? (
                          <Text className="text-[11.5px] text-slate-500 mt-0.5">
                            {acc.branchSub}
                          </Text>
                        ) : null}
                      </View>

                      <View className="w-[115px] pr-2">
                        <Text className="text-[14px] font-bold text-slate-ink">
                          {formatTmt(acc.balanceTmt)}
                        </Text>
                      </View>

                      <View className="w-[132px] pr-2">
                        <Text className="text-[12px] text-slate-500">
                          {acc.lastActivityDate} •
                        </Text>
                        <Text
                          className={`text-[12.5px] font-bold ${
                            isPos ? "text-[#059669]" : "text-[#B91C1C]"
                          }`}
                        >
                          {formatSignedTmt(acc.lastActivityAmountTmt)}
                        </Text>
                        <Text className="text-[11.5px] text-slate-500">
                          {acc.lastActivityNote}
                        </Text>
                      </View>

                      <View className="w-[100px]">
                        <View className="self-start px-2.5 py-0.5 rounded-full bg-[#ECFDF5]">
                          <Text className="text-[11.5px] font-semibold text-[#047857]">
                            {acc.status}
                          </Text>
                        </View>
                        {acc.statusNote ? (
                          <Text className="text-[11.5px] text-slate-500 mt-1">
                            {acc.statusNote}
                          </Text>
                        ) : null}
                      </View>
                    </View>
                  );
                })
              )}
            </View>
          </ScrollView>

          <View className="flex-row flex-wrap gap-3 mt-4">
            <View className="flex-1 min-w-[220px]">
              <Button requires="accountant.accounts:edit"
                label="Täze hasap ýa-da kassa goşmak"
                variant="secondary"
                size="md"
                fullWidth
                onPress={() => setAddModalOpen(true)}
                icon={<Plus size={15} color="#1E293B" />}
              />
            </View>
            <View className="flex-1 min-w-[220px]">
              <Button requires="accountant.accounts:export"
                label="Hasaplaşyk göçürmesi (Ekstrakt PDF)"
                variant="secondary"
                size="md"
                fullWidth
                onPress={handleExportExtract}
                icon={<FileText size={15} color="#1E293B" />}
              />
            </View>
          </View>
        </Card>

        <View
          className="crm-stack w-full gap-4"
          style={isWide ? { flex: 1, minWidth: 320 } : undefined}
        >
          <Card>
            <Text className="text-[16px] font-bold text-slate-ink">
              Hasapara Pul Transferi (Içki Transfer)
            </Text>
            <Text className="text-[14px] font-semibold text-slate-700 mt-1.5">
              Hasapara pul geçirmek
            </Text>
            <Text className="text-[12px] text-slate-muted mt-0.5">
              Kassadan banka ýa-da hasapara pul transferi
            </Text>

            <View className="gap-3 mt-3.5">
              <View>
                <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                  Ugradýan hasap (From)
                </Text>
                <Pressable
                  onPress={() => {
                    setFromDropdownOpen((v) => !v);
                    setToDropdownOpen(false);
                  }}
                  accessibilityRole="button"
                  className="flex-row items-center justify-between border border-slate-200 rounded-[10px] px-3 py-1.5 min-h-[44px] lg:min-h-[36px] bg-white"
                >
                  <Text
                    className="text-[14px] text-slate-ink flex-1 pr-2"
                    numberOfLines={1}
                  >
                    {selectedFromAcc
                      ? `${selectedFromAcc.name} — ${formatTmt(
                          selectedFromAcc.balanceTmt
                        )}`
                      : "Hasap saýlaň"}
                  </Text>
                  <ChevronDown size={15} color="#64748B" />
                </Pressable>
                {fromDropdownOpen ? (
                  <View className="border border-slate-200 rounded-[10px] bg-white mt-1 overflow-hidden">
                    {accounts.map((acc) => (
                      <Pressable
                        key={acc.id}
                        onPress={() => {
                          setValue("fromAccountId", acc.id, {
                            shouldValidate: true,
                          });
                          setFromDropdownOpen(false);
                        }}
                        className={`px-3 py-2 border-b border-slate-100 ${
                          acc.id === selectedFromId ? "bg-[#FEF2F2]" : "bg-white"
                        }`}
                      >
                        <Text
                          className={`text-[12.5px] ${
                            acc.id === selectedFromId
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                        >
                          {acc.name} — {formatTmt(acc.balanceTmt)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                {errors.fromAccountId ? (
                  <Text className="text-[11.5px] text-[#B91C1C] mt-1">
                    {errors.fromAccountId.message}
                  </Text>
                ) : null}
              </View>

              <View>
                <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                  Kabul edýän hasap (To)
                </Text>
                <Pressable
                  onPress={() => {
                    setToDropdownOpen((v) => !v);
                    setFromDropdownOpen(false);
                  }}
                  accessibilityRole="button"
                  className="flex-row items-center justify-between border border-slate-200 rounded-[10px] px-3 py-1.5 min-h-[44px] lg:min-h-[36px] bg-white"
                >
                  <Text
                    className="text-[14px] text-slate-ink flex-1 pr-2"
                    numberOfLines={1}
                  >
                    {selectedToAcc
                      ? `${selectedToAcc.name} — ${formatTmt(
                          selectedToAcc.balanceTmt
                        )}`
                      : "Hasap saýlaň"}
                  </Text>
                  <ChevronDown size={15} color="#64748B" />
                </Pressable>
                {toDropdownOpen ? (
                  <View className="border border-slate-200 rounded-[10px] bg-white mt-1 overflow-hidden">
                    {accounts.map((acc) => (
                      <Pressable
                        key={acc.id}
                        onPress={() => {
                          setValue("toAccountId", acc.id, {
                            shouldValidate: true,
                          });
                          setToDropdownOpen(false);
                        }}
                        className={`px-3 py-2 border-b border-slate-100 ${
                          acc.id === selectedToId ? "bg-[#FEF2F2]" : "bg-white"
                        }`}
                      >
                        <Text
                          className={`text-[12.5px] ${
                            acc.id === selectedToId
                              ? "font-semibold text-[#991B1B]"
                              : "text-slate-700"
                          }`}
                        >
                          {acc.name} — {formatTmt(acc.balanceTmt)}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
                {errors.toAccountId ? (
                  <Text className="text-[11.5px] text-[#B91C1C] mt-1">
                    {errors.toAccountId.message}
                  </Text>
                ) : null}
              </View>

              <View className="flex-row gap-2.5">
                <View className="flex-1">
                  <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                    Möçberi (TMT)
                  </Text>
                  <Controller
                    control={control}
                    name="amountInput"
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        placeholder="15 000 TMT"
                        placeholderTextColor="#94A3B8"
                        className="border border-slate-200 rounded-[10px] px-3 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] font-semibold text-slate-ink bg-white"
                      />
                    )}
                  />
                  {errors.amountInput ? (
                    <Text className="text-[11.5px] text-[#B91C1C] mt-1">
                      {errors.amountInput.message}
                    </Text>
                  ) : null}
                </View>

                <View className="flex-1">
                  <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                    Sene / Wagt
                  </Text>
                  <Controller
                    control={control}
                    name="dateTime"
                    render={({ field: { onChange, value } }) => (
                      <TextInput
                        value={value}
                        onChangeText={onChange}
                        placeholder="19.12.2026 • 13:00"
                        placeholderTextColor="#94A3B8"
                        className="border border-slate-200 rounded-[10px] px-3 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-white"
                      />
                    )}
                  />
                </View>
              </View>

              <View>
                <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                  Düşündiriş / Bellik
                </Text>
                <Controller
                  control={control}
                  name="note"
                  render={({ field: { onChange, value } }) => (
                    <TextInput
                      value={value}
                      onChangeText={onChange}
                      placeholder="Inkassasiýa (Nagt pul bank hasabyna geçirildi)"
                      placeholderTextColor="#94A3B8"
                      className="border border-slate-200 rounded-[10px] px-3 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-white"
                    />
                  )}
                />
                {errors.note ? (
                  <Text className="text-[11.5px] text-[#B91C1C] mt-1">
                    {errors.note.message}
                  </Text>
                ) : null}
              </View>

              <View className="gap-2.5 pt-1">
                <Button requires="accountant.accounts:edit"
                  label="Pul transferini tassyklamaga iber"
                  variant="primary"
                  size="md"
                  fullWidth
                  loading={transferMutation.isPending}
                  onPress={handleSubmit(onSubmitTransfer)}
                  icon={<ArrowLeftRight size={15} color="#FFFFFF" />}
                />
                <Button requires="accountant.accounts:export"
                  label="Inkassasiýa çeki çap et"
                  variant="secondary"
                  size="md"
                  fullWidth
                  onPress={handlePrintReceipt}
                  icon={<Printer size={15} color="#1E293B" />}
                />
              </View>
            </View>
          </Card>

          <Card>
            <Text className="text-[16px] font-bold text-slate-ink">
              Maliýe Serişdeleriniň Bölünişi
            </Text>

            <View className="flex-row items-start justify-between gap-2 mt-3">
              <View className="flex-1">
                <View className="flex-row items-center gap-1.5">
                  <View className="w-2 h-2 rounded-full bg-[#991B1B]" />
                  <Text className="text-[12.5px] font-bold text-slate-ink">
                    Bank hasaplary: {formatTmt(distribution.bank_total_tmt)} (
                    {distribution.bank_percent}%)
                  </Text>
                </View>
                <Text className="text-[11.5px] text-slate-muted ml-3.5 mt-0.5">
                  Halkbank + Senagat
                </Text>
              </View>

              <View className="items-end">
                <Text className="text-[12.5px] font-bold text-slate-ink">
                  {formatTmt(distribution.cash_total_tmt)} (
                  {distribution.cash_percent}%)
                </Text>
                <Text className="text-[11.5px] text-slate-muted mt-0.5">
                  Esasy + Ätiýaçlyk
                </Text>
              </View>
            </View>

            <View className="flex-row h-2.5 rounded-full overflow-hidden bg-slate-100 mt-3">
              <View
                style={{
                  width: `${Math.max(0, Math.min(100, distribution.bank_percent))}%`,
                  backgroundColor: "#991B1B",
                }}
              />
              <View
                style={{
                  width: `${Math.max(0, Math.min(100, distribution.cash_percent))}%`,
                  backgroundColor: "#10B981",
                }}
              />
            </View>

            <View className="mt-4">
              <Button requires="accountant.dashboard:edit"
                label="Bank hasabatyny ugrat (Başlyga)"
                variant="secondary"
                size="md"
                fullWidth
                loading={sendReportMutation.isPending}
                onPress={handleSendBankReport}
                icon={<Send size={15} color="#1E293B" />}
              />
            </View>
          </Card>
        </View>
      </View>

      <ModalSheet
        visible={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Täze hasap ýa-da kassa goşmak"
        subtitle="Täze bank hasabyny ýa-da nagt kassany ulgama goşuň"
      >
        <View className="gap-4">
          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Hasabyň görnüşi
            </Text>
            <View className="flex-row gap-2">
              {(
                [
                  { key: "cash", label: "Nagt kassa" },
                  { key: "bank", label: "Bank hasaby" },
                ] as const
              ).map((opt) => {
                const selected = newAccCategory === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => setNewAccCategory(opt.key)}
                    className={`flex-1 py-2.5 rounded-[10px] border items-center ${
                      selected
                        ? "bg-[#FEF2F2] border-[#991B1B]"
                        : "bg-white border-slate-200"
                    }`}
                  >
                    <Text
                      className={`text-[14px] font-semibold ${
                        selected ? "text-[#991B1B]" : "text-slate-600"
                      }`}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Hasap ady
            </Text>
            <TextInput
              value={newAccName}
              onChangeText={setNewAccName}
              placeholder="Mysal: Rysgal Bank Hasaplaşyk Hasaby"
              placeholderTextColor="#94A3B8"
              className="border border-slate-200 rounded-[10px] px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-white"
            />
          </View>

          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                Kod / Hasap belgisi
              </Text>
              <TextInput
                value={newAccCode}
                onChangeText={setNewAccCode}
                placeholder="KS-03 ýa-da № ...780003"
                placeholderTextColor="#94A3B8"
                className="border border-slate-200 rounded-[10px] px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-white"
              />
            </View>

            <View className="flex-1">
              <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
                Başlangyç galyndy (TMT)
              </Text>
              <TextInput
                value={newAccBalance}
                onChangeText={setNewAccBalance}
                keyboardType="numeric"
                placeholder="0"
                placeholderTextColor="#94A3B8"
                className="border border-slate-200 rounded-[10px] px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-white"
              />
            </View>
          </View>

          <View>
            <Text className="text-[12.5px] font-semibold text-slate-700 mb-1.5">
              Bank / Şahamça
            </Text>
            <TextInput
              value={newAccBranch}
              onChangeText={setNewAccBranch}
              placeholder="Saýlan Baş Salon"
              placeholderTextColor="#94A3B8"
              className="border border-slate-200 rounded-[10px] px-3.5 py-1.5 min-h-[44px] lg:min-h-[36px] text-[14px] text-slate-ink bg-white"
            />
          </View>

          <View className="flex-row gap-2.5 pt-1">
            <View className="flex-1">
              <Button
                label="Ýatyrmak"
                variant="secondary"
                fullWidth
                onPress={() => setAddModalOpen(false)}
              />
            </View>
            <View className="flex-1">
              <Button requires="accountant.accounts:edit"
                label="Goşmak"
                variant="primary"
                fullWidth
                loading={createAccountMutation.isPending}
                onPress={handleCreateAccount}
              />
            </View>
          </View>
        </View>
      </ModalSheet>
    </View>
  );
}
