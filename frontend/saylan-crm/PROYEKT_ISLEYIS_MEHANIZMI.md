# Saýlan Mebel CRM / ERP — Umumy Işleýiş Mehanizmi we Biznes-Proses Swerkasy

> **Maksat:** Bu dokument **Saýlan Mebel CRM** taslamasynyň häzirki hakyky ýagdaýyny (`frontend/saylan-crm` + `backend`) mebel biznesiniň doly CRM/ERP dolandyryş standarty bilen deňeşdirip (**swerka**), ähli bölümleriň işleýiş mehanizmini, aragatnaşyk zynjyryny we ýetmeýän ýerlerini A-dan Z-a çenli beýan edýär.  
> **Tehniki backend gollanmasy:** Backend işläp düzüji üçin maglumat bazasy, status modelleri, API we awtomatizasiýa talaplary aýratyn [BACKEND_BUSINESS_PROCESS_SPEC.md](./BACKEND_BUSINESS_PROCESS_SPEC.md) faýlynda berildi.

---

## 1. Firmanyň dolandyryş shemasy (Häzirki CRM vs. Maksatly ERP)

Häzirki taslamada **11 sany iş paneli** (`frontend/saylan-crm`) we backend-de **16 sany işgär roly** (`apps/users/enums.py`) bar. Aşakdaky shemada ýaşyl (`✅`) häzirki taýýar panelleri, sary (`⚙️`) bölekleýin/birleşdirilen rollary, gyzyl (`❌`) bolsa heniz döredilmedik rollary görkezýär:

```mermaid
flowchart TD
    A["Başlyk / Firma eýesi ✅ (BOSS)"]
    A --> B["Kommersiýa direktory ✅ (KOMMERSIYA_DIR)"]
    A --> C["Baş buhgalter ✅ (BUHGALTER)"]
    A --> D["Kadrlar bölümi ✅ (HR)"]
    A --> E["Logistika / Import ✅ (LOGISTIKACY)"]
    A --> F["Sklad müdiri / Skladçy ✅ (SKLADCY)"]

    B --> G["Magazin müdiri ❌ (Goşulmaly)"]
    G --> H["Satyjylar ✅ (SATYJY)"]
    B --> I["Marketing / Call center ❌ (Goşulmaly)"]
    B --> J["Üpjünçilik / Satyn alyş ✅ (UPJUNCILIK)"]

    C --> K["Kassir ✅ (KASSIR)"]
    C --> L["Materýalnyý buhgalter ⚙️ (BUHGALTER içinde)"]
    C --> M["Logo Tiger operatory ✅ (TIGER_OPERATOR)"]

    E --> N["Şäheriçi Logist / Dispetçer ❌ (Import-dan aýrylmaly)"]
    N --> O["Woditel / Eltip beriji ✅ (ELTIP_BERIJI)"]
    N --> P["Ýükçi ⚙️ (Backend roly bar, aýratyn panel ýok)"]
    N --> Q["Mebel gurnaýjy ⚙️ (ELTIP_BERIJI içinde)"]

    F --> R["Skladçy ✅ (SKLADCY)"]
    F --> S["Haryt kabul ediji ⚙️ (SKLADCY + UPJUNCILIK içinde)"]
```

> **Möhüm tapawut (Swerka):**  
> Häzirki CRM-de `LOGISTIKACY` paneli **daşary ýurt importy, TIR/konteýner, gümrük we özüne düşýän baha (valuation)** üçin niýetlenen. Şäheriçi dostawka marşrutlaryny, maşynlary we brigadalary paýlaýan **Şäheriçi Logist / Dispetçer** funksiýasy bolsa heniz aýratyn gurlan däl — häzir zakaz `SKLADCY`-dan göni `ELTIP_BERIJI`-ä geçýär.

---

## 2. CRM-de bolmaly 20 esasy bölüm (Swerka tablisasy)

