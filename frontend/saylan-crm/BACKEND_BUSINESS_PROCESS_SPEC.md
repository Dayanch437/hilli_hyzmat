# Saýlan Mebel CRM / ERP — Backend Tehniki Dokumentasiýasy (Biznes-Proseslere görä sazlama gollanmasy)

> **Kime niýetlenen:** Backend işläp düzüji (Django / DRF — `hilli_hyzmat/backend/`).  
> **Esasy şertnama bilen baglanyşyk:** Bu dokument bar bolan [BACKEND_API_CONTRACT.md](./BACKEND_API_CONTRACT.md) şertnamasynyň üstüni **mebel biznesiniň doly CRM/ERP logikasy** boýunça ýetirýär. Bar bolan işläp duran endpointleri döwmezden (backward-compatible), ulgamy tapgyrlaýyn giňeltmek üçin taýýarlandy.

---

## 0. Häzirki Backend Arhitekturasynyň gysgaça syn (Baseline)

Häzirki backend (`hilli_hyzmat/backend/`) şu modullardan ybarat:
- `apps/users`: `Staff`, `Role`, `Panel` (11 panel), `AccessKey` (10 sany köne switch — **56 bölüm × 5 hereket `access` JSON-a geçirilmeli**).
- `apps/crm`: `Lead`, `Order` (1 sany umumy `status`, 1 harytlyk setir), `OrderPhoto`, `ZReport`, `Delivery`, `StockMovement`, `ItemPlace`, `InventoryCount`, `CountLine`, `Vehicle`, `VehicleIssue`, `ToolsCheck`, `FinanceEntry`, `DiscountRequest`, `ItemPolicy`, `PriceChange`, `SalesTarget`, `BonusRule`, `BonusApproval`, `BonusAward`, `Customer`, `Contract`.
- `apps/logistics`: Daşary ýurt importy (`Shipment`, `ShipmentLine`, `ShipmentExpense`, `ImportSettings`).
- `apps/purchasing`: Içerki satyn alyş (`Supplier`, `PurchaseRequest`, `PurchaseOrder`, `Quote`, `PurchasePayment`, `ReceivingAct`).
- `apps/hr`: `Task`, `TaskProgress`, `ChecklistTemplate`, `ChecklistEntry`, `EmployeeFile`, `EmployeeDocument`, `Vacancy`, `Candidate`.
- `apps/tiger`: Logo Tiger MSSQL **Read-Only** (`pymssql`) + `api/v1/crm/tiger_queue.py`.

---

## 1. Maglumat Bazasy (Database Schema) — Goşulmaly we Giňeldilmeli Modeller

### 1.1. Filiallar we Skladlar (`apps/org` ýa-da `apps/crm`)
Köpsanly magazin, kassa we sklad goldawy üçin:

```python
class Branch(BaseModel):
    code = models.CharField(max_length=32, unique=True)       # "ASH-01", "MRY-01"
    name = models.CharField(max_length=255)
    city = models.CharField(max_length=100, blank=True)
    address = models.TextField(blank=True)
    tiger_branch_nr = models.IntegerField(null=True, blank=True)
    is_active = models.BooleanField(default=True)

class Warehouse(BaseModel):
    code = models.CharField(max_length=32, unique=True)       # "WH-CENTRAL", "WH-SHOWROOM-1"
    name = models.CharField(max_length=255)
    branch = models.ForeignKey(Branch, on_delete=models.PROTECT, null=True, blank=True)
    is_central = models.BooleanField(default=False)
    tiger_warehouse_nr = models.IntegerField(null=True, blank=True)

class CashRegister(BaseModel):
    code = models.CharField(max_length=32, unique=True)
    name = models.CharField(max_length=255)
    branch = models.ForeignKey(Branch, on_delete=models.PROTECT)
    tiger_safe_code = models.CharField(max_length=64, blank=True)
```

- `Staff` modeline goşulmaly meýdanlar:
  - `branch = ForeignKey(Branch, null=True, blank=True)`
  - `manager = ForeignKey("self", null=True, blank=True, related_name="subordinates")` (`BACKEND_API_CONTRACT.md` 2.5-nji bölüm)
  - `data_scope = CharField(choices=["own", "team", "department", "branch", "all"], default="own")`
  - `access_status = CharField(choices=["pending_boss", "active", "suspended"], default="pending_boss")`

