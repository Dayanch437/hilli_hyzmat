# Saýlan Mebel CRM / ERP — Umumy Işleýiş Mehanizmi we Biznes-Proses Swerkasy

> **Tassyklanan firma gurluşy (2026-12-26):**  
> **2 Magazin** · **1 Merkezi Sklad** · **1 Kassa** · **Taýýar mebel + Öz önümçilik + Individual zakazlar** · **Woditel / Ýükçi / Gurnaýjy aýratyn adamlar (Woditel pul almaýar)** · **Logo Tiger integrasiýasy meýilleşdirilýär** · **Skidka we awans soňky tapgyra geçirildi.**  
> **Ýörelge (`Ponytail`):** Diňe häzir gerek bolan real prosesler girizildi; artykmaç (köp kassa, köp sklad, woditel COD) çylşyrymlylyk aýryldy we haçan goşulmalydygy bellendi.  
> **Backend tehniki gollanmasy:** [BACKEND_BUSINESS_PROCESS_SPEC.md](./BACKEND_BUSINESS_PROCESS_SPEC.md)

---

## 1. Firmanyň dolandyryş shemasy (Real gurluş boýunça)

Häzirki CRM-de **11 taýýar panel** we backend-de **16 sany rol** (şol sanda `Suruji`, `Yukci`, `Operator Onumculik`) eýýäm bar. Real firmaňyzyň gurluşy:

```mermaid
flowchart TD
    A["Başlyk / Firma eýesi ✅ (BOSS)"]
    A --> B["Kommersiýa direktory ✅ (KOMMERSIYA_DIR)"]
    A --> C["Baş buhgalter ✅ (BUHGALTER)"]
    A --> D["Kadrlar bölümi ✅ (HR)"]
    A --> E["Logistika / Import ✅ (LOGISTIKACY)"]
    A --> F["Skladçy (1 Merkezi Sklad) ✅ (SKLADCY)"]
    A --> P0["Önümçilik operatory ⚙️ (Backend roly bar: Operator Onumculik)"]

    B --> G["Magazin 1 & Magazin 2 — Satyjylar ✅ (SATYJY)"]
    B --> Z["Dizaýner / Zamerşik ❌ (Individual zakaz üçin goşulmaly)"]
    B --> J["Üpjünçilik / Satyn alyş ✅ (UPJUNCILIK)"]

    C --> K["Kassir (1 Umumy Kassa) ✅ (KASSIR)"]
    C --> M["Logo Tiger operatory ✅ (TIGER_OPERATOR)"]

    E --> N["Şäheriçi Dostawka Logisti ❌ (Import-dan aýratyn bölüm)"]
    N --> O["Woditel ⚙️ (Backend: Suruji — aýratyn adam)"]
    N --> P["Ýükçi ⚙️ (Backend: Yukci — aýratyn adam)"]
    N --> Q["Mebel gurnaýjy ❌ (Aýratyn rol goşulmaly)"]
```

> **Ponytail belligi:** Häzir 1 sklad we 1 kassa bolandygy üçin `Sklad müdiri`, `Filial direktory`, `Marketing`, `Call center` aýratyn modul hökmünde gurulmaýar — olaryň işi häzirki `BOSS`, `KOMMERSIYA_DIR` we `SKLADCY` panellerinde ýerine ýetirilýär (firma ulalanda RBAC arkaly aýratyn rol goşulýar).

---

## 2. Esasy bölümleriň swerkasy (Häzirki ýagdaý vs. Real zerurlyk)