| № | Bölüm | Esasy işi | Häzirki CRM-däki ýagdaýy | Haýsy panelde / ýetmeýän zat |
|---|---|---|---|---|
| 1 | **Başlyk paneli** | Bütin firmanyň kontroly | ✅ **Taýýar** | `BOSS` (11 ekran: Dashboard, Tassyklamalar, Bonuslar, Arhiw, Aýlyk hasabat, Dolandyryş/RBAC, Görkezmeler, Gatnaşyk) |
| 2 | **Satuw bölümi** | Müşderi we satuw | ✅ **Taýýar** | `SATYJY` + `KOMMERSIYA_DIR` (Satuw döretmek, skidka soramak, baha syýasaty) |
| 3 | **Müşderiler bazasy** | Müşderiniň doly taryhy | ⚙️ **Bölekleýin** | `KOMMERSIYA_DIR/customers` + `SATYJY` (Lead + Customer bar; ýöne doly satyn alyş/bergi/reklamasiýa taryhy kartoçkasy giňeldilmeli) |
| 4 | **Kassa** | Pul kabul etmek we çykdajy | ✅ **Taýýar** | `KASSIR` (Töleg kabul etmek, el bilen töleg, X/Z-Atçot, kassa galyndy swerkasy). *Ýetmeýän:* awans / bölekleýin töleg / garyşyk töleg we pul gaýtaryşy |
| 5 | **Buhgalteriýa** | Maliýe we hasaplaşyk | ✅ **Taýýar** | `BUHGALTER` (Hasaplar, girdeji/çykdajy, aýlyk, salgyt, Tiger swerka) |
| 6 | **Logo Tiger** | Hasap ulgamyna maglumat geçirmek | ✅ **Taýýar (Read-Only + Nobat)** | `TIGER_OPERATOR` + `tiger_queue` (CRM Tiger MSSQL-den diňe okaýar; operator nobatdaky dokumentleri Tiger-e geçirip `fiche_no` belleýär) |
| 7 | **Sklad** | Harytlaryň hereketi | ✅ **Taýýar** | `SKLADCY` (Galyndy, giriş/çykyş, ýükleme çeçlisti, zolaga ýerleşdirmek). *Ýetmeýän:* korobka/komplektasiýa (1/5..5/5), rezerv, witrina/brak/ýoldaky aýratyn galyndylar |
| 8 | **Logistika** | Import we şäheriçi eltip bermek | ⚙️ **Bölekleýin** | Import logistikasy (`LOGISTIKACY`) doly taýýar; **Şäheriçi dostawka logistikasy** (karta, boş maşyn/brigada paýlamak, wagt ylalaşmak) ýok |
| 9 | **Dostawka** | Sargydy ýerine ýetirmek | ✅ **Taýýar** | `ELTIP_BERIJI` (Zakazlar, etaplar, foto subutnama, müşderi goly, ulag we gurallar). *Ýetmeýän:* gurnaýjy we ýükçi aýratynlygy, galan bergini ýygnamak |
| 10 | **Kadrlar bölümi (HR)** | Işgärleri dolandyrmak | ✅ **Taýýar** | `HR` (Işgärler, resminamalar, rekruting/wakansiýa, KPI, gatnaşyk). *Bellik:* backend-de attendance/leave endpointleri heniz `LaterView` |
| 11 | **Aýlyk we bonus** | Zähmet haky, KPI, bonus | ✅ **Taýýar** | `BOSS/bonuses` (Bonus şkalasy), `HR/payroll-kpi`, `BUHGALTER/payroll`. *Ýetmeýän:* gaýtaryş (wozwrat) bolanda bonusy awtomatiki yzyna almak; ýükçi/gurnaýjy iş sany boýunça bonus |
| 12 | **Zakupka (Üpjünçilik)** | Haryt we çig mal satyn almak | ✅ **Taýýar** | `UPJUNCILIK` (Talapnama `TL` → Bahalary deňeşdirmek `PO` → Başlyk → Kommersiýa Dir → Töleg `HF` → Kabul ediş akty `ACT`) |
| 13 | **Reklamasiýa** | Brak, şikaýat, gaýtaryş | ❌ **Ýok** | Aýratyn modul we workflow döredilmeli (brak fotosy, ýetmeýän detal, servis ussasy, pul/haryt gaýtaryşy) |
| 14 | **Marketing** | Reklama we müşderi çeşmesi | ❌ **Ýok** | Häzir diňe `Lead.source` (`instagram`, `phone`, `walk_in`, `referral`) bar; reklama býujeti we konwersiýa analitikasy ýok |
| 15 | **Analitika** | Hasabatlar we statistika | ⚙️ **Bölekleýin** | `BOSS/monthly-report`, `KOMMERSIYA_DIR/reports`, `BUHGALTER/reports-tax`. *Ýetmeýän:* satylmaýan harytlar (dead stock), müşderiniň satyn almazlyk sebäpleri, marža analizi |
| 16 | **Zadaniýalar** | Işgärlere iş tabşyrmak | ⚙️ **Bölekleýin** | `BOSS/directives` + `SATYJY/directives` + gündelik `checklist` bar. *Ýetmeýän:* bölümler arasy awtomatiki tabşyryk (handoff) we möhlet geçende eskalasiýa |
| 17 | **Inwentarizasiýa** | Hakyky haryt bilen bazany deňeşdirmek | ✅ **Taýýar** | `SKLADCY/audit` (`InventoryCount` + `CountLine` + ştrihkod skan) |
| 18 | **Howpsuzlyk (RBAC)** | Rugsatlar we hereketleriň taryhy | ✅ **Taýýar (56 bölüm × 5 hereket)** | `BOSS/management` (`access` kartasy, sessiýa ýapmak). *Ýetmeýän:* umumy Audit Log (kim haçan nämäni üýtgetdi) we maglumat çägi (Filial/Bölüm/Özüniňki) |
| 19 | **Transport** | Maşyn, benzin, remont | ⚙️ **Bölekleýin** | `Vehicle`, `VehicleIssue`, `ToolsCheck` bar; benzin, kilometr we remont çykdajylarynyň hasabaty ýok |
| 20 | **Filiallar** | Magazinleriň aýratyn dolandyrylyşy | ❌ **Ýok** | Häzir ulgam bir firma/bir kassa modeli boýunça işleýär; `Branch` (Filial) we `Warehouse` (Sklad) baglanyşygy goşulmaly |

