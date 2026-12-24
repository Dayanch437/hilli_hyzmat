import React, { useState } from "react";
import {
  AlertTriangle,
  Box,
  Briefcase,
  Check,
  CheckCircle2,
  FileText,
  Fuel,
  Gauge,
  Info,
  Plus,
  Truck,
} from "lucide-react-native";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useConfirmDeliveryToolsMutation,
  useDeliveryVehicleToolsQuery,
  useReportVehicleIssueMutation,
} from "@/hooks/useCrmQueries";
import { useUiStore } from "@/store/uiStore";

function ToyotaHiAceThumb() {
  return (
    <View className="w-[74px] h-[48px] rounded-[8px] bg-[#E2E8F0] border border-slate-border overflow-hidden items-center justify-center">
      <Svg width="74" height="48" viewBox="0 0 74 48">
        <Rect x="0" y="0" width="74" height="34" fill="#E2E8F0" />
        <Rect x="0" y="34" width="74" height="14" fill="#CBD5E1" />
        {/* White Toyota HiAce silhouette */}
        <Path
          d="M 10 34 L 10 18 Q 10 14 15 14 L 50 14 Q 56 14 60 20 L 64 25 L 64 34 Z"
          fill="#FFFFFF"
          stroke="#475569"
          strokeWidth="1.5"
        />
        {/* Windshield & side window */}
        <Path d="M 46 16 L 56 16 L 61 23 L 46 23 Z" fill="#334155" />
        <Rect x="15" y="17" width="27" height="6" rx="1" fill="#64748B" />
        {/* Grille & wheels */}
        <Rect x="58" y="27" width="5" height="3" rx="0.5" fill="#1E293B" />
        <Circle cx="21" cy="34" r="5" fill="#1E293B" />
        <Circle cx="21" cy="34" r="2" fill="#CBD5E1" />
        <Circle cx="53" cy="34" r="5" fill="#1E293B" />
        <Circle cx="53" cy="34" r="2" fill="#CBD5E1" />
      </Svg>
    </View>
  );
}