| № | Bölüm | Häzirki CRM ýagdaýy | Real firma üçin indiki ädim |
|---|---|---|---|
| 1 | **Başlyk paneli (`BOSS`)** | ✅ Taýýar | 2 magaziniň satuwyny aýratyn görmek, reklamasiýa we önümçilik statusyny görmek |
| 2 | **Satuw bölümi (`SATYJY` + `KOMMERSIYA_DIR`)** | ✅ Taýýar | 2 magaziniň (`branch`) belligi; zakaz görnüşini saýlamak (`Taýýar` / `Öz önümçilik` / `Individual`) |
| 3 | **Individual zakaz & Öz önümçilik** | ⚙️ Backend-de diňe `Operator Onumculik` roly bar | **Täze akym:** Ölçeg (zamer) → Çyzgy/baha → Önümçilik etaplary (kesim, ýygnaýyş, OTK) → Sklada tabşyrmak |
| 4 | **Müşderiler bazasy** | ⚙️ Bölekleýin | Telefon boýunça gözleg we müşderiniň ähli zakaz/reklamasiýa taryhy |
| 5 | **Kassa (1 Umumy Kassa — `KASSIR`)** | ✅ Taýýar | Ähli töleg diňe 1 kassadan geçýär (woditel pul almaýar). *Awans we bölekleýin töleg soňky tapgyrda.* |
| 6 | **Buhgalteriýa (`BUHGALTER`)** | ✅ Taýýar | **Swerka paneli** (CRM vs Kassa vs Sklad vs Logo Tiger tapawutlary) |
| 7 | **Logo Tiger (`TIGER_OPERATOR`)** | ✅ Read-Only + Nobat | **1-nji etap:** 5-statusly nobat. **2-nji etap (meýilleşdirilen):** Iki taraplaýyn göni API/ýazmak integrasiýasy |
| 8 | **Sklad (1 Merkezi Sklad — `SKLADCY`)** | ✅ Taýýar | **Korobka komplektasiýasy (1/5..5/5)**, atomar rezerv, witrina/brak/taýýar aýratyn galyndylar |
| 9 | **Logistika & Dostawka** | ⚙️ Import taýýar; Şäheriçi ýok | Şäheriçi dostawka planlamasy (reýs + 3 aýratyn adam: **Woditel**, **Ýükçi**, **Gurnaýjy**) |
| 10 | **Reklamasiýa & Servis** | ❌ Ýok | Brak, ýetmeýän detal, gapydan sygmazlyk, gaýtaryş üçin ýönekeý tiket ulgamy |
| 11 | **Üpjünçilik (`UPJUNCILIK`)** | ✅ Taýýar | Önümçilik üçin çig mal (MDF, furnitura, mata) we taýýar haryt satyn alyşy |
| 12 | **Kadrlar (`HR`) & Bonus** | ✅ Taýýar | Backend-de gatnaşyk/otpuska API-ni açmak; ýükçi/gurnaýjy edilen iş sany boýunça hasabat |
| 13 | **Inwentarizasiýa (`SKLADCY/audit`)** | ✅ Taýýar | Ştrihkod skanirleme bilen galyndy swerkasy |
| 14 | **Howpsuzlyk (RBAC)** | ✅ 56 bölüm × 5 hereket | `data_scope` (`own` / `branch` / `all`) we möhüm hereketler üçin `AuditLog` |
| 15 | **Skidka we Awans syýasaty** | ⏸️ **Soňky tapgyr** | Häzirki ýönekeý `DiscountRequest` we doly töleg tertibi saklanýar; köp basgançakly skidka we awans soň goşular |

---

## 3. Proýektiň umumy işleýiş mehanizmi (4 esasy akym)

### 3.1. Taýýar mebel satuwy (2 Magazin → 1 Kassa → 1 Sklad → 3 Aýratyn Dostawka Roly)

```mermaid
flowchart TD
    A["Müşderi Magazin 1 ýa-da 2-ä geldi"] --> B["SATYJY: 1 Sklad galyndysyny barlaýar"]
    B --> C["SATYJY: Atomar Rezerv + Zakaz döredýär (Magazin 1/2 belligi bilen)"]
    C --> D["KASSIR (1 Umumy Kassa): Tölegi kabul edýär"]
    D --> E["TIGER_OPERATOR / Tiger API: Satuw Logo Tiger-e geçýär"]
    D --> F["LOGIST: Reýs belleýär (Woditel + Ýükçi + Gurnaýjy aýratyn)"]
    F --> G["SKLADCY: Korobkalary barlaýar (1/5..5/5) -> Taýýar"]
    G --> H["ÝÜKÇI: Maşyna ýükleýär we tassyklaýar"]
    H --> I["WODITEL: Kabul edýär -> Adrese eltip düşürýär (PUL ALMAÝAR)"]
    I --> J{"Gurnama gerekmi?"}
    J -->|Hawa| K["GURNAÝJY: Mebeli gurnaýar -> Foto & Müşderi goly"]
    J -->|Ýok| L["Müşderi kabul edýär (Foto & Gol)"]
    K --> M{"Brak / Detal ýetmezçilik barmy?"}
    L --> M
    M -->|Ýok| N["Zakaz ýapylýar -> Bonus hasaplanýar"]
    M -->|Hawa| O["REKLAMASIÝA açylýar"]
```