---

## 3. Proýektiň umumy işleýiş mehanizmi (3 esasy biznes akymy)

Saýlan Mebel CRM-de işler **3 sany özara baglanyşykly zynjyr** arkaly hereket edýär:

### 3.1. Esasy akym — Müşderiden başlap eltip bermäge çenli (Order-to-Delivery)

```mermaid
flowchart TD
    A["1. Müşderi geldi / Jaň etdi"] --> B["2. SATYJY: Galyndyny barlaýar (Logo Tiger live)"]
    B --> C{"Skidka limitden ýokarymy?"}
    C -->|Hawa| D["KOMMERSIYA_DIR / BOSS: Skidka tassyklaýar (AR-*)"]
    C -->|Ýok| E["3. SATYJY: Zakaz döredýär (#1000+)"]
    D --> E
    E --> F["4. KASSIR: Tölegi kabul edýär (Nagt/Kart/Bank/Awans)"]
    F --> G["5a. TIGER_OPERATOR: Satuwy Logo Tiger-e geçirýär"]
    F --> H["5b. LOGIST (Maksatly) -> SKLADCY: Harydy taýýarlaýar & komplektleýär"]
    H --> I["6. SKLADCY / ÝÜKÇI: Çeçlisti barlaýar, maşyna ýükleýär"]
    I --> J["7. ELTIP_BERIJI (Woditel): Ýola çykýar -> Adrese gelýär"]
    J --> K["8. GURNAÝJY: Mebeli gurnaýar -> Foto & Müşderi goly"]
    K --> L{"Problema / Brak barmy?"}
    L -->|Ýok| M["9. Zakaz ýapylýar -> Bonus hasaplanýar"]
    L -->|Hawa| N["REKLAMASIÝA açylýar -> Servis / Çalyşmak"]
```

