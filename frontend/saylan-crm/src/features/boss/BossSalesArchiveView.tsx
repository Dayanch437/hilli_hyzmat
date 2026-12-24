import React, { useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import {
  Armchair,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Search,
  TrendingUp,
  Wallet,
} from "lucide-react-native";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/DataState";
import { formatTmt } from "@/lib/format";
import { useUiStore } from "@/store/uiStore";

type PaymentFilter = "all" | "cash" | "card" | "credit";

interface ArchiveSaleRow {
  code: string;
  productName: string;
  seller: string;
  paymentMethod: string;
  paymentGroup: "cash" | "card" | "credit";
  amountTmt: number;
  dateTime: string;
  logoTigerStatus: string;
}

const ARCHIVE_ROWS: ArchiveSaleRow[] = [
  {
    code: "#1024",
    productName: "Ugolok Diwan Loft",
    seller: "Merdan K. (Satyjy)",
    paymentMethod: "Nagt",
    paymentGroup: "cash",
    amountTmt: 8500,
    dateTime: "17.12 • 10:20",
    logoTigerStatus: "Tassyklanan • Logo Tiger-a geçdi",
  },
  {
    code: "#1025",
    productName: "Ýatylýan otag MDF Premium",
    seller: "Web-saýt",
    paymentMethod: "Karta (Onlaýn)",
    paymentGroup: "card",
    amountTmt: 15200,
    dateTime: "17.12 • 09:45",
    logoTigerStatus: "Tassyklanan • Logo Tiger-a geçdi",
  },
  {
    code: "#1026",
    productName: "Aşhana stoly (6 oturgyç)",
    seller: "Jemal S. (Satyjy)",
    paymentMethod: "Karta terminal",
    paymentGroup: "card",
    amountTmt: 4200,
    dateTime: "17.12 • 09:12",
    logoTigerStatus: "Tassyklanan • Logo Tiger-a geçdi",
  },
  {
    code: "#1027",
    productName: "Tumboçka MDF (2 sany)",
    seller: "Merdan K. (Satyjy)",
    paymentMethod: "Nagt",
    paymentGroup: "cash",
    amountTmt: 1600,
    dateTime: "16.12 • 18:15",
    logoTigerStatus: "Tassyklanan • Logo Tiger-a geçdi",
  },
  {
    code: "#1028",
    productName: "Şkaf-kupe 3 gapy Ak",
    seller: "Aýna M. (Kassir)",
    paymentMethod: "Karta terminal",
    paymentGroup: "card",
    amountTmt: 9800,
    dateTime: "16.12 • 16:30",
    logoTigerStatus: "Tassyklanan • Logo Tiger-a geçdi",
  },
  {
    code: "#1029",
    productName: "Ýumşak diwan Çal",
    seller: "Jemal S. (Satyjy)",
    paymentMethod: "Nagt",
    paymentGroup: "cash",
    amountTmt: 7200,
    dateTime: "16.12 • 14:10",
    logoTigerStatus: "Tassyklanan • Logo Tiger-a geçdi",
  },
];

const CATEGORY_BREAKDOWN = [
  {
    label: "Myhman otagy (Diwanlar)",
    pct: 42,
    amountTmt: 119800,
    barColor: "bg-brand",
  },
  {
    label: "Ýatylýan otaglar",
    pct: 28,
    amountTmt: 79900,
    barColor: "bg-[#7C8BA1]",
  },
  {
    label: "Aşhana mebelleri",
    pct: 18,
    amountTmt: 51400,
    barColor: "bg-[#F59E0B]",
  },
  {
    label: "Şkaflar we beýlekiler",
    pct: 12,
    amountTmt: 34300,
    barColor: "bg-[#94A3B8]",
  },
];

export function BossSalesArchiveView() {
  const showToast = useUiStore((s) => s.showToast);

  const [paymentTab, setPaymentTab] = useState<PaymentFilter>("all");
  const [searchText, setSearchText] = useState("");
  const [lastSyncLabel, setLastSyncLabel] = useState("17.12.2026 • 11:30");

  const filteredRows = ARCHIVE_ROWS.filter((row) => {
    if (paymentTab !== "all" && row.paymentGroup !== paymentTab) return false;
    const q = searchText.trim().toLowerCase();
    if (!q) return true;
    return (
      row.code.toLowerCase().includes(q) ||
      row.productName.toLowerCase().includes(q) ||
      row.seller.toLowerCase().includes(q)
    );
  });

  const paymentTabs: { key: PaymentFilter; label: string }[] = [
    { key: "all", label: "Ählisi (74)" },
    { key: "cash", label: "Nagt (32)" },
    { key: "card", label: "Karta (36)" },
    { key: "credit", label: "Garaşaryna / Kredit (6)" },
  ];

  const handleTigerSync = () => {
    setLastSyncLabel("17.12.2026 • Häzir");
    showToast("Logo Tiger swerka 100% üstünlikli tamamlandy", "success");
  };

  return (
    <View className="gap-5">
      {/* Breadcrumb & Header */}
      <View>
        <View className="flex-row items-center gap-1.5 mb-1.5">
          <Text className="text-[12px] text-slate-muted">Satuw & Arhiw</Text>
          <ChevronRight size={13} color="#94A3B8" />
          <Text className="text-[12px] font-medium text-slate-600">
            Gündelik we Taryhy Hasabatlar
          </Text>
        </View>
        <Text className="text-[24px] font-bold text-slate-ink tracking-tight">
          Satuwlar we Arhiw (Logo Tiger)
        </Text>
        <Text className="text-[13px] text-slate-muted mt-1">
          Mebel söwdalarynyň taryhy, gündelik arhiw, Logo Tiger integrasiýasy we satylan harytlar.
        </Text>
      </View>

      {/* Top Row: 4 KPI Cards */}
      <View className="flex-row flex-wrap gap-4">
        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              Şu aý jemi satuw
            </Text>
            <TrendingUp size={17} color="#10B981" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-1.5 tracking-tight">
            285 400 TMT
          </Text>
          <View className="flex-row items-center gap-1 mt-1">
            <Text className="text-[12px] font-semibold text-[#10B981]">
              +18.4%
            </Text>
            <Text className="text-[12px] text-slate-muted">
              geçen aýdan • Logo Tiger
            </Text>
          </View>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              Satylan mebeller
            </Text>
            <Armchair size={17} color="#64748B" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-1.5 tracking-tight">
            74 sany
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu aýky jemi söwda
          </Text>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              Şu günki jemi
            </Text>
            <CheckCircle2 size={17} color="#64748B" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-1.5 tracking-tight">
            48 500 TMT
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            34 sargyt • Logo Tiger
          </Text>
        </Card>

        <Card className="flex-1 min-w-[200px]">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[13px] font-medium text-slate-600">
              Arassa peýda (Est.)
            </Text>
            <Wallet size={17} color="#64748B" />
          </View>
          <Text className="text-[26px] font-bold text-slate-ink mt-1.5 tracking-tight">
            92 800 TMT
          </Text>
          <Text className="text-[12px] text-slate-muted mt-1">
            Şu aýky takmynan peýda
          </Text>
        </Card>
      </View>

      {/* Main Content: Left Archive Table (68%) + Right Categories & Logo Tiger (32%) */}
      <View className="flex-col lg:flex-row gap-5 items-start">
        {/* Left Box */}
        <Card className="w-full lg:flex-[68]">
          <Text className="text-[17px] font-semibold text-slate-ink mb-3.5">
            Satylan harytlaryň arhiwi (Söwdalar)
          </Text>

          {/* Date Range + Search + Excel Button */}
          <View className="flex-row flex-wrap items-center gap-2.5 mb-3.5">
            <View className="flex-row items-center gap-2 border border-slate-border rounded-[10px] px-3 h-10 bg-white">
              <Calendar size={15} color="#64748B" />
              <Text className="text-[12px] font-medium text-slate-ink">
                1 Dekabr – 17 Dekabr 2026
              </Text>
            </View>

            <View className="flex-row items-center bg-slate-canvas border border-slate-border rounded-[10px] px-3 h-10 flex-1 min-w-[200px]">
              <Search size={15} color="#94A3B8" />
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder="Sargyt # ýa-da mebel boýunça gözleg..."
                placeholderTextColor="#94A3B8"
                className="flex-1 ml-2 text-[13px] text-slate-ink outline-none"
              />
            </View>

            <Pressable
              onPress={() =>
                showToast("Satuw arhiwi Excel (.xlsx) görnüşinde ýüklendi", "success")
              }
              accessibilityRole="button"
              className="flex-row items-center gap-1.5 border border-slate-border bg-white active:bg-slate-50 rounded-[10px] px-3.5 h-10"
            >
              <FileSpreadsheet size={15} color="#475569" />
              <Text className="text-[12px] font-semibold text-slate-ink">
                Excel ýükle
              </Text>
            </Pressable>
          </View>

          {/* Payment Method Filter Pills */}
          <View className="flex-row flex-wrap gap-2 mb-4">
            {paymentTabs.map((t) => {
              const active = t.key === paymentTab;
              return (
                <Pressable
                  key={t.key}
                  onPress={() => setPaymentTab(t.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  className={`px-3 py-1.5 rounded-[8px] border ${
                    active
                      ? "bg-brand-light border-brand/40"
                      : "bg-white border-slate-border"
                  }`}
                >
                  <Text
                    className={`text-[12px] font-medium ${
                      active ? "text-brand font-semibold" : "text-slate-600"
                    }`}
                  >
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Sales Archive Table */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View className="min-w-[740px] flex-1">
              <View className="flex-row items-center bg-slate-canvas px-3 py-2.5 rounded-[8px] mb-1">
                <Text className="w-[68px] text-[12px] font-semibold text-slate-600">
                  Sargyt #
                </Text>
                <Text className="w-[165px] text-[12px] font-semibold text-slate-600">
                  Mebel / Haryt
                </Text>
                <Text className="w-[125px] text-[12px] font-semibold text-slate-600">
                  Satyjy / Çeşme
                </Text>
                <Text className="w-[100px] text-[12px] font-semibold text-slate-600">
                  Töleg usuly
                </Text>
                <Text className="w-[85px] text-[12px] font-semibold text-slate-600">
                  Baha
                </Text>
                <Text className="w-[92px] text-[12px] font-semibold text-slate-600">
                  Sene / Wagt
                </Text>
                <Text className="flex-1 text-[12px] font-semibold text-slate-600">
                  Logo Tiger status
                </Text>
              </View>

              {filteredRows.length === 0 ? (
                <EmptyState
                  title="Söwda tapylmady"
                  description="Başga töleg usuly ýa-da gözleg sözüni saýlaň."
                />
              ) : (
                filteredRows.map((row) => (
                  <View
                    key={row.code}
                    className="flex-row items-center px-3 py-3 border-b border-slate-100"
                  >
                    <Text className="w-[68px] text-[12px] font-semibold text-slate-ink">
                      {row.code}
                    </Text>
                    <Text
                      className="w-[165px] text-[12px] font-medium text-slate-ink pr-2"
                      numberOfLines={1}
                    >
                      {row.productName}
                    </Text>
                    <Text
                      className="w-[125px] text-[12px] text-slate-600 pr-2"
                      numberOfLines={1}
                    >
                      {row.seller}
                    </Text>
                    <Text
                      className="w-[100px] text-[12px] text-slate-600"
                      numberOfLines={1}
                    >
                      {row.paymentMethod}
                    </Text>
                    <Text className="w-[85px] text-[12px] font-semibold text-slate-ink">
                      {formatTmt(row.amountTmt)}
                    </Text>
                    <Text className="w-[92px] text-[11px] text-slate-muted">
                      {row.dateTime}
                    </Text>
                    <View className="flex-1 items-start">
                      <View className="bg-[#DEF7EC] px-2.5 py-1 rounded-[6px]">
                        <Text
                          className="text-[11px] font-medium text-[#047857]"
                          numberOfLines={1}
                        >
                          {row.logoTigerStatus}
                        </Text>
                      </View>
                    </View>
                  </View>
                ))
              )}
            </View>
          </ScrollView>
        </Card>

        {/* Right Box: Categories & Logo Tiger Integration */}
        <Card className="w-full lg:flex-[32] gap-5">
          <Text className="text-[17px] font-semibold text-slate-ink">
            Kategoriýalar & Logo Tiger Integrasiýasy
          </Text>

          {/* Category Progress Bars */}
          <View className="gap-3.5">
            <Text className="text-[13px] font-semibold text-slate-ink">
              Kategoriýalar boýunça satuw
            </Text>
            {CATEGORY_BREAKDOWN.map((cat) => (
              <View key={cat.label} className="gap-1.5">
                <View className="flex-row items-center justify-between gap-2">
                  <Text
                    className="text-[12px] text-slate-700 flex-1"
                    numberOfLines={1}
                  >
                    {cat.label}
                  </Text>
                  <View className="flex-row items-center gap-2">
                    <Text className="text-[11px] text-slate-muted">
                      {cat.pct}%
                    </Text>
                    <Text className="text-[12px] font-semibold text-slate-ink">
                      {formatTmt(cat.amountTmt)}
                    </Text>
                  </View>
                </View>
                <View className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <View
                    className={`h-full rounded-full ${cat.barColor}`}
                    style={{ width: `${cat.pct}%` }}
                  />
                </View>
              </View>
            ))}
          </View>

          {/* Logo Tiger Status Panel */}
          <View className="gap-3 pt-2 border-t border-slate-100">
            <Text className="text-[13px] font-semibold text-slate-ink">
              Logo Tiger Integrasiýa Statusy
            </Text>
            <View className="rounded-[10px] border border-slate-border bg-slate-canvas/80 p-3.5 gap-1.5">
              <View className="flex-row items-center gap-2 mb-0.5">
                <CheckCircle2 size={16} color="#10B981" />
                <Text className="text-[13px] font-bold text-slate-ink">
                  Logo Tiger 100% sinhron
                </Text>
              </View>
              <Text className="text-[12px] text-slate-600">
                Soňky swerka: {lastSyncLabel}
              </Text>
              <Text className="text-[12px] text-slate-600">
                Urulan çekler: 74 sany (Ählisi geçdi)
              </Text>
              <Text className="text-[12px] text-slate-600">
                Sklad hasaby: Swerka gabat gelýär
              </Text>
            </View>

            <View className="flex-row flex-wrap gap-2">
              <Pressable
                onPress={handleTigerSync}
                accessibilityRole="button"
                className="flex-1 min-w-[125px] items-center justify-center border border-slate-border bg-white active:bg-slate-50 rounded-[8px] min-h-[40px] px-3"
              >
                <Text className="text-[12px] font-semibold text-slate-ink">
                  Logo Tiger swerka et
                </Text>
              </Pressable>
              <Pressable
                onPress={() =>
                  showToast("Arhiw hasabaty PDF görnüşinde ýüklendi", "success")
                }
                accessibilityRole="button"
                className="flex-[1.3] min-w-[165px] flex-row items-center justify-center gap-1.5 bg-brand active:bg-brand-hover rounded-[8px] min-h-[40px] px-3"
              >
                <Download size={14} color="#FFFFFF" />
                <Text className="text-[12px] font-semibold text-white">
                  Arhiw hasabatyny ýükle (PDF)
                </Text>
              </Pressable>
            </View>
          </View>
        </Card>
      </View>
    </View>
  );
}