---

### 1.2. Köp ölçegli Zakaz (`Order`) + Köp harytlyk setirler (`OrderItem`) + Korobka komplektasiýasy

Häzirki `Order` diňe 1 haryt (`item_code`, `quantity`) we 1 `status` saklaýar. Ony backward-compatible edip şeýle giňeltmeli:

#### A) `Order` modeline 8 sany garaşsyz status goşmak
```python
order_status       = CharField(choices=["draft", "confirmed", "partially_fulfilled", "completed", "cancelled"])
payment_status     = CharField(choices=["unpaid", "deposit_paid", "partially_paid", "paid", "refund_pending", "refunded"])
warehouse_status   = CharField(choices=["pending", "reserved", "picking", "partially_packed", "ready_to_load", "loaded"])
delivery_status    = CharField(choices=["unscheduled", "scheduled", "in_transit", "arrived", "delivered", "rescheduled", "failed"])
assembly_status    = CharField(choices=["not_required", "pending", "in_progress", "completed", "issue_reported"])
tiger_status       = CharField(choices=["pending", "in_review", "synced", "error", "reconciled"])
reclamation_status = CharField(choices=["none", "open", "in_service", "resolved", "refunded"])
bonus_status       = CharField(choices=["pending", "eligible", "approved", "paid", "clawed_back"])

# Goşmaça möhüm meýdanlar:
branch             = ForeignKey(Branch, null=True, blank=True)
customer           = ForeignKey(Customer, null=True, blank=True)
delivery_fee       = DecimalField(max_digits=14, decimal_places=2, default=0)
assembly_fee       = DecimalField(max_digits=14, decimal_places=2, default=0)
total_amount       = DecimalField(max_digits=14, decimal_places=2, default=0)
paid_amount        = DecimalField(max_digits=14, decimal_places=2, default=0)
debt_amount        = DecimalField(max_digits=14, decimal_places=2, default=0)  # total_amount - paid_amount
storage_until      = DateField(null=True, blank=True)  # Müşderi skladda saklatmak islese
floor              = PositiveSmallIntegerField(null=True, blank=True)
has_elevator       = BooleanField(null=True, blank=True)
delivery_lat       = DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
delivery_lng       = DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
```
> **Bellik:** Köne frontend ekranlarynyň döwülmezligi üçin köne `status` meýdany 8 statusdan awtomatiki hasaplanyp (`sync_legacy_status()`) saklanylýar.

#### B) `OrderItem` we Korobka komplektasiýasy (`OrderItemPackage`)
Bir zakazda 5 dürli mebel, her mebelde bolsa 5 korobka (1/5..5/5) bolup bilýär:

```python
class OrderItem(BaseModel):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    item_code = models.CharField(max_length=64, db_index=True)
    item_name = models.CharField(max_length=255)
    color_variant = models.CharField(max_length=100, blank=True)
    dimensions = models.CharField(max_length=100, blank=True)
    source_warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT, null=True, blank=True)
    stock_bucket = models.CharField(
        max_length=20,
        choices=["free", "showroom", "inbound", "custom_order"],
        default="free",
    )
    quantity = models.PositiveIntegerField(default=1)
    unit_price = models.DecimalField(max_digits=14, decimal_places=2)
    discount_percent = models.DecimalField(max_digits=5, decimal_places=2, default=0)
    line_total = models.DecimalField(max_digits=14, decimal_places=2)
    boxes_per_unit = models.PositiveSmallIntegerField(default=1)  # mysal: şkaf = 5 korobka
    needs_assembly = models.BooleanField(default=False)

class OrderItemPackage(models.Model):
    """Komplektasiýa kontroly: 1/5, 2/5, ... 5/5. Ählisi 'packed' bolmasa haryt taýýar hasaplanmaýar."""
    order_item = models.ForeignKey(OrderItem, on_delete=models.CASCADE, related_name="packages")
    box_index = models.PositiveSmallIntegerField()      # 1..N
    box_total = models.PositiveSmallIntegerField()      # N
    barcode = models.CharField(max_length=100, blank=True, db_index=True)
    status = models.CharField(
        max_length=20,
        choices=["missing", "picked", "packed", "loaded", "delivered", "damaged"],
        default="missing",
    )
    scanned_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    scanned_at = models.DateTimeField(null=True, blank=True)
```