### 3.2. Içerki Üpjünçilik akymy (Procurement — `UPJUNCILIK`)
`SKLADCY` ýa-da `UPJUNCILIK` talapnama (`TL-*`) açýar → `UPJUNCILIK` azyndan 3 üpjün edijiden baha ýygnaýar we `PO-*` döredýär → `BOSS` tassyklaýar → `KOMMERSIYA_DIR` kabul edýär (we üpjün edijä awtomatiki WhatsApp ugradylýar) → Üpjün edijiniň hasap-fakturasy (`HF-*`) `BOSS` → `BUHGALTER` arkaly tölenýär → Haryt gelende kabul ediş akty (`ACT-*`) düzülip `SKLADCY`-a tabşyrylýar → `TIGER_OPERATOR` girişi Logo Tiger-e geçirýär.

### 3.3. Daşary ýurt Importy we Baha kesgitlemek akymy (`LOGISTIKACY`)
`LOGISTIKACY` zawod sargydyny (`IMP-*`) açýar → Etaplar: `Önümçilikde (1)` → `Ýolda (2)` → `Gümrükde (3)` → `Skladda (4)` → Inwoýs we çykdajylar (gümrük, TIR, broker) girizilýär → Hakyky sanaw bilen inwoýs swerka edilýär → Özüne düşýän baha (Landed Cost: baha/göwrüm/agram boýunça) hasaplanýar → `BOSS` bölekleýin satuw bahasyny tassyklaýar → `SKLADCY`-a we `TIGER_OPERATOR`-a habar berilýär.

### 3.4. Logo Tiger bilen işleýiş prinsipi (Zero-Double-Entry / Read-Only)
- **Esasy düzgün:** CRM **Logo Tiger MSSQL bazasyna hiç wagt göni ýazmaýar** (`pymssql` arkaly diňe `SELECT` edýär).
- **Esasy çeşme (Source of Truth):**
  - **Logo Tiger:** Haryt katalogy, resmi galyndylar, resmi satuw bahalary, kassa/bank hasap balanslary, resmi fakturalar.
  - **Saýlan CRM:** Operasion iş prosesi (zakaz etaplary, rezervler, skidka tassyklamalary, ýükleme çeçlisti, dostawka fotolary/goly, import bahalandyrma, satın alyş, HR, bonuslar, çat).
- **Baglanyşyk:** CRM-de döredilen her maliýe ýa-da haryt dokumenti (`Order`, `StockMovement`, `FinanceEntry`, `PriceChange`, `Customer`, `Contract`) awtomatiki **Tiger Operator nobatyna (`tiger_queue`)** düşýär. Operator ony Logo Tiger-e geçirip `tiger_fiche_no` belgisini girizende dokument `Geçirildi` statusyny alýar.

---

## 4. Her roluň iş paneli (Häzirki ekranlar we goşulmaly aýratynlyklar)