### 3.2. Öz önümçilik we Individual zakaz akymy (Täze — Real biznes üçin)

```mermaid
flowchart TD
    A["SATYJY: Individual zakaz açýar"] --> B["ZAMERŞIK / DIZAÝNER: Ölçeg alýar, çyzgy we smeta taýýarlaýar"]
    B --> C["Müşderi çyzgyny we bahany tassyklaýar"]
    C --> D["KASSIR (1 Umumy Kassa): Tölegi kabul edýär"]
    D --> E["ÖNÜMÇILIK OPERATORY: Önümçilik buýrugy (PRD-*) açýar"]
    E --> F{"Çig mal (MDF/furnitura) skladda barmy?"}
    F -->|Ýok| G["UPJUNCILIK: Çig mal satyn alýar (TL -> PO -> ACT)"]
    G --> H["Önümçilik: Kesim -> Ýygnaýyş -> Hil barlagy (OTK)"]
    F -->|Hawa| H
    H --> I["SKLADCY (1 Merkezi Sklad): Taýýar önümi korobkalap kabul edýär"]
    I --> J["LOGIST -> ÝÜKÇI -> WODITEL -> GURNAÝJY (3.1 akym bilen eltilýär)"]
```

### 3.3. Üpjünçilik (`UPJUNCILIK`) we Daşary ýurt Importy (`LOGISTIKACY`)
- **Içerki satyn alyş (`UPJUNCILIK`):** `TL-*` (Talapnama) → 3 baha deňeşdirmek (`PO-*`) → `BOSS` → `KOMMERSIYA_DIR` → Töleg (`HF-*`) → Kabul ediş akty (`ACT-*`) → `SKLADCY` (1 Merkezi Sklad).
- **Import (`LOGISTIKACY`):** `IMP-*` (`Önümçilikde` → `Ýolda` → `Gümrükde` → `Skladda`) → Inwoýs swerka → Özüne düşýän baha (Landed Cost) → `BOSS` satuw bahasyny tassyklaýar → `SKLADCY` & `TIGER_OPERATOR`.

### 3.4. Logo Tiger Integrasiýa Strategiýasy (2 Etaply)
- **Etap 1 (Häzirki işläp duran):** CRM Logo Tiger MSSQL-den diňe okaýar (`pymssql`). CRM-däki her dokument (`Order`, `StockMovement`, `FinanceEntry`, `PriceChange`, `ProductionOrder`) `TIGER_OPERATOR` nobatyna düşýär (`pending` → `in_review` → `synced` / `error` → `reconciled`).
- **Etap 2 (Meýilleşdirilen göni integrasiýa):** Logo Tiger-iň resmi ýazma gatlagy (Logo REST / Tiger Objects / XML-import köprüsi) arkaly tassyklanan satuw, sklad giriş/çykyş we önümçilik çykyşlary awtomatiki Tiger-e geçirilýär; `TIGER_OPERATOR` bolsa diňe `error` ýagdaýlaryny we swerkany dolandyrýar.

---

## 4. Rollar boýunça jogapkärçilik we berk gadagançylyklar (Hard Rules)

