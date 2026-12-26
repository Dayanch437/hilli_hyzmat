# Saýlan Mebel CRM / ERP — Backend Tehniki Dokumentasiýasy

> **Kime niýetlenen:** Backend işläp düzüji (`hilli_hyzmat/backend/` — Django + DRF).  
> **Esasy şertnama:** [BACKEND_API_CONTRACT.md](./BACKEND_API_CONTRACT.md) bilen doly utgaşykly (backward-compatible).  
> **Tassyklanan firma faktlary (`2026-12-26`):**
> - **2 Magazin** (`Branch`), **1 Merkezi Sklad**, **1 Umumy Kassa**.
> - **Taýýar mebel + Öz önümçilik + Individual zakazlar** bar.
> - **Woditel (`Suruji`), Ýükçi (`Yukci`), Gurnaýjy (`Gurnayjy`)** — 3 sany aýratyn adam.
> - **Woditel / Ýükçi / Gurnaýjy müşderiden pul ALYP BILMEÝÄR** (ähli töleg diňe 1 kassada).
> - **Logo Tiger integrasiýasy:** Häzir Read-Only + `TIGER_OPERATOR` nobaty; **geljekde iki taraplaýyn göni ýazmak integrasiýasy** meýilleşdirilýär.
> - **Skidka we awans syýasaty:** **Soňky tapgyra geçirildi** (häzirki ýönekeý `DiscountRequest` we doly töleg saklanýar).

---

## 0. Ponytail Prinsipleri (Näme goşuldy, näme bilkastlaýyn goýuldy)

Artykmaç çylşyrymlylykdan gaça durmak üçin şu çäklendirmeler kabul edildi:
- **1 Sklad / 1 Kassa:** `Warehouse` we `CashRegister` tablisalary häzir döredilmeýär → *2-nji sklad ýa-da 2-nji kassa açylanda goşular.*
- **Woditel pul almaýar:** `cod_driver`, `collect-cod`, `driver_cash_holding` modelleri düýbünden aýryldy.
- **Skidka / Awans soňrak:** `OrderPayment` bölekleýin/awans tölegleri we 4 basgançakly skidka şkalasy soňky tapgyrda goşular; häzir `Order.payment_method` + `paid_at` saklanýar.
- **Bar bolan rollary gaýtadan ulanmak:** `apps/users/enums.py`-da `SURUJI`, `YUKCI`, `OPERATOR_ONUMCULIK` eýýäm bar — olary täzeden döretmän göni ulanmaly!

---

## 1. Maglumat Bazasy (Database Schema — Minimal & Exact)

### 1.1. 2 Magazin (`Branch`) we `Staff` giňeltmesi (`apps/users`)

```python
class Branch(models.Model):
    code = models.CharField(max_length=16, unique=True)  # "MAG-1", "MAG-2"
    name = models.CharField(max_length=120)              # "1-nji Magazin", "2-nji Magazin"
    address = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True)
```

`Staff` modeline goşulmaly 4 meýdan:
- `branch = ForeignKey(Branch, null=True, blank=True, on_delete=models.SET_NULL)`
- `manager = ForeignKey("self", null=True, blank=True, on_delete=models.SET_NULL, related_name="subordinates")`
- `data_scope = CharField(max_length=12, choices=[("own", "Own"), ("branch", "Branch"), ("all", "All")], default="own")`
- `access_status = CharField(max_length=16, choices=[("pending_boss", "Pending"), ("active", "Active"), ("suspended", "Suspended")], default="pending_boss")`

`apps/users/enums.py` (`Roles`) içine diňe **2 sany ýetmeýän rol** goşmak (galanlary eýýäm bar):
- `GURNAYJY = "Gurnayjy", "Gurnayjy"` (Mebel gurnaýjy)
- `ZAMERSIK = "Zamersik", "Zamersik"` (Dizaýner / Ölçeg alýan)

---

### 1.2. Köp ölçegli Zakaz (`Order`), Setirler (`OrderItem`) we Korobka Komplektasiýasy (`OrderItemPackage`)

Bar bolan `crm.Order` modelini döwmezden aşakdaky meýdanlary goşmaly:

```python
# Order görnüşi we 2 magazin baglanyşygy:
branch            = ForeignKey(Branch, null=True, blank=True, on_delete=models.PROTECT)
order_kind        = CharField(max_length=16, choices=[("stock", "Taýýar"), ("production", "Öz önümçilik"), ("custom", "Individual")], default="stock")
customer          = ForeignKey(Customer, null=True, blank=True, on_delete=models.SET_NULL)
storage_until     = DateField(null=True, blank=True)   # Müşderi skladda saklatmak islese
floor             = PositiveSmallIntegerField(null=True, blank=True)
has_elevator      = BooleanField(null=True, blank=True)

# 8 sany garaşsyz status (köne `status` meýdany olardan awtomatiki sync bolýar):
order_status       = CharField(max_length=20, default="confirmed")       # draft, confirmed, completed, cancelled
payment_status     = CharField(max_length=20, default="unpaid")          # unpaid, paid, refunded
production_status  = CharField(max_length=24, default="not_required")    # not_required, measuring, design_approved, in_production, qc_passed, handed_to_warehouse
warehouse_status   = CharField(max_length=20, default="pending")         # pending, reserved, picking, ready_to_load, loaded
delivery_status    = CharField(max_length=20, default="unscheduled")     # unscheduled, scheduled, in_transit, arrived, delivered, rescheduled, failed
assembly_status    = CharField(max_length=20, default="not_required")    # not_required, pending, in_progress, completed, issue_reported
tiger_status       = CharField(max_length=20, default="pending")         # pending, in_review, synced, error, reconciled
reclamation_status = CharField(max_length=20, default="none")            # none, open, in_service, resolved
```

#### Köp harytlyk setir we Korobka (1/5..5/5) kontroly:
```python
class OrderItem(BaseModel):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    item_code = models.CharField(max_length=64, db_index=True)
    item_name = models.CharField(max_length=255)
    variant_note = models.CharField(max_length=150, blank=True)  # reňk / razmer
    stock_bucket = models.CharField(
        max_length=16,
        choices=[("free", "Erkin"), ("showroom", "Witrina"), ("custom", "Önümçilik")],
        default="free",
    )
    quantity = models.PositiveIntegerField(default=1)
    unit_price = models.DecimalField(max_digits=14, decimal_places=2)
    boxes_per_unit = models.PositiveSmallIntegerField(default=1)  # mysal: şkaf = 5 korobka
    needs_assembly = models.BooleanField(default=False)

class OrderItemPackage(models.Model):
    """Korobka komplektasiýasy: 1/5..5/5. Ählisi 'packed' bolmasa warehouse_status='ready_to_load' bolmaýar."""
    order_item = models.ForeignKey(OrderItem, on_delete=models.CASCADE, related_name="packages")
    box_index = models.PositiveSmallIntegerField()
    box_total = models.PositiveSmallIntegerField()
    barcode = models.CharField(max_length=100, blank=True, db_index=True)
    status = models.CharField(
        max_length=16,
        choices=[("missing", "Ýok"), ("packed", "Taýýar"), ("loaded", "Ýüklendi"), ("delivered", "Gowşuryldy"), ("damaged", "Zeperli")],
        default="missing",
    )
    scanned_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    scanned_at = models.DateTimeField(null=True, blank=True)
```

---

### 1.3. Öz önümçilik we Individual Zakaz (`ProductionOrder` — `apps/production` ýa-da `apps/crm`)

```python
class ProductionOrder(TigerEntry):
    """Öz önümçilik we individual mebel zakazynyň zynjyry."""
    order = models.ForeignKey(Order, on_delete=models.PROTECT, related_name="production_orders")
    measurer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="measurements")
    operator = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="production_jobs")
    stage = models.CharField(
        max_length=24,
        choices=[
            ("measuring", "Ölçeg alynýar"),
            ("design_approved", "Çyzgy tassyklandy"),
            ("cutting", "Kesim / Taýýarlyk"),
            ("assembling", "Önümçilik ýygnaýyş"),
            ("qc_passed", "Hil barlagy (OTK)"),
            ("handed_to_warehouse", "Sklada tabşyryldy"),
        ],
        default="measuring",
        db_index=True,
    )
    dimensions_spec = models.TextField(blank=True)        # Ölçeg maglumatlary
    material_notes = models.TextField(blank=True)         # MDF, mata, furnitura
    drawing_file = models.FileField(upload_to="production/%Y/%m/", storage=private_storage, blank=True)
    due_date = models.DateField(null=True, blank=True)
    qc_passed_at = models.DateTimeField(null=True, blank=True)
    handed_to_warehouse_at = models.DateTimeField(null=True, blank=True)

    @property
    def code(self) -> str:
        return f"PRD-{self.pk}"
```
- Çig mal ýetmese `ProductionOrder`-dan göni bar bolan `purchasing.PurchaseRequest` (`TL-*`) döredilýär.

---

### 1.4. 1 Merkezi Sklad — Atomar Rezerv (`StockReservation`)

Magazin 1 we Magazin 2 satyjylary bir wagtda soňky harydy satmazlygy üçin:

```python
class StockReservation(BaseModel):
    item_code = models.CharField(max_length=64, db_index=True)
    order = models.ForeignKey(Order, on_delete=models.CASCADE, null=True, blank=True)
    reserved_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField()
    bucket = models.CharField(max_length=16, choices=[("order", "Zakaz"), ("storage", "Saklama"), ("showroom", "Witrina")], default="order")
    expires_at = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
```
- `POST /inventory/reserve`: `transaction.atomic()` + row-level lock (`select_for_update`) bilen `free_qty = tiger_on_hand - active_reserved - showroom - damaged` barlaýar; ýetmese `409 Conflict (code: "insufficient_stock")`.

---

### 1.5. Şäheriçi Dostawka — 3 Aýratyn Adam (`DeliveryTrip`, `DeliveryEvent`)

```python
class DeliveryTrip(BaseModel):
    """Şäheriçi dostawka reýsi: Woditel, Ýükçi we Gurnaýjy aýratyn bellenilýär."""
    scheduled_date = models.DateField(db_index=True)
    time_slot = models.CharField(max_length=40, blank=True)  # "10:00-13:00"
    vehicle = models.ForeignKey(Vehicle, on_delete=models.PROTECT, null=True, blank=True)
    driver = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="trips_driven")
    loaders = models.ManyToManyField(settings.AUTH_USER_MODEL, related_name="trips_loaded", blank=True)
    assemblers = models.ManyToManyField(settings.AUTH_USER_MODEL, related_name="trips_assembled", blank=True)
    orders = models.ManyToManyField(Order, related_name="delivery_trips", blank=True)
    planned_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    status = models.CharField(max_length=16, choices=[("planned", "Meýil"), ("loading", "Ýüklenýär"), ("in_transit", "Ýolda"), ("completed", "Tamamlandy")], default="planned")
    odometer_start = models.PositiveIntegerField(null=True, blank=True)
    odometer_end = models.PositiveIntegerField(null=True, blank=True)
    fuel_liters = models.DecimalField(max_digits=8, decimal_places=2, null=True, blank=True)

class DeliveryEvent(models.Model):
    """Jogapkärçilik zynjyry: Skladçy -> Ýükçi -> Woditel -> Gurnaýjy -> Müşderi."""
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="delivery_events")
    trip = models.ForeignKey(DeliveryTrip, on_delete=models.SET_NULL, null=True, blank=True)
    stage = models.CharField(max_length=24)  # packed, loaded, picked_up, arrived, unloaded, assembled, accepted, failed, rescheduled
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    handed_from = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    handed_to = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    reason_code = models.CharField(max_length=40, blank=True)  # door_fit_issue, customer_absent, transit_damage, missing_part
    note = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
```
> **Berk düzgün:** `DeliveryTrip` we `DeliveryEvent` hiç hili pul/töleg meýdanyny saklamaýar. Woditel, ýükçi we gurnaýjy diňe öz `driver` / `loaders` / `assemblers` sanawynda bolan zakazlary görýär.

---

### 1.6. Reklamasiýa (`Reclamation`) we Umumy `AuditLog`

```python
class Reclamation(BaseModel):
    order = models.ForeignKey(Order, on_delete=models.PROTECT, related_name="reclamations")
    kind = models.CharField(max_length=24, choices=[("damage", "Brak/Döwük"), ("missing_part", "Detal ýetmeýär"), ("wrong_item", "Ýalňyş reňk/haryt"), ("return", "Gaýtaryş")])
    fault_stage = models.CharField(max_length=20, blank=True)  # production, warehouse, loading, transit, assembly
    status = models.CharField(max_length=16, choices=[("open", "Açyk"), ("in_service", "Işde"), ("resolved", "Çözüldi")], default="open")
    assigned_to = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)
    description = models.TextField()
    resolution_note = models.TextField(blank=True)

class AuditLog(models.Model):
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    action = models.CharField(max_length=64, db_index=True)
    model_name = models.CharField(max_length=64)
    object_id = models.CharField(max_length=64)
    before_json = models.JSONField(default=dict, blank=True)
    after_json = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
```

---

## 2. Logo Tiger Integrasiýa Arhitekturasy (2 Etap)

| Etap | Mehanizm | Status alyş-çalşygy |
|---|---|---|
| **Etap 1 (Häzir)** | `apps/tiger/client.py` (`pymssql` Read-Only) + `TIGER_OPERATOR` nobaty | `pending` → `in_review` → `synced` (operator `tiger_fiche_no` girizýär) / `error` → `reconciled` |
| **Etap 2 (Meýilleşdirilen ýazmak API)** | `apps/tiger/sync_service.py` — Logo Tiger REST / Objects / XML bridge arkaly asinhron (Celery/queue) ýazmak + idempotency key (`crm_order_id`) | Kassir tölegi tassyklanda ýa-da Sklad/Önümçilik akty ýapylanda awtomatiki `POST` edilýär; üstünlikli bolsa `synced` + `tiger_fiche_no`, ýalňyşlyk bolsa `error` bolup `TIGER_OPERATOR` nobatyna düşýär |