| Panel (`UserRole`) | Häzirki taýýar ekranlar (`app/<panel>/`) | Maksatly biznes-proses boýunça goşulmaly zatlar |
|---|---|---|
| **4.1. Başlyk (`BOSS`)** | `dashboard`, `approvals`, `bonuses`, `sales-archive`, `monthly-report`, `directives`, `attendance`, `staff`, `management`, `settings`, `profile` | Filiallar boýunça girdeji/peýda, bergiler (debitor/kreditor), dead-stock, spisaniýa we pul gaýtaryş tassyklamasy, 10%+ skidka tassyklamasy |
| **4.2. Kommersiýa direktory (`KOMMERSIYA_DIR`)** | `dashboard`, `sellers`, `sales-pricing`, `customers`, `purchase-orders`, `logo-tiger-operator`, `reports`, `settings`, `profile` | Köp basgançakly skidka syýasaty (0-3% / 3-5% / 5-10% / 10%+), filiallara plan goýmak, aksiýalar, satyn almazlyk sebäpleri, marža kontroly |
| **4.3. Satyjy (`SATYJY`)** | `dashboard`, `sales`, `inventory`, `directives`, `checklist`, `bonuses`, `settings`, `profile` | Telefon boýunça müşderi gözlegi we taryhy, gyzyklanýan mebel + gaýtadan jaň wagty, KP (PDF), wariant (reňk/razmer), başga filial galyndysy, rezerv, dostawka/gurnama bahasy, reklamasiýa açmak |
| **4.4. Kassir (`KASSIR`)** | `dashboard`, `pending-payments`, `z-report`, `tiger-sync`, `checklist`, `bonuses`, `settings`, `profile` | Kassa açmak/ýapmak + başlangyç galyndy, awans, bölekleýin we garyşyk töleg (nagt+kart), çek çap etmek, tassyklanan pul gaýtaryşy, inkassasiýa |
| **4.5. Buhgalter (`BUHGALTER`)** | `dashboard`, `accounts`, `sales-revenue`, `expenses`, `payroll`, `tiger-sync`, `reports-tax`, `settings`, `profile` | **Swerka paneli** (CRM vs Kassa vs Sklad vs Logo Tiger tapawutlary), debitor/kreditor hasaplaşygy, dostawka çykdajylary, gaýtaryşlaryň maliýe kontroly |
| **4.6. Logo Tiger operatory (`TIGER_OPERATOR`)** | `dashboard` (`/crm/tiger-queue/*`) | 5-statusly dokument akymy (`Garaşýar` → `Barlanylýar` → `Geçirildi` / `Ýalňyşlyk` → `Swerka edildi`), wozwrat we skladara transfer nobaty |
| **4.7. Skladçy (`SKLADCY`)** | `dashboard`, `inventory`, `movements`, `loading`, `logo-tiger`, `audit`, `settings`, `profile` | **Korobka/Komplektasiýa kontroly (1/5..5/5)**, 7 görnüşli galyndy (Umumy, Erkin, Rezerv, Witrina, Brak, Ýoldaky, Taýýar), skladara transfer, spisaniýa soragy |
| **4.8. Logist (`LOGISTIKACY`)** | `dashboard`, `orders`, `invoices`, `reconciliation`, `valuation`, `customs`, `settings`, `profile` | *Import logistikasy doly bar.* **Täze bölüm (Şäheriçi Dostawka Logisti):** kartada adresler, boş maşyn/woditel/ýükçi/gurnaýjy, wagt ylalaşmak, etaž/lift/göwrüm, dostawkany başga güne geçirmek |
| **4.9–4.11. Woditel / Ýükçi / Gurnaýjy (`ELTIP_BERIJI`)** | `dashboard`, `orders`, `route`, `photos`, `vehicle-tools`, `bonuses`, `settings`, `profile` | Woditel, Ýükçi we Gurnaýjy rollaryny aýratyn bellemek (bir adam 2-sini hem edip biler), benzin/kilometr hasabaty, gurnama instruksiýasy, ýetmeýän detal/brak habary, edilen iş sany boýunça gazanç |
| **4.12. Kadrlar bölümi (`HR`)** | `dashboard`, `employees`, `attendance`, `leave-documents`, `payroll-kpi`, `recruitment`, `settings`, `profile` | Işgäriň filialy we göni ýolbaşçysy, wezipe üýtgeşme taryhy, iş wagtynyň tabeli/otpuska/kesel rugsadynyň backend API-si, işden çykaranda CRM rugsatlaryny awtomatiki ýatyrmak |

---

## 5. Dostawka prosesi we her etapda jogapkärçilik zynjyry

Häzirki ulgamda zakaz `PAID` → `PREPARED` → `LOADED` → `ON_WAY` → `INSTALLED` → `COMPLETED` ýoly bilen geçýär. Mebel biznesi üçin **Logist ylalaşygy + Hil barlagy + Gurnama + Reklamasiýa** etaplary goşulyp, her etapda şu 6 maglumat hökmany ýazylmaly:
1. **Kim ýerine ýetirdi** (`actor_id`)
2. **Haçan başlady / tamamlady** (`started_at`, `completed_at`, sarp edilen wagt)
3. **Kimden kabul etdi → Kime tabşyrdy** (`from_user_id` → `to_user_id`)
4. **Korobka sany** (`boxes_expected` vs `boxes_scanned`)
5. **Foto / Gol subutnamasy** (`photos[]`, `signature`)
6. **Problema bar bolsa sebäp kody** (gapydan sygmady, müşderi öýünde ýok, ýolda döwüldi, detal ýetmeýär)

---

## 6. Köp ölçegli status arhitekturasy (Statuslary aýratyn saklamak)

