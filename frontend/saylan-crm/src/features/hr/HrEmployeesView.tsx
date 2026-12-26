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
  Calendar,
  Check,
  Clock,
  Download,
  FileCheck,
  FileText,
  Plus,
  Printer,
  Search,
  Users,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useCreateHrEmployeeMutation,
  useCreateHrLeaveOrderMutation,
  useHrEmployeeDetailQuery,
  useHrEmployeesQuery,
  useUpdateHrEmployeeMutation,
} from "@/hooks/useHrQueries";
import { exportCsv, parseAmount, printDocument, notConnected } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import {
  HrDepartmentKey,
  HrEmployee,
  HrEmployeeStatus,
} from "@/types/crm";

type EmployeeTab = "all" | "sales" | "office" | "delivery";

function renderEmpStatus(status: HrEmployeeStatus) {
  if (status === "Aktiw") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
        <Text className="text-[11.5px] font-semibold text-[#15803D]">
          Aktiw
        </Text>
      </View>
    );
  }
  if (status === "Synagda") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
        <Text className="text-[11.5px] font-semibold text-[#B45309]">
          Synagda
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#F1F5F9]">
      <Text className="text-[11.5px] font-semibold text-[#475569]">
        Rugsatda
      </Text>
    </View>
  );
}

export function HrEmployeesView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useHrEmployeesQuery();
  const createMutation = useCreateHrEmployeeMutation();
  const updateMutation = useUpdateHrEmployeeMutation();
  const leaveOrderMutation = useCreateHrLeaveOrderMutation();

  const [activeTab, setActiveTab] = useState<EmployeeTab>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string>("hr-emp-1");

  const [hireModalOpen, setHireModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);

  // Create form state
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("Satyjy");
  const [newDept, setNewDept] = useState<HrDepartmentKey>("sales");
  const [newSalary, setNewSalary] = useState("");
  const [newPhone, setNewPhone] = useState("+993 65 ");
  const [newPassport, setNewPassport] = useState("I-AŞ ");
  const [newContract, setNewContract] = useState<"Möhletsiz" | "Synag 3 aý">(
    "Synag 3 aý"
  );

  // Edit form state
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editPassport, setEditPassport] = useState("");
  const [editBirthDate, setEditBirthDate] = useState("");
  const [editStatus, setEditStatus] = useState<HrEmployeeStatus>("Aktiw");

  // Order form state
  const [orderType, setOrderType] = useState("Zähmet rugsat buýrugy");
  const [orderDuration, setOrderDuration] = useState("3 gün");
  const [orderPeriod, setOrderPeriod] = useState("24 Dek – 26 Dek");
  const [orderReason, setOrderReason] = useState("Şahsy arza boýunça");

  const employees = data?.employees ?? [];
  const kpi = data?.kpi;

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredEmployees = useMemo(() => {
    return employees.filter((e) => {
      if (activeTab !== "all" && e.department !== activeTab) return false;
      if (!effectiveSearch) return true;
      return (
        e.fullName.toLowerCase().includes(effectiveSearch) ||
        e.code.toLowerCase().includes(effectiveSearch) ||
        e.passport.toLowerCase().includes(effectiveSearch) ||
        e.phone.toLowerCase().includes(effectiveSearch) ||
        e.roleTitle.toLowerCase().includes(effectiveSearch)
      );
    });
  }, [employees, activeTab, effectiveSearch]);

  const selectedListEmployee: HrEmployee | null = useMemo(() => {
    return (
      employees.find((e) => e.id === selectedId) ||
      filteredEmployees[0] ||
      employees[0] ||
      null
    );
  }, [employees, filteredEmployees, selectedId]);

  const { data: employeeDetail } = useHrEmployeeDetailQuery(
    selectedListEmployee?.id
  );
  const selectedEmployee = employeeDetail || selectedListEmployee;

  const openEditModal = () => {
    if (!selectedEmployee) return;
    setEditName(selectedEmployee.fullName);
    setEditRole(selectedEmployee.roleTitle);
    setEditPhone(selectedEmployee.phone);
    setEditPassport(selectedEmployee.passport);
    setEditBirthDate(selectedEmployee.birthDate);
    setEditStatus(selectedEmployee.status);
    setEditModalOpen(true);
  };

  const handleSaveEdit = async () => {
    if (!selectedEmployee) return;
    try {
      const res = await updateMutation.mutateAsync({
        id: selectedEmployee.id,
        payload: {
          fullName: editName,
          roleTitle: editRole,
          phone: editPhone,
          passport: editPassport,
          birthDate: editBirthDate,
          contractType: selectedEmployee.contractType,
          status: editStatus,
        },
      });
      setEditModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Şahsy işi üýtgetmekde näsazlyk ýüze çykdy", "error");
    }
  };

  const handleHire = async () => {
    if (!newName.trim()) {
      showToast("Işgäriň doly adyny giriziň", "error");
      return;
    }
    const baseSalaryTmt = parseAmount(newSalary);
    if (!baseSalaryTmt) {
      showToast("Esasy aýlygy giriziň", "error");
      return;
    }
    try {
      const res = await createMutation.mutateAsync({
        fullName: newName,
        roleTitle: newRole,
        department: newDept,
        phone: newPhone,
        passport: newPassport,
        contractType: newContract,
        baseSalaryTmt,
      });
      setHireModalOpen(false);
      setNewName("");
      setNewSalary("");
      showToast(res.message, "success");
    } catch {
      showToast("Işgäri goşmakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleCreateOrder = async () => {
    if (!selectedEmployee) return;
    try {
      const res = await leaveOrderMutation.mutateAsync({
        employeeId: selectedEmployee.id,
        requestType: orderType,
        durationLabel: orderDuration,
        periodLabel: orderPeriod,
        reason: orderReason,
        category: "order",
      });
      setOrderModalOpen(false);
      showToast(res.message, "success");
    } catch {
      showToast("Buýruk döretmekde näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data || !kpi) {
    return (
      <View className="py-12">
        <LoadingState label="Işgärler bazasy ýüklenýär..." />
      </View>
    );
  }

  const salesCount = employees.filter((e) => e.department === "sales").length;
  const officeCount = employees.filter((e) => e.department === "office").length;
  const deliveryCount = employees.filter(
    (e) => e.department === "delivery"
  ).length;

  const tabs: { key: EmployeeTab; label: string; count: number }[] = [
    { key: "all", label: "Ähli işgärler", count: employees.length },
    { key: "sales", label: "Satyjylar", count: salesCount },
    { key: "office", label: "Kassa & Ofis", count: officeCount },
    { key: "delivery", label: "Eltip beriji / Ussa", count: deliveryCount },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header Row */}
      <View className="flex-row flex-wrap items-end justify-between gap-3">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Işgärler bazasy
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Işgärler Bazasy we Şahsy Işler (HR)
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Ähli işgärleriň şahsy maglumatlary, zähmet şertnamalary,
            resminamalary we wezipe taryhy.
          </Text>
        </View>
        <View className="flex-row flex-wrap items-center gap-2.5">
          <Button requires="hr.employees:export"
            label="Excel ýükle"
            variant="secondary"
            size="sm"
            icon={<Download size={15} color="#475569" />}
            onPress={() => exportCsv("isgarler", ["Kod","Ady","Wezipe","Telefon","Işe başlan","Şertnama","Status"], filteredEmployees.map((r) => [r.code, r.fullName, r.roleTitle, r.phone, r.hiredDate, r.contractNumber, r.status]))}
          />
          <Button requires="hr.employees:edit"
            label="Täze işgär kabul et"
            size="sm"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setHireModalOpen(true)}
          />
        </View>
      </View>

      {/* 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Users size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Jemi işgärler
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.totalEmployees} işgär
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.permanentCount} hemişelik • {kpi.probationCount} synag
            möhletinde
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <FileCheck size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Doly resminamalar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.completeDocsCount} / {kpi.totalEmployees}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Pasport, şertnama, arza bar
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Clock size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Synag möhletinde
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.probationCount} işgär
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.probationHighlight}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Calendar size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Ortaça iş stažy
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.avgTenureYears}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.oldestSince}
          </Text>
        </Card>
      </View>

      {/* Main Split: 64% Table / 36% Selected Employee Dossier */}
      <View
        className="crm-grid crm-split gap-3 lg:gap-4"
        style={{ flexDirection: isWide ? "row" : "column" }}
      >
        <Card
          className="rounded-[12px]"
          style={isWide ? { flex: 64 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink mb-3">
            Işgärleriň sanawy we Şahsy işler
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="border-b border-slate-border mb-3"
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

          <View className="flex-row items-center gap-2 px-3 py-2 rounded-[10px] border border-slate-border bg-white mb-3">
            <Search size={15} color="#94A3B8" />
            <TextInput
              value={localSearch}
              onChangeText={setLocalSearch}
              placeholder="Işgär ady, ID, pasport ýa-da telefon boýunça gözleg..."
              placeholderTextColor="#94A3B8"
              className="flex-1 min-w-0 text-[14px] text-slate-ink"
            />
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ minWidth: 660, width: "100%" }}>
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-slate-border px-3 py-2.5">
                <Text className="flex-[1.5] text-[12px] font-semibold text-slate-600">
                  Işgär / ID
                </Text>
                <Text className="flex-[1.1] text-[12px] font-semibold text-slate-600">
                  Wezipe / Bölüm
                </Text>
                <Text className="w-[95px] text-[12px] font-semibold text-slate-600">
                  Işe başlan
                </Text>
                <Text className="w-[95px] text-[12px] font-semibold text-slate-600">
                  Şertnama
                </Text>
                <Text className="w-[82px] text-[12px] font-semibold text-slate-600">
                  Resminama
                </Text>
                <Text className="w-[84px] text-[12px] font-semibold text-slate-600 text-right">
                  Status
                </Text>
              </View>

              {filteredEmployees.length === 0 ? (
                <View className="py-8">
                  <EmptyState title="Işgär tapylmady" />
                </View>
              ) : (
                filteredEmployees.map((emp) => {
                  const isSelected = emp.id === selectedEmployee?.id;
                  return (
                    <Pressable
                      key={emp.id}
                      onPress={() => setSelectedId(emp.id)}
                      className={`crm-row flex-row items-center px-3 py-3 border-b border-slate-100 ${
                        isSelected
                          ? "bg-[#FEF2F2]/75 border-l-4 border-l-brand"
                          : "bg-transparent active:bg-slate-50"
                      }`}
                    >
                      <View className="flex-[1.5] flex-row items-center gap-2.5 pr-2">
                        <Avatar name={emp.fullName} size="sm" />
                        <View className="flex-1">
                          <Text
                            className="text-[14px] font-semibold text-slate-ink"
                            numberOfLines={1}
                          >
                            {emp.fullName}
                          </Text>
                          <Text className="text-[11.5px] text-slate-muted">
                            {emp.code}
                          </Text>
                        </View>
                      </View>
                      <Text
                        className="flex-[1.1] text-[14px] text-slate-700 pr-2"
                        numberOfLines={1}
                      >
                        {emp.roleTitle}
                      </Text>
                      <Text className="w-[95px] text-[12.5px] text-slate-600">
                        {emp.hiredDate}
                      </Text>
                      <Text className="w-[95px] text-[12.5px] text-slate-600">
                        {emp.contractType}
                      </Text>
                      <View className="w-[82px] flex-row items-center gap-1">
                        <Text className="text-[12.5px] font-medium text-slate-700">
                          Doly
                        </Text>
                        <Check size={14} color="#15803D" />
                      </View>
                      <View className="w-[84px] items-end">
                        {renderEmpStatus(emp.status)}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Detail Dossier Card */}
        <Card
          className="rounded-[12px]"
          style={isWide ? { flex: 36 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink mb-4">
            Saýlanan işgäriň şahsy işi
          </Text>

          {selectedEmployee ? (
            <View className="gap-4">
              <View className="flex-row items-center gap-3">
                <Avatar name={selectedEmployee.fullName} size="lg" accent />
                <View className="flex-1">
                  <View className="flex-row flex-wrap items-center gap-2">
                    <Text className="text-[16px] font-bold text-slate-ink">
                      {selectedEmployee.fullName}
                    </Text>
                    <View className="px-2 py-0.5 rounded-full bg-[#FEE2E2]">
                      <Text className="text-[11px] font-semibold text-brand">
                        {selectedEmployee.roleBadge}
                      </Text>
                    </View>
                  </View>
                  <Text className="text-[12px] text-slate-muted mt-0.5">
                    {selectedEmployee.code} • {selectedEmployee.status}
                  </Text>
                </View>
              </View>

              <View className="gap-2.5 pt-2 border-t border-slate-100">
                {[
                  ["Telefon", selectedEmployee.phone],
                  ["Doglan senesi", selectedEmployee.birthDate],
                  ["Pasport", selectedEmployee.passport],
                  ["Işe başlan", selectedEmployee.hiredDateLong],
                  ["Şertnama", selectedEmployee.contractNumber],
                ].map(([label, val]) => (
                  <View
                    key={label}
                    className="flex-row items-center justify-between gap-2"
                  >
                    <Text className="text-[12.5px] text-slate-muted">
                      {label}
                    </Text>
                    <Text className="text-[14px] font-semibold text-slate-ink">
                      {val}
                    </Text>
                  </View>
                ))}
              </View>

              <View className="pt-3 border-t border-slate-100 gap-2">
                <Text className="text-[14px] font-bold text-slate-ink">
                  Ýüklenen resminamalar ({selectedEmployee.documents.length})
                </Text>
                {selectedEmployee.documents.map((doc) => (
                  <Pressable
                    key={doc}
                    onPress={() => notConnected(doc)}
                    className="flex-row items-center gap-2 py-1 active:opacity-75"
                  >
                    <FileText size={14} color="#64748B" />
                    <Text className="text-[14px] text-slate-700">{doc}</Text>
                  </Pressable>
                ))}
              </View>

              <View className="gap-2.5 pt-2">
                <Button requires="hr.employees:edit"
                  label="Şahsy işi üýtget"
                  onPress={openEditModal}
                  fullWidth
                />
                <Button requires="hr.employees:export"
                  label="Şertnamany çap et (PDF)"
                  variant="secondary"
                  icon={<Printer size={15} color="#475569" />}
                  onPress={() => printDocument(`Zähmet şertnamasy: ${selectedEmployee.fullName}`, [{ facts: [["Kod", selectedEmployee.code], ["Wezipe", selectedEmployee.roleTitle], ["Şertnama belgisi", selectedEmployee.contractNumber], ["Şertnama görnüşi", selectedEmployee.contractType], ["Işe başlan senesi", selectedEmployee.hiredDateLong], ["Telefon", selectedEmployee.phone], ["Aýlyk (TMT)", selectedEmployee.baseSalaryTmt]] }])}
                  fullWidth
                />
                <Button requires="hr.leave-documents:edit"
                  label="Rugsat / Buýruk döret"
                  variant="secondary"
                  icon={<FileText size={15} color="#475569" />}
                  onPress={() => setOrderModalOpen(true)}
                  fullWidth
                />
              </View>
            </View>
          ) : (
            <EmptyState title="Işgär saýlaň" />
          )}
        </Card>
      </View>

      {/* Hire Modal */}
      <ModalSheet
        visible={hireModalOpen}
        title="Täze işgär kabul et"
        subtitle="Şahsy iş we zähmet şertnamasyny dörediň"
        onClose={() => setHireModalOpen(false)}
      >
        <View className="gap-3">
          <TextInput
            value={newName}
            onChangeText={setNewName}
            placeholder="Doly ady (Mysal: Kemal Orazow)"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <TextInput
            value={newRole}
            onChangeText={setNewRole}
            placeholder="Wezipe"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <View className="flex-row gap-3">
            <TextInput
              value={newPhone}
              onChangeText={setNewPhone}
              placeholder="Telefon"
              className="flex-1 min-w-0 px-3 py-2.5 rounded-[10px] border border-slate-border bg-white text-[14px]"
            />
            <TextInput
              value={newPassport}
              onChangeText={setNewPassport}
              placeholder="Pasport"
              className="flex-1 min-w-0 px-3 py-2.5 rounded-[10px] border border-slate-border bg-white text-[14px]"
            />
          </View>
          <TextInput
            value={newSalary}
            onChangeText={setNewSalary}
            placeholder="Esasy aýlyk (TMT)"
            keyboardType="numeric"
            accessibilityLabel="Esasy aýlyk (TMT)"
            className="px-3 py-2.5 rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <View className="flex-row flex-wrap gap-2">
            {(
              [
                ["sales", "Satyjylar"],
                ["office", "Kassa & Ofis"],
                ["delivery", "Eltip beriji / Ussa"],
              ] as [HrDepartmentKey, string][]
            ).map(([k, lbl]) => (
              <Pressable
                key={k}
                onPress={() => setNewDept(k)}
                className={`px-3 py-1.5 rounded-[8px] border ${
                  newDept === k
                    ? "bg-[#FEF2F2] border-brand"
                    : "bg-white border-slate-border"
                }`}
              >
                <Text
                  className={`text-[12px] font-medium ${
                    newDept === k ? "text-brand" : "text-slate-700"
                  }`}
                >
                  {lbl}
                </Text>
              </Pressable>
            ))}
            {(["Synag 3 aý", "Möhletsiz"] as const).map((ct) => (
              <Pressable
                key={ct}
                onPress={() => setNewContract(ct)}
                className={`px-3 py-1.5 rounded-[8px] border ${
                  newContract === ct
                    ? "bg-[#FEF2F2] border-brand"
                    : "bg-white border-slate-border"
                }`}
              >
                <Text
                  className={`text-[12px] font-medium ${
                    newContract === ct ? "text-brand" : "text-slate-700"
                  }`}
                >
                  {ct}
                </Text>
              </Pressable>
            ))}
          </View>
          <Button requires="hr.employees:edit"
            label="Kabul et we ýatda sakla"
            onPress={handleHire}
            loading={createMutation.isPending}
            fullWidth
          />
        </View>
      </ModalSheet>

      {/* Edit Dossier Modal */}
      <ModalSheet
        visible={editModalOpen}
        title="Şahsy işi üýtget"
        subtitle={selectedEmployee?.code}
        onClose={() => setEditModalOpen(false)}
      >
        <View className="gap-3">
          <TextInput
            value={editName}
            onChangeText={setEditName}
            placeholder="Doly ady"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <TextInput
            value={editRole}
            onChangeText={setEditRole}
            placeholder="Wezipe"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <View className="flex-row gap-3">
            <TextInput
              value={editPhone}
              onChangeText={setEditPhone}
              placeholder="Telefon"
              className="flex-1 min-w-0 px-3 py-2.5 rounded-[10px] border border-slate-border bg-white text-[14px]"
            />
            <TextInput
              value={editPassport}
              onChangeText={setEditPassport}
              placeholder="Pasport"
              className="flex-1 min-w-0 px-3 py-2.5 rounded-[10px] border border-slate-border bg-white text-[14px]"
            />
          </View>
          <TextInput
            value={editBirthDate}
            onChangeText={setEditBirthDate}
            placeholder="Doglan senesi"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <View className="flex-row gap-2">
            {(["Aktiw", "Synagda", "Rugsatda"] as HrEmployeeStatus[]).map(
              (st) => (
                <Pressable
                  key={st}
                  onPress={() => setEditStatus(st)}
                  className={`px-3 py-1.5 rounded-[8px] border ${
                    editStatus === st
                      ? "bg-[#FEF2F2] border-brand"
                      : "bg-white border-slate-border"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-medium ${
                      editStatus === st ? "text-brand" : "text-slate-700"
                    }`}
                  >
                    {st}
                  </Text>
                </Pressable>
              )
            )}
          </View>
          <Button requires="hr.employees:edit"
            label="Üýtgeşmeleri ýatda sakla"
            onPress={handleSaveEdit}
            loading={updateMutation.isPending}
            fullWidth
          />
        </View>
      </ModalSheet>

      {/* Create Leave / Order Modal */}
      <ModalSheet
        visible={orderModalOpen}
        title="Rugsat / Buýruk döret"
        subtitle={selectedEmployee?.fullName}
        onClose={() => setOrderModalOpen(false)}
      >
        <View className="gap-3">
          <TextInput
            value={orderType}
            onChangeText={setOrderType}
            placeholder="Buýruk görnüşi"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <View className="flex-row gap-3">
            <TextInput
              value={orderDuration}
              onChangeText={setOrderDuration}
              placeholder="Möhleti (3 gün)"
              className="flex-1 min-w-0 px-3 py-2.5 rounded-[10px] border border-slate-border bg-white text-[14px]"
            />
            <TextInput
              value={orderPeriod}
              onChangeText={setOrderPeriod}
              placeholder="Döwri"
              className="flex-1 min-w-0 px-3 py-2.5 rounded-[10px] border border-slate-border bg-white text-[14px]"
            />
          </View>
          <TextInput
            value={orderReason}
            onChangeText={setOrderReason}
            placeholder="Sebäbi"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <Button requires="hr.leave-documents:edit"
            label="Buýrugy resmileşdir"
            onPress={handleCreateOrder}
            loading={leaveOrderMutation.isPending}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