| Rol | Esasy işi | Gadagançylyk (Edip bilmeli däl) |
|---|---|---|
| **Satyjy (`SATYJY`)** | Magazin 1/2-de satuw we individual zakaz açmak, rezerv goýmak | Tölegi «tölendi» diýip belläp **bilmeýär**; özüne düşýän bahany **görmeýär** |
| **Zamerşik / Dizaýner** | Ölçeg almak, çyzgy we material sanawyny goşmak | Bahany özbaşdak tassyklap ýa-da pul alyp **bilmeýär** |
| **Önümçilik (`Operator Onumculik`)** | Önümçilik buýrugyny (`PRD-*`) ýöretmek, çig mal talap etmek, OTK-dan geçirmek | Müşderi puluny ýa-da satuw bahasyny üýtgedip **bilmeýär** |
| **Kassir (`KASSIR` — 1 Kassa)** | Ähli tölegleri kabul etmek, Z-Atçot, kassa swerkasy | Harydyň bahasyny üýtgedip **bilmeýär** |
| **Skladçy (`SKLADCY` — 1 Sklad)** | Haryt kabul etmek, rezerv, korobka komplektasiýasy (1/5..5/5), inwentarizasiýa | Tölegsiz zakazy (ýa-da doly komplektlenmedik korobkany) çykaryp **bilmeýär** |
| **Logist (Dostawka)** | Reýs düzmek, maşyn + **Woditel** + **Ýükçi** + **Gurnaýjy** bellemek, wagt ylalaşmak | Kassa puluna we bahalara degip **bilmeýär** |
| **Ýükçi (`Yukci`)** | Skladdan korobkalary sanap maşyna ýüklemek we adrese düşürmek | Pul alyp **bilmeýär**; diňe öz reýsini görýär |
| **Woditel (`Suruji`)** | Ýüklenen harydy kabul etmek, adrese eltip bermek, benzin/km hasabaty | **Müşderiden hiç hili pul alyp bilmeýär**; diňe öz reýsini görýär |
| **Mebel gurnaýjy (`Gurnayjy`)** | Mebeli gurnamak, foto almak, müşderiden gol almak, brak/detal habar bermek | Pul alyp **bilmeýär**; diňe öz gurnama zakazlaryny görýär |
| **Buhgalter (`BUHGALTER`)** | Maliýe, aýlyk, salgyt, **CRM vs Kassa vs Sklad vs Tiger Swerkasy** | — |
| **Logo Tiger Operatory** | Nobatdaky dokumentleri Tiger-e geçirmek we integrasiýa ýalňyşlyklaryny çözmek | Zakaz bahasyny üýtgedip **bilmeýär** |
| **Başlyk (`BOSS`)** | Ähli 2 magazin, 1 sklad, 1 kassa, önümçilik we dostawka kontroly, tassyklamalar, RBAC | — |

---

## 5. Köp ölçegli statuslar (Aýratyn saklanýan 8 status)

Bir zakazda (esasanam individual/önümçilik zakazynda) ähli bölümleriň işi biri-birinden garaşsyz görünmeli:

| Status meýdany | Bahalary |
|---|---|
| `order_status` | `draft` → `confirmed` → `completed` / `cancelled` |
| `payment_status` | `unpaid` → `paid` → `refunded` *(soň: `deposit_paid`, `partially_paid`)* |
| `production_status` | `not_required` / `measuring` → `design_approved` → `in_production` → `qc_passed` → `handed_to_warehouse` |
| `warehouse_status` | `pending` → `reserved` → `picking` → `ready_to_load` → `loaded` |
| `delivery_status` | `unscheduled` → `scheduled` → `in_transit` → `arrived` → `delivered` / `rescheduled` / `failed` |
| `assembly_status` | `not_required` / `pending` → `in_progress` → `completed` / `issue_reported` |
| `tiger_status` | `pending` → `in_review` → `synced` / `error` → `reconciled` |
| `reclamation_status` | `none` → `open` → `in_service` → `resolved` |

---

## 6. Mebel biznesindäki esasy ýagdaýlaryň (Edge Cases) çözgüdi

- **Iki satyjy (Magazin 1 we 2) bir wagtda soňky harydy satjak bolýar:** 1 merkezi skladda atomar `StockReservation` (`SELECT FOR UPDATE`) arkaly ilkinji rezerv eden alýar, ikinjisine «galyndy ýok» çykýar.
- **Şkaf 5 korobkadan ybarat, 5/5 ýok:** Skladçy 5 korobkanyň ählisini bellemese zakaz `ready_to_load` bolmaýar.
- **Witrinalyk mebel satylýar:** `stock_bucket = showroom` + haýsy magaziniň (`Magazin 1` ýa-da `Magazin 2`) witrinasyndadygy bellenýär.
- **Müşderi mebeli 1 aý skladda saklatmak isleýär:** `storage_until` senesi goýulýar, haryt rezervde durýar, möhlet golaýlanda duýduryş gidýär.
- **Haryt ýolda döwüldi / gapydan sygmady / müşderi öýünde ýok / detal ýetmeýär:** Her etapda (`Ýükçi → Woditel → Gurnaýjy`) kabul-tabşyryk ýazylýar (`DeliveryEvent`); problema çykanda foto + sebäp kody bilen `Reclamation` ýa-da `rescheduled` açylýar.
- **Müşderi puluny dostawka wagty bermek isleýär:** **Gadagan** — woditel pul almaýar; müşderi tölegi öňünden 1 kassada (ýa-da bank geçirim bilen) tölemeli.
- **Skidka we awans bilen bagly ýagdaýlar:** Soňky tapgyrda aýratyn reglament bilen goşular.
