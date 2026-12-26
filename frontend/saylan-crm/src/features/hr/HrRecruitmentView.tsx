import React, { useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  Briefcase,
  CalendarClock,
  Check,
  ChevronDown,
  Download,
  Paperclip,
  Plus,
  Search,
  UserPlus,
  Users,
} from "lucide-react-native";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/DataState";
import { ModalSheet } from "@/components/ui/ModalSheet";
import {
  useActionHrCandidateMutation,
  useCreateHrCandidateMutation,
  useCreateHrVacancyMutation,
  useHrRecruitmentQuery,
} from "@/hooks/useHrQueries";
import { apiErrorText, exportCsv, openWhatsApp, notConnected } from "@/lib/fileActions";
import { useUiStore } from "@/store/uiStore";
import { HrCandidate, HrCandidateStatus } from "@/types/crm";

type CandidateTab = "all" | "new" | "interview" | "hired";

function renderCandidateBadge(status: HrCandidateStatus) {
  if (status === "Söhbetdeşlik") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DBEAFE]">
        <Text className="text-[11.5px] font-semibold text-[#1D4ED8]">
          Söhbetdeşlik
        </Text>
      </View>
    );
  }
  if (status === "Täze") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#FEF3C7]">
        <Text className="text-[11.5px] font-semibold text-[#B45309]">Täze</Text>
      </View>
    );
  }
  if (status === "Kabul edildi") {
    return (
      <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
        <Text className="text-[11.5px] font-semibold text-[#15803D]">
          Kabul edildi
        </Text>
      </View>
    );
  }
  return (
    <View className="px-2.5 py-1 rounded-[6px] bg-[#FEE2E2]">
      <Text className="text-[11.5px] font-semibold text-brand">Ret edildi</Text>
    </View>
  );
}

