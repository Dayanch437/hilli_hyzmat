import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import {
  CheckCircle2,
  Download,
  Gift,
  Plus,
  RefreshCw,
  UserPlus,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import { StatusTabs } from "@/components/ui/StatusTabs";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";
import {
  AttendanceRecord,
  BonusEntry,
  Directive,
  EmployeeRecord,
  SaleOrder,
} from "@/types/crm";

export function BossDirectivesView({
  directives,
  onMarkComplete,
}: {
  directives: Directive[];
  onMarkComplete: (id: string) => void;
}) {
  const [tab, setTab] = useState("all");
  const filtered =
    tab === "all"
      ? directives
      : directives.filter((d) => d.status === tab);

  return (
    <Card>
      <View className="flex-row items-center justify-between flex-wrap gap-2 mb-3">
        <View>
          <Text className="text-[20px] font-bold text-slate-ink">Görkezmeler</Text>
          <Text className="text-[13px] text-slate-muted">
            Işgärlere berlen tabşyryklaryň ýerine ýetiriliş ýagdaýy
          </Text>
        </View>
        <Badge label={`${directives.length} jemi`} variant="info" />
      </View>

      <StatusTabs
        activeKey={tab}
        onChange={setTab}
        tabs={[
          { key: "all", label: "Ählisi", count: directives.length },
          {
            key: "Garaşýar",
            label: "Garaşýar",
            count: directives.filter((d) => d.status === "Garaşýar").length,
          },
          {
            key: "Ýerine ýetirilýär",
            label: "Ýerine ýetirilýär",
            count: directives.filter((d) => d.status === "Ýerine ýetirilýär").length,
          },
          {
            key: "Tamamlandy",
            label: "Tamamlandy",
            count: directives.filter((d) => d.status === "Tamamlandy").length,
          },
        ]}
      />

      <View className="gap-3 mt-4">
        {filtered.length === 0 ? (
          <EmptyState title="Görkezme tapylmady" />
        ) : (
          filtered.map((item) => (
            <View
              key={item.id}
              className="p-4 rounded-[12px] border border-slate-border bg-slate-canvas/60 gap-2.5"
            >
              <View className="flex-row items-center justify-between flex-wrap gap-2">
                <View className="flex-row items-center gap-2">
                  <Text className="text-[14px] font-bold text-slate-ink">
                    {item.assignee}
                  </Text>
                  <Text className="text-[12px] text-slate-muted">
                    • Möhleti: {item.deadline}
                  </Text>
                </View>
                <Badge
                  label={item.status}
                  variant={
                    item.status === "Tamamlandy"
                      ? "success"
                      : item.status === "Ýerine ýetirilýär"
                      ? "warning"
                      : "danger"
                  }
                />
              </View>
              <Text className="text-[14px] text-slate-700 leading-5">
                {item.text}
              </Text>
              <View className="flex-row items-center justify-between flex-wrap gap-2 pt-1">
                <Text className="text-[12px] text-slate-muted">
                  Ugradyldy: {item.createdAt}{" "}
                  {item.sentViaWhatsApp ? "• WhatsApp bilen" : ""}
                </Text>
                {item.status !== "Tamamlandy" ? (
                  <Button
                    label="Tamamlandy belle"
                    size="sm"
                    variant="secondary"
                    icon={<CheckCircle2 size={14} color="#10B981" />}
                    onPress={() => onMarkComplete(item.id)}
                  />
                ) : null}
              </View>
            </View>
          ))
        )}
      </View>
    </Card>
  );
}

export function BossAttendanceView({ records }: { records: AttendanceRecord[] }) {
  const [filter, setFilter] = useState("all");
  const filtered =
    filter === "all" ? records : records.filter((r) => r.status === filter);

  return (
    <Card>
      <Text className="text-[20px] font-bold text-slate-ink">Gelip-gitmek</Text>
      <Text className="text-[13px] text-slate-muted mt-0.5 mb-4">
        Işgärleriň gündelik giriş-çykyş wagtlary
      </Text>

      <StatusTabs
        activeKey={filter}
        onChange={setFilter}
        tabs={[
          { key: "all", label: "Hemmesi", count: records.length },
          {
            key: "Wagtynda",
            label: "Wagtynda",
            count: records.filter((r) => r.status === "Wagtynda").length,
          },
          {
            key: "Gijikdi",
            label: "Gijikdi",
            count: records.filter((r) => r.status === "Gijikdi").length,
          },
          {
            key: "Ýok",
            label: "Ýok",
            count: records.filter((r) => r.status === "Ýok").length,
          },
        ]}
      />

      <View className="mt-4">
        {filtered.map((row) => (
          <View
            key={row.id}
            className="flex-row items-center justify-between py-3.5 border-b border-slate-100 gap-2"
          >
            <View className="flex-row items-center gap-3 flex-1">
              <Avatar name={row.employeeName} />
              <View>
                <Text className="text-[14px] font-semibold text-slate-ink">
                  {row.employeeName}
                </Text>
                <Text className="text-[12px] text-slate-muted">{row.role}</Text>
              </View>
            </View>
            <View className="items-end mr-3">
              <Text className="text-[13px] font-semibold text-slate-ink">
                {row.checkIn} {row.checkOut ? `→ ${row.checkOut}` : ""}
              </Text>
              <Text className="text-[11px] text-slate-muted">
                {row.workHours || "Işde"}
              </Text>
            </View>
            <Badge
              label={row.status}
              variant={
                row.status === "Wagtynda"
                  ? "success"
                  : row.status === "Gijikdi"
                  ? "danger"
                  : "neutral"
              }
            />
          </View>
        ))}
      </View>
    </Card>
  );
}

export function BossEmployeesView({
  employees,
  onAddEmployee,
  onToggleActive,
}: {
  employees: EmployeeRecord[];
  onAddEmployee: (emp: EmployeeRecord) => void;
  onToggleActive: (id: string) => void;
}) {
  const showToast = useUiStore((s) => s.showToast);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState("Satyjy");
  const [phone, setPhone] = useState("+993 65 ");
  const [salary, setSalary] = useState("4500");

  const handleSave = () => {
    if (name.trim().length < 2) {
      showToast("Işgäriň adyny giriziň", "error");
      return;
    }
    onAddEmployee({
      id: `emp-${Date.now()}`,
      name: name.trim(),
      role,
      phone: phone.trim(),
      salaryTmt: Number(salary) || 4000,
      bonusTmt: 0,
      active: true,
      attendanceRate: 100,
    });
    setName("");
    setModalOpen(false);
    showToast("Täze işgär üstünlikli goşuldy", "success");
  };

  return (
    <Card>
      <View className="flex-row items-center justify-between flex-wrap gap-3 mb-4">
        <View>
          <Text className="text-[20px] font-bold text-slate-ink">
            Işgärler & Dolandyryş
          </Text>
          <Text className="text-[13px] text-slate-muted">
            Saýlan Mebel işgärleriniň sanawy we aýlyk şertleri
          </Text>
        </View>
        <Button
          label="Täze işgär goş"
          icon={<UserPlus size={16} color="#FFFFFF" />}
          onPress={() => setModalOpen(true)}
          size="sm"
        />
      </View>

      <View className="gap-3">
        {employees.map((emp) => (
          <View
            key={emp.id}
            className="p-3.5 rounded-[12px] border border-slate-border flex-row items-center justify-between flex-wrap gap-3"
          >
            <View className="flex-row items-center gap-3 min-w-[200px] flex-1">
              <Avatar name={emp.name} accent={emp.active} />
              <View>
                <Text className="text-[14px] font-bold text-slate-ink">
                  {emp.name}
                </Text>
                <Text className="text-[12px] text-slate-muted">
                  {emp.role} • {emp.phone}
                </Text>
              </View>
            </View>
            <View className="flex-row items-center gap-4 flex-wrap">
              <View>
                <Text className="text-[11px] text-slate-muted">Aýlyk + Bonus</Text>
                <Text className="text-[13px] font-semibold text-slate-ink">
                  {formatTmt(emp.salaryTmt)} (+{formatTmt(emp.bonusTmt)})
                </Text>
              </View>
              <Pressable onPress={() => onToggleActive(emp.id)}>
                <Badge
                  label={emp.active ? "Aktiw" : "Rugsatda"}
                  variant={emp.active ? "success" : "neutral"}
                  dot
                />
              </Pressable>
            </View>
          </View>
        ))}
      </View>

      <ModalSheet
        visible={modalOpen}
        title="Täze işgär goşmak"
        subtitle="Işgär maglumatlaryny giriziň"
        onClose={() => setModalOpen(false)}
      >
        <View className="gap-3.5">
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Ady we familiýasy
            </Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Mysal: Aman B."
              className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink"
            />
          </View>
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Wezipesi
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {["Satyjy", "Kassir", "Buhgalter", "Eltip beriji / Ussa"].map(
                (r) => (
                  <Pressable
                    key={r}
                    onPress={() => setRole(r)}
                    className={`px-3 py-1.5 rounded-[8px] border ${
                      role === r
                        ? "bg-brand-light border-brand"
                        : "bg-white border-slate-border"
                    }`}
                  >
                    <Text
                      className={`text-[12px] font-medium ${
                        role === r ? "text-brand" : "text-slate-ink"
                      }`}
                    >
                      {r}
                    </Text>
                  </Pressable>
                )
              )}
            </View>
          </View>
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Telefon belgisi
            </Text>
            <TextInput
              value={phone}
              onChangeText={setPhone}
              className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink"
            />
          </View>
          <View>
            <Text className="text-[12px] font-medium text-slate-600 mb-1">
              Esasy aýlyk (TMT)
            </Text>
            <TextInput
              value={salary}
              onChangeText={setSalary}
              keyboardType="numeric"
              className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink"
            />
          </View>
          <Button label="Işgäri ýatda sakla" onPress={handleSave} fullWidth />
        </View>
      </ModalSheet>
    </Card>
  );
}

export function BossSalesArchiveView({ orders }: { orders: SaleOrder[] }) {
  const showToast = useUiStore((s) => s.showToast);

  return (
    <Card>
      <View className="flex-row items-center justify-between flex-wrap gap-3 mb-4">
        <View>
          <Text className="text-[20px] font-bold text-slate-ink">
            Satuw & Arhiw (Logo Tiger)
          </Text>
          <Text className="text-[13px] text-slate-muted">
            Ähli tassyklanan satuwlar we çek arhiwi
          </Text>
        </View>
        <Button
          label="Logo Tiger sinhr. et"
          variant="secondary"
          size="sm"
          icon={<RefreshCw size={15} color="#1E293B" />}
          onPress={() =>
            showToast("Logo Tiger bilen 100% sinhronizasiýa tamamlandy", "success")
          }
        />
      </View>

      <View className="gap-2.5">
        {orders.map((order) => (
          <View
            key={order.id}
            className="p-3.5 rounded-[10px] border border-slate-border flex-row items-center justify-between flex-wrap gap-3"
          >
            <View className="flex-1 min-w-[200px]">
              <Text className="text-[14px] font-bold text-slate-ink">
                {order.code} • {order.productName}
              </Text>
              <Text className="text-[12px] text-slate-muted mt-0.5">
                Müşderi: {order.customerName} • Satyjy: {order.sellerName} •{" "}
                {order.createdAt}
              </Text>
            </View>
            <View className="flex-row items-center gap-3">
              <Text className="text-[14px] font-bold text-slate-ink">
                {formatTmt(order.amountTmt)}
              </Text>
              <Badge
                label={order.logoTigerSynced ? "Logo Tiger ✓" : "Garaşylýar"}
                variant={order.logoTigerSynced ? "success" : "warning"}
              />
            </View>
          </View>
        ))}
      </View>
    </Card>
  );
}

export function BossBonusesView({
  bonuses,
  onAddBonus,
}: {
  bonuses: BonusEntry[];
  onAddBonus: (entry: BonusEntry) => void;
}) {
  const showToast = useUiStore((s) => s.showToast);
  const [open, setOpen] = useState(false);
  const [empName, setEmpName] = useState("Merdan K.");
  const [reason, setReason] = useState("Meýilnama artykmaç ýerine ýetirildi");
  const [amount, setAmount] = useState("300");

  return (
    <Card>
      <View className="flex-row items-center justify-between flex-wrap gap-3 mb-4">
        <View>
          <Text className="text-[20px] font-bold text-slate-ink">Bonuslar</Text>
          <Text className="text-[13px] text-slate-muted">
            Işgärleriň gazanan satuw we gurnama bonuslary
          </Text>
        </View>
        <Button
          label="Bonus belle"
          size="sm"
          icon={<Plus size={15} color="#FFFFFF" />}
          onPress={() => setOpen(true)}
        />
      </View>

      <View className="gap-3">
        {bonuses.map((b) => (
          <View
            key={b.id}
            className="p-3.5 rounded-[10px] border border-slate-border flex-row items-center justify-between flex-wrap gap-3"
          >
            <View className="flex-row items-center gap-3 flex-1 min-w-[200px]">
              <View className="w-10 h-10 rounded-[10px] bg-brand-light items-center justify-center">
                <Gift size={18} color="#991B1B" />
              </View>
              <View className="flex-1">
                <Text className="text-[14px] font-bold text-slate-ink">
                  {b.employeeName} ({b.role})
                </Text>
                <Text className="text-[12px] text-slate-muted">{b.reason}</Text>
              </View>
            </View>
            <View className="flex-row items-center gap-3">
              <Text className="text-[15px] font-bold text-status-success">
                +{formatTmt(b.amountTmt)}
              </Text>
              <Badge
                label={b.status}
                variant={b.status === "Tölenen" ? "success" : "warning"}
              />
            </View>
          </View>
        ))}
      </View>

      <ModalSheet
        visible={open}
        title="Täze bonus bellemek"
        onClose={() => setOpen(false)}
      >
        <View className="gap-3.5">
          <TextInput
            value={empName}
            onChangeText={setEmpName}
            placeholder="Işgäriň ady"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink"
          />
          <TextInput
            value={reason}
            onChangeText={setReason}
            placeholder="Bonus sebäbi"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink"
          />
          <TextInput
            value={amount}
            onChangeText={setAmount}
            keyboardType="numeric"
            placeholder="Mukdary (TMT)"
            className="border border-slate-border rounded-[10px] px-3 h-11 text-[14px] text-slate-ink"
          />
          <Button
            label="Bonusu tassykla"
            onPress={() => {
              onAddBonus({
                id: `bon-${Date.now()}`,
                employeeName: empName,
                role: "Işgär",
                reason,
                amountTmt: Number(amount) || 200,
                date: "19.12.2026",
                status: "Hasaplandy",
              });
              setOpen(false);
              showToast(`${empName} üçin bonus goşuldy`, "success");
            }}
            fullWidth
          />
        </View>
      </ModalSheet>
    </Card>
  );
}

export function BossMonthlyReportView() {
  const showToast = useUiStore((s) => s.showToast);
  const summaryRows = [
    { label: "Jemi aýlyk satuw (Dekabr)", value: "1 142 000 TMT", highlight: true },
    { label: "Nagt tölegler", value: "684 500 TMT" },
    { label: "Karta we onlaýn tölegler", value: "457 500 TMT" },
    { label: "Işgärleriň aýlyk + bonuslary", value: "31 350 TMT" },
    { label: "Arassa girdeji (Çaklama)", value: "348 200 TMT", highlight: true },
  ];

  return (
    <Card>
      <View className="flex-row items-center justify-between flex-wrap gap-3 mb-5">
        <View>
          <Text className="text-[20px] font-bold text-slate-ink">
            Aýlyk Atçot (Dekabr 2026)
          </Text>
          <Text className="text-[13px] text-slate-muted">
            Logo Tiger we Saýlan CRM jemleýji maliýe hasabaty
          </Text>
        </View>
        <Button
          label="PDF / Excel ýükle"
          variant="primary"
          size="sm"
          icon={<Download size={15} color="#FFFFFF" />}
          onPress={() =>
            showToast("Dekabr 2026 Aýlyk Atçot faýly taýýarlandy", "success")
          }
        />
      </View>

      <View className="gap-2.5">
        {summaryRows.map((row) => (
          <View
            key={row.label}
            className={`p-4 rounded-[10px] border flex-row items-center justify-between ${
              row.highlight
                ? "bg-brand-light/45 border-brand-soft"
                : "bg-slate-canvas border-slate-border"
            }`}
          >
            <Text className="text-[14px] font-medium text-slate-ink">
              {row.label}
            </Text>
            <Text
              className={`text-[16px] font-bold ${
                row.highlight ? "text-brand" : "text-slate-ink"
              }`}
            >
              {row.value}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}