---

### 1.3. Tölegler, Awans, Garyşyk töleg we Kassa Smenasy (`OrderPayment`, `CashShift`)

```python
class CashShift(BaseModel):
    cash_register = models.ForeignKey(CashRegister, on_delete=models.PROTECT)
    cashier = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    opened_at = models.DateTimeField(default=timezone.now)
    closed_at = models.DateTimeField(null=True, blank=True)
    opening_cash = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    expected_cash = models.DecimalField(max_digits=14, decimal_places=2, default=0)
    counted_cash = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    difference_reason = models.TextField(blank=True)
    z_report = models.OneToOneField(ZReport, null=True, blank=True, on_delete=models.SET_NULL)

class OrderPayment(TigerEntry):
    """Bir zakaz boýunça birnäçe töleg (awans + bölekleýin + garyşyk nagt/kart + gaýtaryş)."""
    order = models.ForeignKey(Order, on_delete=models.PROTECT, related_name="payments")
    cash_shift = models.ForeignKey(CashShift, on_delete=models.PROTECT, null=True, blank=True)
    kind = models.CharField(max_length=20, choices=["advance", "partial", "final", "cod_driver", "refund"])
    method = models.CharField(max_length=20, choices=PaymentMethod.choices)
    amount = models.DecimalField(max_digits=14, decimal_places=2)  # gaýtaryş bolsa minus ýa-da kind='refund'
    collected_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    handed_to_cashier_at = models.DateTimeField(null=True, blank=True)  # Woditel puly kassa tabşyranda
    receipt_no = models.CharField(max_length=64, blank=True)
```

> **Kassa howpsuzlyk düzgüni:** `OrderPayment` döretmek diňe `KASSIR` (ýa-da `cod_driver` üçin `ELTIP_BERIJI` — kassa tabşyrýança bergi hasabynda durýar) üçin açyk. `SATYJY` hiç hili töleg döredip bilmeýär (`403`).

---

### 1.4. Sklad Rezerwi we 7 görnüşli Galyndy (`StockReservation`, `StockBucket`)

Iki satyjynyň bir wagtda soňky harydy satmagynyň (race condition) öňüni almak üçin:
```python
class StockReservation(BaseModel):
    item_code = models.CharField(max_length=64, db_index=True)
    warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT)
    order = models.ForeignKey(Order, on_delete=models.CASCADE, null=True, blank=True)
    reserved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField()
    bucket = models.CharField(max_length=20, choices=["order_reserve", "storage_hold", "showroom_hold"])
    expires_at = models.DateTimeField(null=True, blank=True)  # tölenmedik zakaz üçin awto-boşatmak
    is_active = models.BooleanField(default=True, db_index=True)
```
**Erkin galyndy formulasy (Atomic):**
`free_qty = tiger_on_hand_qty - active_reservations_qty - showroom_qty - damaged_qty - packed_for_delivery_qty`
Rezerv döredilende `transaction.atomic()` + `select_for_update()` ulanylmaly; eger `free_qty < requested_qty` bolsa `409 Conflict (code: "insufficient_stock")` gaýtarylmaly.

---

### 1.5. Şäheriçi Dostawka Reýsi, Brigada we Etap Žurnaly (`DeliveryTrip`, `DeliveryEvent`)