export function HrRecruitmentView() {
  const { width } = useWindowDimensions();
  const isWide = width >= 1024;

  const globalSearch = useUiStore((s) => s.searchQuery);
  const showToast = useUiStore((s) => s.showToast);

  const { data, isLoading, refetch } = useHrRecruitmentQuery();
  const createVacancyMutation = useCreateHrVacancyMutation();
  const createCandidateMutation = useCreateHrCandidateMutation();
  const candidateActionMutation = useActionHrCandidateMutation();

  const [candModalOpen, setCandModalOpen] = useState(false);
  const [candName, setCandName] = useState("");
  const [candPhone, setCandPhone] = useState("+993 65 ");
  const [candVacancyId, setCandVacancyId] = useState("");
  const [hiredPasswordInfo, setHiredPasswordInfo] = useState<{
    fullName: string;
    temporaryPassword: string | null;
  } | null>(null);

  const [activeTab, setActiveTab] = useState<CandidateTab>("all");
  const [localSearch, setLocalSearch] = useState("");
  const [vacancyFilter, setVacancyFilter] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string>("hr-cand-1");

  const [vacancyModalOpen, setVacancyModalOpen] = useState(false);
  const [interviewModalOpen, setInterviewModalOpen] = useState(false);

  const [vacTitle, setVacTitle] = useState("");
  const [vacSalary, setVacSalary] = useState("4 000 TMT + Bonus");
  const [interviewTime, setInterviewTime] = useState("");

  const candidates = data?.candidates ?? [];
  const vacancies = data?.vacancies ?? [];
  const kpi = data?.kpi;

  const effectiveSearch = (localSearch || globalSearch).trim().toLowerCase();

  const filteredCandidates = useMemo(() => {
    return candidates.filter((c) => {
      if (activeTab === "new" && c.status !== "Täze") return false;
      if (activeTab === "interview" && c.status !== "Söhbetdeşlik") return false;
      if (activeTab === "hired" && c.status !== "Kabul edildi") return false;
      if (vacancyFilter !== "all" && c.vacancyId !== vacancyFilter) return false;
      if (!effectiveSearch) return true;
      return (
        c.fullName.toLowerCase().includes(effectiveSearch) ||
        c.vacancyTitle.toLowerCase().includes(effectiveSearch) ||
        c.phone.toLowerCase().includes(effectiveSearch)
      );
    });
  }, [candidates, activeTab, vacancyFilter, effectiveSearch]);

  const selectedCandidate: HrCandidate | null = useMemo(() => {
    return (
      candidates.find((c) => c.id === selectedId) ||
      filteredCandidates[0] ||
      candidates[0] ||
      null
    );
  }, [candidates, filteredCandidates, selectedId]);

  const handleCandidateAction = async (
    action: "hire" | "interview" | "reject",
    customTime?: string
  ) => {
    if (!selectedCandidate) return;
    try {
      const res = await candidateActionMutation.mutateAsync({
        id: selectedCandidate.id,
        action,
        interviewAt: customTime,
      });
      if (action === "interview") setInterviewModalOpen(false);
      if (action === "hire") {
        setHiredPasswordInfo({
          fullName: selectedCandidate.fullName,
          temporaryPassword: res.temporaryPassword ?? null,
        });
      }
      showToast(res.message, action === "reject" ? "info" : "success");
    } catch (err) {
      showToast(
        apiErrorText(err, "Kandidat statusyny täzelemekde näsazlyk ýüze çykdy"),
        "error"
      );
    }
  };

  const handleCreateVacancy = async () => {
    if (!vacTitle.trim()) {
      showToast("Wakansiýa adyny giriziň", "error");
      return;
    }
    try {
      const res = await createVacancyMutation.mutateAsync({
        title: vacTitle,
        salaryLabel: vacSalary,
      });
      setVacancyModalOpen(false);
      setVacTitle("");
      showToast(res.message, "success");
    } catch {
      showToast("Wakansiýa açmakda näsazlyk ýüze çykdy", "error");
    }
  };

  if (!data && !isLoading) {
    return <ErrorState onRetry={() => refetch()} />;
  }

  if (isLoading || !data || !kpi) {
    return (
      <View className="py-12">
        <LoadingState label="Işe almak we wakansiýalar ýüklenýär..." />
      </View>
    );
  }

  const tabs: { key: CandidateTab; label: string; count: number }[] = [
    { key: "all", label: "Ähli kandidatlar", count: candidates.length },
    {
      key: "new",
      label: "Täze",
      count: candidates.filter((c) => c.status === "Täze").length,
    },
    {
      key: "interview",
      label: "Söhbetdeşlik",
      count: candidates.filter((c) => c.status === "Söhbetdeşlik").length,
    },
    {
      key: "hired",
      label: "Kabul edilen",
      count: candidates.filter((c) => c.status === "Kabul edildi").length,
    },
  ];

  return (
    <View className="gap-3 lg:gap-4">
      {/* Header */}
      <View className="flex-row flex-wrap items-end justify-between gap-3">
        <View className="gap-1 flex-1 min-w-[260px]">
          <View className="flex-row items-center gap-1.5">
            <Text className="text-[12px] text-slate-muted">Esasy</Text>
            <Text className="text-[12px] text-slate-400">›</Text>
            <Text className="text-[12px] font-medium text-slate-600">
              Işe almak (Wakansiýa)
            </Text>
          </View>
          <Text className="text-[20px] font-bold text-slate-ink tracking-tight">
            Işe Almak we Wakansiýalar (HR)
          </Text>
          <Text className="text-[14px] text-slate-muted">
            Açyk wezipeler, kandidatlar bazasy, söhbetdeşlik tertibi we täze
            işgärleri işe kabul etmek.
          </Text>
        </View>
        <View className="flex-row flex-wrap items-center gap-2.5">
          <Button requires="hr.recruitment:export"
            label="Kandidatlary ýükle (Excel)"
            variant="secondary"
            size="sm"
            icon={<Download size={15} color="#475569" />}
            onPress={() => exportCsv("kandidatlar", ["Ady","Telefon","Wakansiýa","Tejribe","Şäher","Senesi","Status"], filteredCandidates.map((r) => [r.fullName, r.phone, r.vacancyTitle, r.experience, r.city, r.appliedDate, r.status]))}
          />
          <Button requires="hr.recruitment:edit"
            label="Kandidat goş"
            variant="secondary"
            size="sm"
            icon={<UserPlus size={15} color="#0F172A" />}
            onPress={() => {
              setCandVacancyId(data?.vacancies?.[0]?.id ?? "");
              setCandModalOpen(true);
            }}
          />
          <Button requires="hr.recruitment:edit"
            label="Täze wakansiýa aç"
            size="sm"
            icon={<Plus size={15} color="#FFFFFF" />}
            onPress={() => setVacancyModalOpen(true)}
          />
        </View>
      </View>

      {/* 4 KPI Cards */}
      <View className="crm-grid crm-kpi flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Briefcase size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Açyk wakansiýalar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.openVacancies} wezipe
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.vacancySummary}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <Users size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Jemi kandidatlar
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.totalCandidates} kandidat
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu hepde +{kpi.newThisWeek} täze rezýume
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <CalendarClock size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Söhbetdeşlik (Şu hepde)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.interviewsThisWeek} duşuşyk
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.interviewScheduleNote}
          </Text>
        </Card>

        <Card className="flex-1 min-w-[210px] rounded-[12px]">
          <View className="flex-row items-center gap-2">
            <UserPlus size={16} color="#991B1B" />
            <Text className="text-[14px] font-medium text-slate-600">
              Kabul edilenler (Dekabr)
            </Text>
          </View>
          <Text className="text-[22px] sm:text-[18px] xl:text-[22px] font-bold text-slate-ink mt-2">
            {kpi.hiredThisMonth} işgär
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            {kpi.hiredHighlight}
          </Text>
        </Card>
      </View>

      {/* Main Split: 64% / 36% */}
      <View
        className="crm-grid crm-split gap-3 lg:gap-4"
        style={{ flexDirection: isWide ? "row" : "column" }}
      >
        {/* Left Candidates Table */}
        <Card
          className="rounded-[12px]"
          style={isWide ? { flex: 64 } : undefined}
        >
          <Text className="text-[16px] font-bold text-slate-ink mb-3">
            Kandidatlar we Rezýumeler Sanawy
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

          <View className="flex-row flex-wrap items-center gap-2.5 mb-3">
            <View className="flex-1 min-w-[200px] flex-row items-center gap-2 px-3 py-2 rounded-[10px] border border-slate-border bg-white">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={localSearch}
                onChangeText={setLocalSearch}
                placeholder="Kandidat ady, wezipe ýa-da telefon boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 min-w-0 text-[14px] text-slate-ink"
              />
            </View>
            <Pressable
              onPress={() => {
                const ids = ["all", ...vacancies.map((v) => v.id)];
                const nextIdx = (ids.indexOf(vacancyFilter) + 1) % ids.length;
                setVacancyFilter(ids[nextIdx]);
              }}
              className="flex-row items-center gap-1.5 px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white active:bg-slate-50"
            >
              <Text className="text-[12.5px] font-medium text-slate-700">
                {vacancyFilter === "all"
                  ? "Ähli wakansiýalar"
                  : vacancies.find((v) => v.id === vacancyFilter)?.title ||
                    "Ähli wakansiýalar"}
              </Text>
              <ChevronDown size={14} color="#64748B" />
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={{ minWidth: 640, width: "100%" }}>
              <View className="flex-row items-center bg-[#F8FAFC] border-y border-slate-border px-3 py-2.5">
                <Text className="flex-[1.45] text-[12px] font-semibold text-slate-600">
                  Kandidat / Telefon
                </Text>
                <Text className="flex-[1.15] text-[12px] font-semibold text-slate-600">
                  Wezipe (Wakansiýa)
                </Text>
                <Text className="w-[75px] text-[12px] font-semibold text-slate-600">
                  Tejribe
                </Text>
                <Text className="w-[70px] text-[12px] font-semibold text-slate-600">
                  Sene
                </Text>
                <Text className="w-[105px] text-[12px] font-semibold text-slate-600">
                  Status
                </Text>
                <Text className="w-[82px] text-[12px] font-semibold text-slate-600 text-right">
                  Hereket
                </Text>
              </View>

              {filteredCandidates.length === 0 ? (
                <View className="py-8">
                  <EmptyState title="Kandidat tapylmady" />
                </View>
              ) : (
                filteredCandidates.map((cand) => {
                  const isSelected = cand.id === selectedCandidate?.id;
                  return (
                    <Pressable
                      key={cand.id}
                      onPress={() => setSelectedId(cand.id)}
                      className={`crm-row flex-row items-center px-3 py-3 border-b border-slate-100 ${
                        isSelected
                          ? "bg-[#FEF2F2]/75 border-l-4 border-l-brand"
                          : "bg-transparent active:bg-slate-50"
                      }`}
                    >
                      <View className="flex-[1.45] flex-row items-center gap-2.5 pr-2">
                        <Avatar name={cand.fullName} size="sm" />
                        <View className="flex-1">
                          <Text
                            className="text-[14px] font-semibold text-slate-ink"
                            numberOfLines={1}
                          >
                            {cand.fullName}
                          </Text>
                          <Text className="text-[11.5px] text-slate-muted">
                            {cand.phone}
                          </Text>
                        </View>
                      </View>
                      <Text
                        className="flex-[1.15] text-[12.5px] text-slate-700 pr-2"
                        numberOfLines={1}
                      >
                        {cand.vacancyTitle}
                      </Text>
                      <Text className="w-[75px] text-[12.5px] text-slate-700">
                        {cand.experience}
                      </Text>
                      <Text className="w-[70px] text-[12.5px] text-slate-600">
                        {cand.appliedDate}
                      </Text>
                      <View className="w-[105px] items-start">
                        {renderCandidateBadge(cand.status)}
                      </View>
                      <View className="w-[82px] items-end">
                        <Pressable
                          onPress={() => {
                            if (cand.status === "Kabul edildi") {
                              router.push("/hr/employees" as never);
                            } else {
                              setSelectedId(cand.id);
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-[7px] border border-slate-border bg-white active:bg-slate-50"
                        >
                          <Text className="text-[12px] font-medium text-slate-700">
                            {cand.status === "Kabul edildi" ? "Şahsy iş" : "Gör"}
                          </Text>
                        </Pressable>
                      </View>
                    </Pressable>
                  );
                })
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Stack */}
        <View className="crm-stack gap-3 lg:gap-4" style={isWide ? { flex: 36 } : undefined}>
          {/* Selected Candidate Card */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink mb-4">
              Saýlanan Kandidat & Söhbetdeşlik
            </Text>

            {selectedCandidate ? (
              <View className="gap-4">
                <View className="flex-row items-center gap-3">
                  <Avatar name={selectedCandidate.fullName} size="lg" accent />
                  <View className="flex-1">
                    <View className="flex-row flex-wrap items-center gap-2">
                      <Text className="text-[16px] font-bold text-slate-ink">
                        {selectedCandidate.fullName}
                      </Text>
                      <View className="px-2.5 py-0.5 rounded-full bg-brand">
                        <Text className="text-[11px] font-semibold text-white">
                          {selectedCandidate.vacancyTitle}
                        </Text>
                      </View>
                    </View>
                    <Text className="text-[12px] text-slate-muted mt-0.5">
                      Tejribe: {selectedCandidate.experience} •{" "}
                      {selectedCandidate.city}
                    </Text>
                  </View>
                </View>

                <View className="gap-2.5 pt-2 border-t border-slate-100">
                  <View className="flex-row items-center justify-between">
                    <Text className="text-[12.5px] text-slate-muted">
                      Telefon:
                    </Text>
                    <Text className="text-[14px] font-semibold text-slate-ink">
                      {selectedCandidate.phone}
                    </Text>
                  </View>
                  <View className="flex-row items-center justify-between">
                    <Text className="text-[12.5px] text-slate-muted">
                      Söhbetdeşlik:
                    </Text>
                    <Text className="text-[14px] font-semibold text-slate-ink">
                      {selectedCandidate.interviewAt || "Bellenmedik"}
                    </Text>
                  </View>
                  <View className="flex-row items-center justify-between">
                    <Text className="text-[12.5px] text-slate-muted">
                      Rezýume:
                    </Text>
                    <Pressable
                      onPress={() => notConnected(selectedCandidate.resumeFile)}
                      className="flex-row items-center gap-1"
                    >
                      <Paperclip size={13} color="#475569" />
                      <Text className="text-[12.5px] font-medium text-slate-700 underline">
                        {selectedCandidate.resumeFile}
                      </Text>
                    </Pressable>
                  </View>
                </View>

                <View className="gap-2.5 pt-1">
                  <Button requires="hr.recruitment:approve"
                    label="Işe kabul et (Resmileşdir)"
                    icon={<Check size={15} color="#FFFFFF" />}
                    onPress={() => handleCandidateAction("hire")}
                    loading={candidateActionMutation.isPending}
                    fullWidth
                  />
                  <View className="flex-row gap-2.5">
                    <View className="flex-1">
                      <Button requires="hr.recruitment:approve"
                        label="Söhbetdeşlik belle"
                        variant="secondary"
                        size="sm"
                        onPress={() => setInterviewModalOpen(true)}
                        fullWidth
                      />
                    </View>
                    <View className="flex-1">
                      <Button requires="hr.recruitment:approve"
                        label="Ret et"
                        variant="secondary"
                        size="sm"
                        onPress={() => handleCandidateAction("reject")}
                        fullWidth
                      />
                    </View>
                  </View>
                </View>
              </View>
            ) : (
              <EmptyState title="Kandidat saýlaň" />
            )}
          </Card>

          {/* Open Vacancies Card */}
          <Card className="rounded-[12px]">
            <Text className="text-[16px] font-bold text-slate-ink mb-3">
              Açyk Wakansiýalar ({vacancies.length})
            </Text>
            <View className="gap-3 mb-4">
              {vacancies.map((vac) => (
                <View
                  key={vac.id}
                  className="flex-row items-center justify-between gap-2 pb-2.5 border-b border-slate-100"
                >
                  <View className="flex-1">
                    <Text className="text-[14px] font-semibold text-slate-ink">
                      {vac.title}
                    </Text>
                    <Text className="text-[12px] text-slate-muted mt-0.5">
                      {vac.salaryLabel} • {vac.candidatesCount} kandidat
                    </Text>
                  </View>
                  <View className="px-2.5 py-1 rounded-[6px] bg-[#DCFCE7]">
                    <Text className="text-[11.5px] font-semibold text-[#15803D]">
                      {vac.status}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
            <Button
              label="Wakansiýa bildirişini paýlaş"
              variant="secondary"
              onPress={() => openWhatsApp(`Saýlan Mebel işe çagyrýar:\n${vacancies.map((v) => `${v.title}: ${v.salaryLabel}`).join("\n")}`)}
              fullWidth
            />
          </Card>
        </View>
      </View>

      {/* Create Vacancy Modal */}
      <ModalSheet
        visible={vacancyModalOpen}
        title="Täze wakansiýa aç"
        subtitle="Açyk wezipe we aýlyk şertlerini giriziň"
        onClose={() => setVacancyModalOpen(false)}
      >
        <View className="gap-3">
          <TextInput
            value={vacTitle}
            onChangeText={setVacTitle}
            placeholder="Wezipe ady (Mysal: Skladçy)"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <TextInput
            value={vacSalary}
            onChangeText={setVacSalary}
            placeholder="Aýlyk şerti (4 000 TMT + Bonus)"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <Button requires="hr.recruitment:edit"
            label="Wakansiýany aç"
            onPress={handleCreateVacancy}
            loading={createVacancyMutation.isPending}
            fullWidth
          />
        </View>
      </ModalSheet>

      {/* Schedule Interview Modal */}
      <ModalSheet
        visible={interviewModalOpen}
        title="Söhbetdeşlik belle"
        subtitle={selectedCandidate?.fullName}
        onClose={() => setInterviewModalOpen(false)}
      >
        <View className="gap-3">
          <TextInput
            value={interviewTime}
            onChangeText={setInterviewTime}
            placeholder="Sene we wagt (mysal: 5 Ýanwar, 15:00)"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <Button requires="hr.recruitment:approve"
            label="Söhbetdeşligi tassykla"
            onPress={() => handleCandidateAction("interview", interviewTime)}
            loading={candidateActionMutation.isPending}
            fullWidth
          />
        </View>
      </ModalSheet>

      <ModalSheet
        visible={candModalOpen}
        title="Täze kandidat goş"
        subtitle="Wakansiýa boýunça täze dalaşgär giriziň"
        onClose={() => setCandModalOpen(false)}
      >
        <View className="gap-3">
          <TextInput
            value={candName}
            onChangeText={setCandName}
            placeholder="Ady familiýasy"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <TextInput
            value={candPhone}
            onChangeText={setCandPhone}
            placeholder="+993 65 00-00-00"
            className="px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-[10px] border border-slate-border bg-white text-[14px]"
          />
          <Button
            requires="hr.recruitment:edit"
            label="Kandidaty goş"
            loading={createCandidateMutation.isPending}
            onPress={async () => {
              const vacId = candVacancyId || data?.vacancies?.[0]?.id || "";
              if (!candName.trim() || !candPhone.trim() || !vacId) {
                showToast("Ady, telefony we wakansiýany saýlaň", "warning");
                return;
              }
              try {
                const res = await createCandidateMutation.mutateAsync({
                  vacancyId: vacId,
                  fullName: candName.trim(),
                  phone: candPhone.trim(),
                });
                showToast(res.message || "Kandidat goşuldy", "success");
                setCandModalOpen(false);
                setCandName("");
              } catch (err) {
                showToast(apiErrorText(err, "Kandidat goşulyp bilinmedi"), "error");
              }
            }}
            fullWidth
          />
        </View>
      </ModalSheet>

      <ModalSheet
        visible={Boolean(hiredPasswordInfo)}
        title="Kandidat işe alyndy"
        subtitle={hiredPasswordInfo?.fullName ?? ""}
        onClose={() => setHiredPasswordInfo(null)}
      >
        <View className="gap-3">
          {hiredPasswordInfo?.temporaryPassword ? (
            <>
              <Text className="text-[13px] text-slate-600">
                Wagtlaýyn parol diňe bir gezek görkezilýär:
              </Text>
              <Text selectable className="text-[18px] font-bold text-brand">
                Parol: {hiredPasswordInfo.temporaryPassword}
              </Text>
            </>
          ) : (
            <Text className="text-[13.5px] text-slate-600">
              Işgär döredildi. Başlyk rol berýänçä ulgama giriş ýapyk bolar.
            </Text>
          )}
          <Button
            label="Belläp aldym"
            onPress={() => setHiredPasswordInfo(null)}
            fullWidth
          />
        </View>
      </ModalSheet>
    </View>
  );
}