Häzirki backend-de `Order` modelinde diňe **1 sany umumy `status`** (`pending_payment`, `paid`, `prepared`, `loaded`, `on_way`, `installed`, `completed`, `rejected`) bar. Mebel biznesinde bir zakazda bölekleýin töleg, iki skladdan ýygnamak, bölekleýin eltip bermek we reklamasiýa bolup bilýändigi üçin **8 sany garaşsyz status** saklanmaly:

| Status meýdany | Mümkin bahalary | Kim üýtgedip bilýär |
|---|---|---|
| `order_status` | `draft`, `confirmed`, `partially_fulfilled`, `completed`, `cancelled` | Satyjy / Magazin müdiri / Sistem |
| `payment_status` | `unpaid`, `deposit_paid`, `partially_paid`, `paid`, `refund_pending`, `refunded` | Diňe Kassir / Buhgalter |
| `warehouse_status` | `pending`, `reserved`, `picking`, `partially_packed`, `ready_to_load`, `loaded` | Skladçy / Ýükçi |
| `delivery_status` | `unscheduled`, `scheduled`, `in_transit`, `arrived`, `delivered`, `rescheduled`, `failed` | Logist / Woditel |
| `assembly_status` | `not_required`, `pending`, `in_progress`, `completed`, `issue_reported` | Gurnaýjy |
| `tiger_status` | `pending`, `in_review`, `synced`, `error`, `reconciled` | Logo Tiger operatory |
| `reclamation_status` | `none`, `open`, `in_service`, `resolved`, `refunded` | Satyjy / Reklamasiýa menedžeri / Servis |
| `bonus_status` | `pending`, `eligible`, `approved`, `paid`, `clawed_back` | Sistem / Başlyk / Buhgalter |

---

## 7. Goşmaça rollar (15 rol — bir işgär birnäçe roly alyp biler)

Häzirki CRM-de `BOSS/management` arkaly **56 bölüm × 5 hereket (`view`, `edit`, `approve`, `export`, `delete`)** boýunça islendik täze rol döredip bolýar. Aşakdaky rollar üçin täze kod ýazmazdan öň ilki RBAC şablonlary, soň bolsa degişli ýörite ekranlar goşulýar:
- **1-nji nobat (Gyssagly):** `Magazin müdiri`, `Şäheriçi Logist`, `Reklamasiýa menedžeri`, `Servis ussasy`, `Ýükçi`, `Gurnaýjy`.
- **2-nji nobat (Orta möhlet):** `Filial direktory`, `Sklad müdiri`, `Rewizor`, `Call center`, `Transport müdiri`.
- **3-nji nobat (Giňeltme):** `Marketing menedžeri`, `Kontent menedžeri`, `IT administrator`, `Analitik`, `Howpsuzlyk işgäri`, `Dizaýner / Zamerşik`.

---

## 8. Bölümler arasy awtomatiki tabşyryk (Handoff Engine)

Bir bölüm öz işini tamamlanda sistem indiki jogapkär adama awtomatiki `HandoffTask` + bildiriş (`Notification`) döretmeli we möhlet (SLA) geçende ýolbaşça eskalasiýa etmeli:

| Wakany dörediji (Trigger) | Kime tabşyryk gidýär | Tabşyryk mazmuny | SLA geçse kime habar gidýär |
|---|---|---|---|
| `SATYJY` zakaz döretdi | `KASSIR` | Töleg / awans kabul etmek | Magazin müdiri |
| `KASSIR` tölegi tassyklady | `LOGIST` + `TIGER_OPERATOR` | Dostawka planlamak + Tiger-e geçirmek | Logistika ýolbaşçysy / Baş buhgalter |
| `LOGIST` senäni we brigadany belledi | `SKLADCY` | Komplekt ýygnamak (korobkalary barlamak) | Sklad müdiri |
| `SKLADCY` taýýar etdi | `ÝÜKÇI` | Maşyna ýüklemek | Sklad müdiri / Logist |
| `ÝÜKÇI` ýükledi | `WODITEL` | Harydy kabul etmek we ýola çykmak | Logist |
| `WODITEL` düşürdi | `GURNAÝJY` | Mebeli gurnamak (eger gerek bolsa) | Logist |
| `GURNAÝJY` brak/detal ýetmezçilik belledi | `REKLAMASIÝA / SERVIS` | Detal ýa-da remont çözüwi | Kommersiýa direktory |
| Dostawka tamamlandy | `SATYJY` | Müşderiden feedback almak | — |