Bir zakaz 2 reýsde eltilip bilner (mysal: 5 harytdan 3-si şu gün, 2-si ertir):
```python
class DeliveryTrip(BaseModel):
    code = models.CharField(max_length=32, unique=True)  # "TRP-2026-001"
    scheduled_date = models.DateField(db_index=True)
    time_slot = models.CharField(max_length=50, blank=True)  # "10:00–13:00"
    vehicle = models.ForeignKey(Vehicle, on_delete=models.PROTECT, null=True, blank=True)
    driver = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="trips_driven", null=True)
    loaders = models.ManyToManyField(settings.AUTH_USER_MODEL, related_name="trips_loaded", blank=True)
    assemblers = models.ManyToManyField(settings.AUTH_USER_MODEL, related_name="trips_assembled", blank=True)
    planned_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    status = models.CharField(max_length=20, choices=["planned", "loading", "in_transit", "completed", "cancelled"])
    odometer_start = models.PositiveIntegerField(null=True, blank=True)
    odometer_end = models.PositiveIntegerField(null=True, blank=True)
    fuel_liters = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)

class DeliveryEvent(models.Model):
    """Her etapda kim, haçan, kimden-kime tabşyrdy (Chain of Custody)."""
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="delivery_events")
    trip = models.ForeignKey(DeliveryTrip, on_delete=models.SET_NULL, null=True, blank=True)
    stage = models.CharField(max_length=30)  # scheduled, picked, qc_passed, loaded, departed, arrived, unloaded, assembled, accepted, failed
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    handed_from = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    handed_to = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    duration_seconds = models.PositiveIntegerField(null=True, blank=True)
    reason_code = models.CharField(max_length=50, blank=True)  # door_fit_issue, customer_absent, transit_damage, missing_part
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
```

---

### 1.6. Reklamasiýa, Gaýtaryş we Servis (`Reclamation`, `RefundRequest`)

```python
class Reclamation(BaseModel):
    code = models.CharField(max_length=32, unique=True)  # "REK-2026-001"
    order = models.ForeignKey(Order, on_delete=models.PROTECT, related_name="reclamations")
    order_item = models.ForeignKey(OrderItem, on_delete=models.SET_NULL, null=True, blank=True)
    kind = models.CharField(max_length=30, choices=["damage", "missing_part", "wrong_color", "factory_defect", "customer_return"])
    fault_stage = models.CharField(max_length=30, blank=True)  # warehouse, loading, transit, assembly, supplier
    status = models.CharField(max_length=20, choices=["open", "inspecting", "in_service", "resolved", "rejected"])
    assigned_to = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    description = models.TextField()
    resolution_note = models.TextField(blank=True)

class RefundRequest(Decision):
    """Pul gaýtaryşy — Başlyk tassyklamasa Kassir pul berip bilmeýär."""
    order = models.ForeignKey(Order, on_delete=models.PROTECT, related_name="refund_requests")
    reclamation = models.ForeignKey(Reclamation, on_delete=models.SET_NULL, null=True, blank=True)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    reason = models.TextField()
    requested_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    clawback_bonus = models.BooleanField(default=True)  # Satyjynyň öňki bonusyndan aýyrmak
```

---

### 1.7. Köp basgançakly Skidka Tassyklama we Awtomatiki Tabşyryk (`DiscountPolicy`, `HandoffTask`)

- **Skidka limitleri (`CompanySettings.values["discount_tiers"]`):**
  ```json
  [
    { "maxPercent": 3, "approverRole": "SATYJY" },
    { "maxPercent": 5, "approverRole": "MAGAZIN_MUDIRI" },
    { "maxPercent": 10, "approverRole": "KOMMERSIYA_DIR" },
    { "maxPercent": 100, "approverRole": "BOSS" }
  ]
  ```
  `POST /seller/discount-requests` çagyrylanda backend `percent`-e görä `required_approver_role`-y awtomatiki belleýär.
- **Awtomatiki tabşyryk (`HandoffTask` — bar bolan `hr.Task` modelini giňeltmek):**
  - `trigger_event` (`order_created`, `payment_confirmed`, `delivery_scheduled`, `order_packed`, `order_loaded`, `reclamation_opened`)
  - `related_order = ForeignKey(Order, null=True, blank=True)`
  - `sla_minutes = PositiveIntegerField(default=60)`
  - `escalate_to = ForeignKey(Staff, null=True, blank=True)` (Celery / cron SLA geçende eskalasiýa bildirişi ugradýar).

---