export function DeliveryVehicleToolsView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1080;

  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading } = useDeliveryVehicleToolsQuery();
  const reportIssueMutation = useReportVehicleIssueMutation();
  const confirmToolsMutation = useConfirmDeliveryToolsMutation();

  const [issueModalCategory, setIssueModalCategory] = useState<
    "vehicle" | "tools" | null
  >(null);
  const [issueTitle, setIssueTitle] = useState("");
  const [issueDesc, setIssueDesc] = useState("");
  const [docsModalOpen, setDocsModalOpen] = useState(false);

  const handleConfirmTools = async () => {
    try {
      const res = await confirmToolsMutation.mutateAsync();
      showToast(res.message, "success");
    } catch {
      showToast("Gurallary tassyklamakda näsazlyk ýüze çykdy", "error");
    }
  };

  const handleSubmitIssue = async () => {
    if (!issueModalCategory) return;
    if (!issueTitle.trim()) {
      showToast("Mesele ýa-da sargyt adyny giriziň", "error");
      return;
    }
    try {
      const res = await reportIssueMutation.mutateAsync({
        category: issueModalCategory,
        title: issueTitle.trim(),
        description: issueDesc.trim(),
      });
      setIssueModalCategory(null);
      setIssueTitle("");
      setIssueDesc("");
      showToast(res.message, "success");
    } catch {
      showToast("Hasabaty ugratmakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (isLoading || !data) {
    return (
      <View className="py-12">
        <LoadingState label="Ulag we gurallar maglumaty ýüklenýär..." />
      </View>
    );
  }

  return (
    <View className="gap-5">
      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Birikdirilen ulag
            </Text>
            <Truck size={18} color="#475569" />
          </View>
          <Text className="text-[25px] font-bold text-slate-ink mt-2 tracking-tight">
            {data.kpi.vehicleName}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {data.kpi.vehicleSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Ýangyç derejesi
            </Text>
            <Fuel size={18} color="#475569" />
          </View>
          <Text className="text-[25px] font-bold text-slate-ink mt-2 tracking-tight">
            {data.kpi.fuelLevel}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {data.kpi.fuelSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Geçilen ýol (Şu gün)
            </Text>
            <Gauge size={18} color="#475569" />
          </View>
          <Text className="text-[25px] font-bold text-slate-ink mt-2 tracking-tight">
            {data.kpi.todayDistance}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {data.kpi.odometerSub}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[215px] rounded-[12px]">
          <View className="flex-row items-start justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-ink flex-1">
              Gurallaryň ýagdaýy
            </Text>
            <Briefcase size={18} color="#475569" />
          </View>
          <Text className="text-[25px] font-bold text-slate-ink mt-2 tracking-tight">
            {data.kpi.toolsStatus}
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {data.kpi.toolsSub}
          </Text>
        </Card>
      </View>

      {/* Split View: Left 48% / Right 52% */}
      <View
        className="gap-5"
        style={{ flexDirection: isWide ? "row" : "column" }}
      >
        {/* Left Card (48%): Vehicle Technical Condition */}
        <Card
          className="rounded-[12px] justify-between"
          style={isWide ? { flex: 48 } : undefined}
        >
          <View className="gap-4">
            <Text className="text-[17px] font-bold text-slate-ink">
              {data.vehicleTitle}
            </Text>

            {/* Vehicle Header Banner */}
            <View className="flex-row items-center gap-3.5 bg-[#F8FAFC] border border-slate-border rounded-[12px] p-3">
              <ToyotaHiAceThumb />
              <Text className="text-[15px] font-bold text-slate-ink flex-1">
                {data.vehicleModelLabel}
              </Text>
            </View>

            {/* Specs Key-Value Table */}
            <View className="rounded-[12px] border border-slate-border bg-white overflow-hidden">
              {data.specs.map((spec, idx) => (
                <View
                  key={spec.label}
                  className={`flex-row items-center justify-between px-3.5 py-2.5 gap-3 ${
                    idx < data.specs.length - 1
                      ? "border-b border-slate-100"
                      : ""
                  }`}
                >
                  <Text className="text-[13px] text-slate-muted">
                    {spec.label}
                  </Text>
                  <Text className="text-[13px] font-semibold text-slate-ink text-right flex-1">
                    {spec.value}
                  </Text>
                </View>
              ))}
            </View>

            {/* Daily Vehicle Inspection Checklist */}
            <View className="gap-2.5">
              <Text className="text-[14.5px] font-bold text-slate-ink">
                Gündelik ulag barlagy (Check-list)
              </Text>
              <View className="gap-2">
                {data.checklist.map((item) => (
                  <View
                    key={item.id}
                    className="flex-row items-center gap-2.5"
                  >
                    <CheckCircle2 size={16} color="#10B981" />
                    <Text className="text-[13px] text-slate-ink flex-1">
                      {item.title}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>

          {/* Footer Buttons */}
          <View className="flex-row flex-wrap gap-2.5 pt-5">
            <Pressable
              onPress={() => setIssueModalCategory("vehicle")}
              className="flex-1 min-w-[205px] min-h-[40px] px-3 py-2 rounded-[9px] border border-brand bg-white flex-row items-center justify-center gap-1.5 active:bg-[#FEF2F2]"
            >
              <Plus size={14} color="#991B1B" />
              <Text
                className="text-[12.5px] font-semibold text-brand"
                numberOfLines={1}
              >
                Ulag barada hasabat / Problem bar
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setDocsModalOpen(true)}
              className="flex-1 min-w-[175px] min-h-[40px] px-3 py-2 rounded-[9px] border border-slate-border bg-white items-center justify-center active:bg-slate-50"
            >
              <Text
                className="text-[12.5px] font-medium text-slate-ink"
                numberOfLines={1}
              >
                Teh-pasport & Resminamalar
              </Text>
            </Pressable>
          </View>
        </Card>

        {/* Right Card (52%): Installation Tools List */}
        <Card
          className="rounded-[12px] justify-between"
          style={isWide ? { flex: 52 } : undefined}
        >
          <View className="gap-4">
            <Text className="text-[17px] font-bold text-slate-ink">
              {data.toolBagTitle}
            </Text>

            {/* Sub-header */}
            <View className="flex-row items-center justify-between flex-wrap gap-2">
              <Text className="text-[14px] font-semibold text-slate-ink">
                {data.toolKitSub}
              </Text>
              <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
                <Text className="text-[11.5px] font-semibold text-[#15803D]">
                  {data.confirmedBadge}
                </Text>
              </View>
            </View>

            {/* Tools Table */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View
                className="rounded-[12px] border border-slate-border bg-white overflow-hidden"
                style={{ minWidth: 500, width: "100%" }}
              >
                {/* Header */}
                <View className="flex-row items-center bg-[#F8FAFC] border-b border-slate-border px-3.5 py-2.5">
                  <Text className="flex-[2.2] text-[12px] font-semibold text-slate-ink pr-2">
                    Gural / Enjam
                  </Text>
                  <Text className="w-[82px] text-[12px] font-semibold text-slate-ink">
                    Mukdar
                  </Text>
                  <Text className="w-[74px] text-[12px] font-semibold text-slate-ink">
                    Ýagdaýy
                  </Text>
                  <Text className="w-[62px] text-[12px] font-semibold text-slate-ink">
                    Bellik
                  </Text>
                </View>

                {/* Rows */}
                {data.tools.map((tool, idx) => (
                  <View
                    key={tool.id}
                    className={`flex-row items-center px-3.5 py-2.5 ${
                      idx < data.tools.length - 1
                        ? "border-b border-slate-100"
                        : ""
                    }`}
                  >
                    <Text
                      className="flex-[2.2] text-[13px] font-medium text-slate-ink pr-2"
                      numberOfLines={1}
                    >
                      {tool.name}
                    </Text>
                    <Text className="w-[82px] text-[12.5px] text-slate-600">
                      {tool.qty}
                    </Text>
                    <View className="w-[74px] flex-row items-center gap-1">
                      <Check size={13} color="#15803D" strokeWidth={2.5} />
                      <Text className="text-[12.5px] font-medium text-slate-ink">
                        {tool.status}
                      </Text>
                    </View>
                    <Text className="w-[62px] text-[12.5px] text-slate-600">
                      {tool.note}
                    </Text>
                  </View>
                ))}
              </View>
            </ScrollView>

            {/* Info Note Box */}
            <View className="flex-row items-start gap-2.5 bg-[#F8FAFC] border border-slate-border rounded-[10px] p-3">
              <Info size={16} color="#64748B" style={{ marginTop: 1 }} />
              <Text className="text-[12.5px] text-slate-600 flex-1 leading-[18px]">
                {data.confirmedNote}
              </Text>
            </View>
          </View>

          {/* Footer Buttons */}
          <View className="flex-row flex-wrap gap-2.5 pt-5">
            <Pressable
              onPress={handleConfirmTools}
              disabled={confirmToolsMutation.isPending}
              className={`flex-1 min-w-[175px] min-h-[40px] px-4 py-2 rounded-[9px] bg-brand flex-row items-center justify-center gap-2 ${
                confirmToolsMutation.isPending
                  ? "opacity-60"
                  : "active:opacity-90"
              }`}
            >
              <Box size={15} color="#FFFFFF" />
              <Text className="text-[13px] font-semibold text-white">
                {confirmToolsMutation.isPending
                  ? "Tassyklanýar..."
                  : "Gurallary tassykla"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setIssueModalCategory("tools")}
              className="flex-1 min-w-[215px] min-h-[40px] px-3.5 py-2 rounded-[9px] border border-slate-border bg-white flex-row items-center justify-center gap-1.5 active:bg-slate-50"
            >
              <AlertTriangle size={14} color="#475569" />
              <Text
                className="text-[12.5px] font-medium text-slate-ink"
                numberOfLines={1}
              >
                Gurallarda kemçilik bar / Sargyt
              </Text>
            </Pressable>
          </View>
        </Card>
      </View>

      {/* Report Issue / Tool Shortage Modal */}
      <ModalSheet
        visible={Boolean(issueModalCategory)}
        title={
          issueModalCategory === "tools"
            ? "Gurallarda kemçilik / Täze sargyt"
            : "Ulag barada tehniki hasabat"
        }
        subtitle={
          issueModalCategory === "tools"
            ? "Ussa sumkasy #4 • Başlyga we ammara habar ugradylar"
            : "Toyota HiAce (10-AG-345)"
        }
        onClose={() => setIssueModalCategory(null)}
      >
        <View className="gap-4 py-1">
          <View className="gap-1.5">
            <Text className="text-[12.5px] font-medium text-slate-ink">
              {issueModalCategory === "tools"
                ? "Gural ýa-da material ady"
                : "Meseläniň ady"}
            </Text>
            <TextInput
              value={issueTitle}
              onChangeText={setIssueTitle}
              placeholder={
                issueModalCategory === "tools"
                  ? "Mysal: DeWalt batareýa ýa-da 6x50 şuruplar"
                  : "Mysal: Motor ýagyny çalyşmak / Teker basyşy"
              }
              placeholderTextColor="#94A3B8"
              className="border border-slate-border rounded-[10px] px-3 py-2.5 text-[13.5px] text-slate-ink bg-[#F8FAFC]"
            />
          </View>

          <View className="gap-1.5">
            <Text className="text-[12.5px] font-medium text-slate-ink">
              Giňişleýin düşündiriş
            </Text>
            <TextInput
              value={issueDesc}
              onChangeText={setIssueDesc}
              placeholder="Goşmaça maglumat ýazyň..."
              placeholderTextColor="#94A3B8"
              multiline
              numberOfLines={3}
              textAlignVertical="top"
              className="border border-slate-border rounded-[10px] p-3 text-[13.5px] text-slate-ink bg-[#F8FAFC] min-h-[84px]"
            />
          </View>

          <Button
            label="Hasabaty ugrat"
            loading={reportIssueMutation.isPending}
            onPress={handleSubmitIssue}
            fullWidth
          />
        </View>
      </ModalSheet>

      {/* Vehicle Documents Modal */}
      <ModalSheet
        visible={docsModalOpen}
        title="Teh-pasport & Resminamalar"
        subtitle="Toyota HiAce Van (10-AG-345)"
        onClose={() => setDocsModalOpen(false)}
      >
        <View className="gap-3 py-1">
          {[
            {
              title: "Ulag teh-pasporty (TM-AG-448219)",
              meta: "Eýesi: «Saýlan Mebel» HJ • Aktiw",
            },
            {
              title: "Tehniki gözegçilik şahadatnamasy",
              meta: "Geçen • Möhleti: 24.08.2027",
            },
            {
              title: "Ätiýaçlandyryş polisi (OSAGO)",
              meta: "Aktiw • Möhleti: 15.11.2027",
            },
          ].map((doc) => (
            <View
              key={doc.title}
              className="flex-row items-center gap-3 p-3.5 rounded-[10px] bg-[#F8FAFC] border border-slate-border"
            >
              <FileText size={18} color="#991B1B" />
              <View className="flex-1">
                <Text className="text-[13.5px] font-semibold text-slate-ink">
                  {doc.title}
                </Text>
                <Text className="text-[12px] text-slate-muted mt-0.5">
                  {doc.meta}
                </Text>
              </View>
            </View>
          ))}
          <Button
            label="Ýap"
            variant="secondary"
            onPress={() => setDocsModalOpen(false)}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