---

## 9. Rugsatlar (RBAC) we Maglumat çägi (Data Scope)

Häzirki CRM-de **56 bölüm × 5 hereket** matriçasy (`src/lib/access.ts`) taýýar. Muňa goşmaça hökmünde backend her ulanyjy üçin **Maglumat çägini (`data_scope`)** hem berjaý etmeli:

| `data_scope` derejesi | Näme görýär | Mysal rollar |
|---|---|---|
| `own` | Diňe öz döreden / özüne berkidilen ýazgylar | Satyjy, Woditel, Ýükçi, Gurnaýjy |
| `team` | Öz brigadasynyň ýazgylary | Brigadir, Uly satyjy |
| `department` | Öz bölüminiň maglumatlary | Sklad müdiri, Logistika ýolbaşçysy |
| `branch` | Öz filialynyň / magaziniň ähli maglumatlary | Magazin müdiri, Kassir, Filial direktory |
| `all` | Bütin firmanyň ähli filiallary | Başlyk, Baş buhgalter, Kommersiýa direktory, Rewizor |

> **Aýratyn gadagançylyklar (Hard Rules):**
> - Satyjy özbaşdak tölegi «tölendi» diýip belläp **bilmeýär**.
> - Kassir harydyň bahasyny ýa-da skidkasyny üýtgedip **bilmeýär**.
> - Özüne düşýän baha (`cost_price`) we arassa peýda (`net_profit`) diňe `BOSS`, `BUHGALTER` we ýörite rugsatly `KOMMERSIYA_DIR` üçin açyk.

---

## 10. Mebel CRM-de 16 möhüm ýagdaýyň (Edge Cases) çözgüt mehanizmi

| № | Ýagdaý | CRM-däki iş düzgüni |
|---|---|---|
| 1 | Awans berdi, soň pikirini üýtgetdi | `RefundRequest` açylýar → Başlyk tassyklaýar → Rezerv boşadylýar → Kassir gaýtaryş çykyşyny edýär → Tiger nobatyna düşýär |
| 2 | 5 harytdan diňe 3-si eltilýär | Zakaz birnäçe `DeliveryTrip` (reýs) we `OrderItem` derejesinde bölekleýin eltilýär (`partially_fulfilled`) |
| 3 | Bir zakaz 2 skladdan ýygnalýar | Her `OrderItem` öz `source_warehouse_id`-sine eýe; iki sklada aýratyn ýygnama tabşyrygy gidýär ýa-da transfer edilýär |
| 4 | Witrinalyk mebel satylýar | Haryt `stock_bucket = showroom` (witrina) görnüşinde satylýar; aýratyn skidka/ýagdaý belligi goýulýar |
| 5 | Müşderi 1 aý skladda saklatmak isleýär | `Order.storage_until` senesi goýulýar; haryt `reserved_storage` bucket-da durýar, möhlet golaýlanda Logiste we Satyjya duýduryş gidýär |
| 6 | Haryt ýolda döwüldi | Woditel foto bilen `Incident/Reclamation` açýar → Sklad/Servis çözýär → Ýerine täze haryt ýa-da remont → Jogapkär etap hasabatda görünýär |
| 7 | Mebel gapydan sygmaýar | `delivery_status = failed` (sebäp: `door_fit_issue`) → Sklada gaýtaryş akty → Müşderi bilen çalyşmak ýa-da gaýtaryş |
| 8 | Müşderi öýünde ýok | `delivery_status = rescheduled` → Gaýtadan dostawka tölegi/senesi Logist tarapyndan bellenýär |
| 9 | Bir detal ýetmeýär | Gurnaýjy `MissingPartTicket` açýar → Sklad/Üpjünçilik detaly tapyp 2-nji sapar gurnama tabşyrygyny döredýär |
| 10 | Müşderi başga reňke çalyşmak isleýär | Köne `OrderItem` rezervi boşadylýar, täze SKU/reňk rezerv edilýär, baha tapawudy bar bolsa Kassa goşmaça töleg/gaýtaryş gidýär |
| 11 | Satyldy, ýöne Tiger-de geçirilmedi | Buhgalteriň **Swerka panelinde** we Tiger nobatynda gyzyl duýduryş (`pending > 24h`) görünýär |
| 12 | 2 satyjy bir wagtda soňky harydy satjak bolýar | Backend-de `SELECT FOR UPDATE` + wagtlaýyn **Rezerv (StockReservation)** (meselem, 30 min / 24 sagat) arkaly atomar bloklama |
| 13 | Galan puly dostawka wagty töleýär | Woditele `collect_on_delivery_amount` görünýär → Woditel puly alandygyny belleýär → Kassire tabşyrýança woditeliň üstünde bergi (`driver_cash_holding`) hökmünde durýar |
| 14 | Haryt gaýtaryldy, satyjynyň bonusy öň tölenipdi | `BonusLedger`-de **otrisatel düzediş (`clawback`)** ýazylýar we indiki aýyň bonusyndan awtomatiki aýrylýar |
| 15 | Skladda galyndy bar, hakykatda ýok | `DiscrepancyAlert` + gyssagly inwentarizasiýa tabşyrygy → Rewizor/Başlyk barlaýar → Spisaniýa ýa-da jogapkärçilik |
| 16 | Zakazy başga filiala geçirmek | `Order.branch_id` üýtgedilýär, transfer dokumenti we degişli filialyň logistine täze tabşyryk döredilýär |