### 1.8. Umumy Audit Log (`AuditLog`)
Ähli duýgur hereketler (baha üýtgetmek, skidka, spisaniýa, pul gaýtaryşy, rol/rugsat üýtgetmek, işgär ýapmak) üçin üýtgedilmeýän (append-only) žurnal:
- `actor`, `action`, `model_name`, `object_id`, `before_json`, `after_json`, `ip_address`, `created_at`.

---

## 2. RBAC (56 Bölüm × 5 Hereket) we Maglumat Çägi (Data Scope)

1. **`Role.access` we `Staff.access_override`** meýdanlary `BACKEND_API_CONTRACT.md` 2.4-nji bölümdäki formaty saklamaly:
   ```json
   {
     "seller.sales": ["view", "edit"],
     "cashier.z-report": ["view", "approve", "export"],
     "boss.approvals": ["view", "approve"]
   }
   ```
2. **DRF Permission Class (`HasSectionAccess`):** Her view öz `section_id` we `action` (`view`, `edit`, `approve`, `export`, `delete`) bahasyny görkezýär. `BOSS` (ýa-da `is_superuser`) ähli bölümlere girýär; beýlekiler üçin `access[section_id]` barlanýar.
3. **QuerySet Filtering (`ScopeFilterMixin`):**
   - `own` → `qs.filter(seller=user)` ýa-da `qs.filter(driver=user)`
   - `team` → `qs.filter(Q(seller=user) | Q(seller__manager=user))`
   - `department` → `qs.filter(department=user.hr_file.department)`
   - `branch` → `qs.filter(branch=user.branch)`
   - `all` → filtrsiz.

---

## 3. Goşulmaly API Endpointler (Täze ERP Modullary)

> Bar bolan 265 endpointiň doly sanawy [BACKEND_API_CONTRACT.md](./BACKEND_API_CONTRACT.md) faýlynda bar. Aşakdakylar diňe şu biznes-proses dokumenti boýunça **täze goşulmaly** endpointlerdir (trailing slash **ýok**):

### 3.1. Zakaz, Rezerv we Komplektasiýa
| Method | Path | Rol | Beýany |
|---|---|---|---|
| `POST` | `/inventory/reserve` | `SATYJY` | Harydy wagtlaýyn rezerv etmek (`SELECT FOR UPDATE`) |
| `DELETE` | `/inventory/reserve/:id` | `SATYJY`, `SKLADCY` | Rezerwi boşatmak |
| `GET` | `/inventory/buckets/:code` | `SATYJY`, `SKLADCY` | 7 görnüşli galyndyny görmek (Umumy, Erkin, Rezerv, Witrina, Brak, Ýoldaky, Taýýar) |
| `POST` | `/warehouse/orders/:id/scan-package` | `SKLADCY`, `ÝÜKÇI` | Korobka ştrihkodyny skanirlemek (`1/5`..`5/5`); doly bolmasa `ready_to_load` bolmaýar |

### 3.2. Kassa — Awans, Bölekleýin Töleg, Gaýtaryş we Smena
| Method | Path | Rol | Beýany |
|---|---|---|---|
| `POST` | `/cashier/shift/open` | `KASSIR` | Kassany açmak (`opening_cash`) |
| `POST` | `/cashier/orders/:id/payments` | `KASSIR` | Awans / bölekleýin / garyşyk töleg kabul etmek (`payments: [{ method, amount }]`) |
| `POST` | `/cashier/incassation` | `KASSIR` | Inkassasiýa (bank/baş kassa geçirmek) |
| `POST` | `/cashier/refunds/:id/payout` | `KASSIR` | Diňe `BOSS` tarapyndan tassyklanan pul gaýtaryşyny tölemek |

### 3.3. Şäheriçi Dostawka Logistikasy (Dispatch)
| Method | Path | Rol | Beýany |
|---|---|---|---|
| `GET` | `/dispatch/orders` | `LOGIST` | Planlaşdyrylmadyk / şu günki / ertirki / gijä galan dostawkalar |
| `POST` | `/dispatch/trips` | `LOGIST` | Täze reýs döretmek (maşyn, woditel, ýükçiler, gurnaýjylar, zakazlar/setirler) |
| `PATCH` | `/dispatch/orders/:id/reschedule` | `LOGIST` | Dostawkany başga güne geçirmek (sebäbi bilen) |
| `POST` | `/delivery/trips/:id/fuel-log` | `ELTIP_BERIJI` | Kilometr we benzin hasabaty |
| `POST` | `/delivery/orders/:id/collect-cod` | `ELTIP_BERIJI` | Müşderiden galan puly almak (`driver_cash_holding`) |