**Etap 2 üçin hökmany gorag düzgünleri:**
1. **Idempotency:** Şol bir `Order` ýa-da `StockMovement` Logo Tiger-e iki gezek ýazylmazlygy üçin `tiger_external_ref` (unique) saklanmaly.
2. **Rollback / Retry:** Tiger elýeterli bolmasa (`503`), CRM işini duruzmaýar — ýazgy `tiger_status = "pending"` bolup nobatda garaşýar we awtomatiki gaýtadan synanyşýar.

---

## 3. RBAC (56 Bölüm × 5 Hereket) we Maglumat Çägi (`data_scope`)

- `Role.access` we `Staff.access_override` (`BACKEND_API_CONTRACT.md` §2.4) boýunça `HasSectionAccess` permission class her view-da barlanýar.
- `ScopeFilterMixin`:
  - `own` → diňe öz zakazlary/reýsleri (`SATYJY`, `Suruji`, `Yukci`, `Gurnayjy`).
  - `branch` → öz magazini (`Magazin 1` ýa-da `Magazin 2`).
  - `all` → bütin firma (`BOSS`, `BUHGALTER`, `KOMMERSIYA_DIR`, `SKLADCY`, `KASSIR`).

---

## 4. Goşulmaly API Endpointler (Minimal Sanaw — Trailing Slash Ýok)

| Modul | Method & Path | Rol | Beýany |
|---|---|---|---|
| **Sklad & Rezerv** | `POST /inventory/reserve` · `DELETE /inventory/reserve/:id` | `SATYJY`, `SKLADCY` | Atomar rezerv (`SELECT FOR UPDATE`) |
| **Komplektasiýa** | `POST /warehouse/orders/:id/scan-package` | `SKLADCY`, `Yukci` | Korobka (`1/5..5/5`) bellemek |
| **Önümçilik / Individual** | `GET/POST /production/orders` · `PATCH /production/orders/:id/stage` · `POST /production/orders/:id/drawing` | `SATYJY`, `Zamersik`, `Operator Onumculik` | Ölçeg → Çyzgy → Önümçilik → OTK → Sklada tabşyrmak |
| **Şäheriçi Dostawka** | `GET /dispatch/orders` · `POST /dispatch/trips` · `PATCH /dispatch/orders/:id/reschedule` | `LOGISTIKACY` | Reýs düzmek (Woditel + Ýükçi + Gurnaýjy aýratyn) |
| **Ýükçi / Woditel / Gurnaýjy** | `POST /delivery/trips/:id/load-confirm` · `POST /delivery/trips/:id/fuel-log` · `POST /delivery/orders/:id/assembly-complete` | `Yukci`, `Suruji`, `Gurnayjy` | Her roluň öz etaby (pul kabul etmek ýok) |
| **Reklamasiýa** | `GET/POST /reclamations` · `PATCH /reclamations/:id/resolve` | `SATYJY`, `Gurnayjy`, `BOSS` | Brak, ýetmeýän detal, gaýtaryş |
| **Swerka** | `GET /accountant/reconciliation` | `BUHGALTER`, `BOSS` | CRM vs 1 Kassa vs 1 Sklad vs Logo Tiger tapawutlary |
| **Tiger Nobaty** | `POST /crm/tiger-queue/:type/:id/claim/` · `flag-error/` · `reconcile/` | `TIGER_OPERATOR`, `BUHGALTER` | 5-statusly dokument kontroly (Etap 2-de awto-sync köprüsi) |

---

## 5. Tapgyrlaýyn Ýerine Ýetiriş Plany (Backend Roadmap)

1. **Tapgyr 1 (Esasy şertnama):** `BACKEND_API_CONTRACT.md`-däki 56-bölümli `access` RBAC, `Branch` (2 magazin), `manager`, `accessStatus` we `HR attendance/leave` endpointlerini tamamlamak.
2. **Tapgyr 2 (Sklad + Önümçilik + 8 Status):** `Order` 8 status + `OrderItem` + `OrderItemPackage` (korobka), `StockReservation` (atomar rezerv), `ProductionOrder` (individual/öz önümçilik).
3. **Tapgyr 3 (Şäheriçi Dostawka + Reklamasiýa):** `DeliveryTrip` (Woditel/Ýükçi/Gurnaýjy aýratyn), `DeliveryEvent`, `Reclamation`, Buhgalter Swerka paneli, `AuditLog`.
4. **Tapgyr 4 (Logo Tiger Ýazmak Integrasiýasy):** `apps/tiger/sync_service.py` (idempotent auto-push + retry + error queue).
5. **Soňky tapgyr (Deferred):** Köp basgançakly skidka şkalasy we awans / bölekleýin töleg ulgamy (firma düzgüni kesgitlenende goşular).