---

## 11. Häzirki CRM proýekti boýunça Swerka we Açyk Biznes Soraglary

### 11.1. Häzirki proýektde eýýäm taýýar zatlar (Faktiki ýagdaý)
- **11 taýýar rol paneli:** `BOSS`, `KOMMERSIYA_DIR`, `LOGISTIKACY`, `SKLADCY`, `SATYJY`, `KASSIR`, `BUHGALTER`, `ELTIP_BERIJI`, `HR`, `UPJUNCILIK`, `TIGER_OPERATOR`.
- **Frontend:** 90+ ekran, 56 bölüm × 5 hereketlik dinamiki RBAC (`src/lib/access.ts`), global işgärler çaty, bildirişler, Başlyk AI kömekçisi.
- **Backend (Django + DRF):** `crm`, `logistics`, `purchasing`, `hr`, `attendance`, `chat`, `tiger` (MSSQL read-only), `users` (RBAC, sessiýa gözegçiligi).
- **Zakazyň häzirki etaplary:** `PENDING_PAYMENT` → `PAID` → `PREPARED` → `LOADED` → `ON_WAY` → `INSTALLED` → `COMPLETED` (ýa-da `REJECTED`).

### 11.2. Indiki ädimde firmaňyzdan takyklamaly 5 esasy sorag
Backend we frontend-i indiki tapgyra sazlamazdan öň şu 5 soragyň jogabyny bermegiňiz ýeterlik:
1. **Firmanyň gurluşy:** Näçe magaziniňiz, näçe skladyňyz we näçe kassaňyz bar? Merkezi sklad barmy?
2. **Mebel görnüşi:** Diňe taýýar mebel satýarsyňyzmy ýa-da öz önümçiligiňiz / individual zakazlar (ölçeg + dizaýner) hem barmy?
3. **Logo Tiger:** Haryt galyndylary we bahalar häzir 100% Logo Tiger-de ýöredilýärmi? Geljekde göni API/ýazmak integrasiýasy gerekmi ýa-da `TIGER_OPERATOR` nobaty bilen dowam ediljekmi?
4. **Dostawka:** Woditel, ýükçi we gurnaýjy aýratyn adamlarmy? Woditel müşderiden galan puly (nagt) alyp bilýärmi?
5. **Skidka we awans düzgünleri:** Skidka limitleri (0–3%, 3–5%, 5–10%, 10%+) we awans bilen zakaz açmak / bölekleýin töleg şertleri siziň firmaňyzda nähili?