### 3.4. Reklamasiýa, Gaýtaryş we Swerka
| Method | Path | Rol | Beýany |
|---|---|---|---|
| `GET/POST` | `/reclamations` | `SATYJY`, `ELTIP_BERIJI`, `BOSS` | Brak, ýetmeýän detal ýa-da müşderi şikaýaty açmak (foto bilen) |
| `PATCH` | `/reclamations/:id/resolve` | `REKLAMASIÝA`, `BOSS` | Çözüw bellemek (remont, detal ibermek, çalyşmak, gaýtaryş) |
| `POST` | `/refund-requests` | `SATYJY`, `KASSIR` | Pul gaýtaryş soragyny döretmek |
| `POST` | `/boss/refund-requests/:id/decision` | `BOSS` | Pul gaýtaryşyny tassyklamak / ret etmek (`clawback_bonus`) |
| `GET` | `/accountant/reconciliation` | `BUHGALTER`, `BOSS` | **Swerka paneli:** CRM vs Kassa vs Sklad vs Logo Tiger tapawutlary |

### 3.5. Logo Tiger Operatory (5-statusly nobat)
| Method | Path | Rol | Beýany |
|---|---|---|---|
| `GET` | `/crm/tiger-queue/` | `TIGER_OPERATOR` | `status` boýunça filtr (`pending`, `in_review`, `synced`, `error`, `reconciled`) |
| `POST` | `/crm/tiger-queue/:type/:id/claim/` | `TIGER_OPERATOR` | `in_review` statusyna almak |
| `POST` | `/crm/tiger-queue/:type/:id/confirm/` | `TIGER_OPERATOR` | `tiger_fiche_no` girizip `synced` etmek |
| `POST` | `/crm/tiger-queue/:type/:id/flag-error/` | `TIGER_OPERATOR` | Ýalňyşlyk (`error`) bellemek we jogapkäre habar ugratmak |
| `POST` | `/crm/tiger-queue/:type/:id/reconcile/` | `BUHGALTER`, `TIGER_OPERATOR` | `reconciled` (swerka edildi) diýip ýapmak |

---

## 4. Tapgyrlaýyn Ýerine Ýetiriş Plany (Backend Roadmap)

Backend işläp düzüji üçin iň amatly tertip:

| Tapgyr | Işleriň mazmuny | Netije |
|---|---|---|
| **Tapgyr 1 (Esasy şertnama)** | `BACKEND_API_CONTRACT.md`-däki 56-bölümli `access` RBAC, `managerId`, `accessStatus`, `HR attendance/leave` we galan stub (`not_available`) endpointleri tamamlamak | Häzirki ähli frontend ekranlary 100% janly backend bilen işleýär |
| **Tapgyr 2 (Zakaz & Töleg ERP)** | `Order`-e 8 sany garaşsyz status, `OrderItem` + `OrderItemPackage` (korobka komplektasiýasy), `OrderPayment` (awans/bölekleýin/garyşyk), `StockReservation` (atomar rezerv) goşmak | Real mebel satuwy we kassa prosesleri ýalňyşsyz işleýär |
| **Tapgyr 3 (Şäheriçi Dostawka & Reklamasiýa)** | `DeliveryTrip`, `DeliveryEvent` (Chain of Custody), `Reclamation`, `RefundRequest`, bonus `clawback` we awtomatiki `HandoffTask` SLA ulgamyny goşmak | Dostawka we brak/gaýtaryş doly gözegçilikde bolýar |
| **Tapgyr 4 (Filiallar & Swerka & Audit)** | `Branch`, `Warehouse`, `CashRegister`, `data_scope` filtrleri, Buhgalter Swerka paneli we umumy `AuditLog` goşmak | Köp filially doly ERP ulgamy taýýar bolýar |
