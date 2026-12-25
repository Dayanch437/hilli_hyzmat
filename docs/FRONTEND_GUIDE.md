# Saýlan CRM: backend guide for the frontend

Status on 25 December 2026, branch `dayanch_dev`.

**199 of the 212 calls in [`BACKEND_API_CONTRACT.md`](../frontend/saylan-crm/BACKEND_API_CONTRACT.md) work.** They use your paths and field names, so most screens should work once you set the address.

Every endpoint is described in [`backend/API_DOCS.md`](../backend/API_DOCS.md) and in Swagger at `/api/docs/`.

> The backend is live on the test server. To connect and test the app in order, follow [`FRONTEND_TESTING.md`](FRONTEND_TESTING.md).

---

## 1. Connect the app

Create `frontend/saylan-crm/.env`:

```bash
EXPO_PUBLIC_API_URL=http://162.62.62.80/api/v1
EXPO_PUBLIC_ENABLE_MOCK_FALLBACK=false
```

Then restart Expo with an empty cache:

```bash
npx expo start --web --clear
```

**Keep the mock fallback off while you connect screens.** Otherwise a failing screen shows sample data and looks finished.

### Run the backend on your own computer (optional)

```bash
cd backend
uv sync
uv run python manage.py migrate
uv run python manage.py createsuperuser
uv run python manage.py runserver 8080
```

You can test login, roles, tasks and chat this way. Stock, sales and accounting answer `503` because the Logo Tiger database is only on the server.

---

## 2. Rules for every call

- Paths have no slash at the end: `/api/v1/auth/login`, not `/auth/login/`.
- Send `Authorization: Bearer <token>`. The token lasts 12 hours and cannot be refreshed, so send the person to login after a `401`.
- Money is a number in TMT.
- Phone numbers come back as `+993 65 12-34-56`. You can send them in any common format.
- Times are text you can show as it is: `16:00` for today, `24.12 16:00` for other days.

| Code | Meaning | What to do |
|---|---|---|
| `400` | Wrong input. The message is in `detail` or under the field name | Show the message |
| `401` | Not logged in, blocked, or the role was switched off | Go to login |
| `403` | This role or permission switch does not allow it | Show "no access" |
| `404` | Not found, or it belongs to someone else | |
| `409`, `code: "order_state"` | The order has already moved on, for example another cashier took it | Reload the list |
| `409`, `code: "not_available"` | The feature does not exist yet | Show the message, never a success |
| `503`, `code: "tiger_unavailable"` | Logo Tiger is not answering | Show an error, never `0` |

---

## 3. What is done

### Your contract needs an update

`BACKEND_API_CONTRACT.md` still says 79 calls are pending. Merge `main` into `bahadev` and check these:

- **Commercial, logistics and HR are built.** Only attendance and leave answer `409`.
- **Decided:** the panel code is `TIGER_OPERATOR`, and import prices use `items` and `bossPriceTmt`.
- **Not in the contract yet:** `GET`, `POST /seller/discount-requests`; `POST /hr/candidates`; `PATCH /hr/vacancies/{id}`; `POST /boss/valuations/{id}/return`; `/crm/tiger-queue/prices/`, `/customers/` and `/contracts/`.
- **`UPJUNCILIK` (purchasing) is not in the contract, and the backend does not have it yet.** Its pages show sample data. Please add its 7 calls and the planned pages to the contract.
- **Not needed:** `GET /employees` and `GET /bonuses` have no screen. For `/checklists/:role` use each panel's own checklist.
- **For real testing** set `EXPO_PUBLIC_ENABLE_MOCK_FALLBACK=false`. Otherwise a missing call shows sample data.

| Panel | Calls | Notes |
|---|---|---|
| Login and sessions | 4 / 4 | |
| Team chat | 3 / 3 | |
| Başlyk (`BOSS`) | 15 / 18 | |
| Seller (`SATYJY`) | 19 / 19 | Live Logo Tiger products and prices |
| Cashier (`KASSIR`) | 23 / 23 | |
| Warehouse (`SKLADCY`) | 23 / 24 | The missing one is a path the app does not use |
| Driver (`ELTIP_BERIJI`) | 19 / 20 | The missing one is a path the app does not use |
| Accountant (`BUHGALTER`) | 26 / 26 | |
| Commercial director (`KOMMERSIYA_DIR`) | 26 / 26 | |
| Logistics (`LOGISTIKACY`) | 24 / 24 | |
| HR (`HR`) | 17 / 25 | Attendance and leave come later; those calls answer `409 not_available` |

### How a sale moves

```text
Seller            Cashier           Warehouse             Driver
POST /seller/     POST /cashier/    POST /warehouse/      PATCH /delivery/
  sales             payments/         orders/{id}/          orders/{id}/step
                    {id}/confirm      prepare             POST /delivery/
                                    POST /warehouse/        orders/{id}/
                                      loading/{id}/         complete
                                      dispatch
```

All four panels work on the same order, so its `id` never changes. A step out of order answers `409`.

### Logo Tiger is read-only

The app never writes to Logo Tiger. Sales, stock movements and money entries wait until the Tiger operator types them into Tiger and saves the receipt number. Until then:

- `logoTigerSynced` and `tiger_synced` stay `false`.
- A new expense or transfer does not change any balance.

The "sync" buttons only check that Tiger answers.

---

## 4. What must change in the app

### Needed before people can use it

1. **Management page ignores the server.** It requests roles and employees but shows its built-in list. Save the replies with `setRoles`, `setEmployees` and `setConfig`.

2. **New employee: show the temporary password.** The server returns it only once, and the new employee cannot log in without it.

   ```json
   POST /api/v1/boss/employees
   { "fullName": "Batyr Kakajanow", "phone": "+993 65 71-22-33", "roleKey": "SATYJY" }

   201
   { "success": true, "employee": { "id": "14" }, "temporaryPassword": "..." }
   ```

   ✅ The "change password" screen is done. The server asks for at least 8 characters, not 6.

3. **Editing an employee is not sent.** The form changes only the screen. Send `PATCH /api/v1/users/staff/{id}/` (this path does end with a slash) with `first_name`, `last_name`, `phone_number` or `role_ids`.

4. **Tasks need real employee ids.** The app sends `emp-1`, which answers `400`. Take the ids from `GET /api/v1/boss/employees`. These group ids also work: `all`, `dept-satyjy`, `dept-kassir`, `dept-delivery`, `dept-warehouse`, `dept-accountant`, `dept-commercial`, `dept-logistics`, `dept-hr`.

5. **Photos: send the file.** The app sends only a label.

   ```js
   const form = new FormData();
   form.append("file", file);       // JPG, PNG or WEBP, up to 10 MB
   form.append("label", "Diwan");
   form.append("kind", "photo");    // or "signature"
   await apiClient.post(`/delivery/orders/${id}/photos`, form, {
     headers: { "Content-Type": "multipart/form-data" },
   });
   ```

   Each photo has a `url`. Request it with the login header; a plain image tag will not load it.

6. ✅ **Başlyk can open every panel.** Done.

7. **The Tiger operator needs a screen.** Without it, nothing recorded in the app reaches Tiger.

   | List | Mark as entered: `{ "fiche_no": "..." }` |
   |---|---|
   | `GET /api/v1/crm/tiger-queue/` | `POST /api/v1/crm/tiger-queue/{id}/entered/` |
   | `GET /api/v1/crm/tiger-queue/movements/` | `POST /api/v1/crm/tiger-queue/movements/{id}/entered/` |
   | `GET /api/v1/crm/tiger-queue/finance/` | `POST /api/v1/crm/tiger-queue/finance/{id}/entered/` |
   | `GET /api/v1/crm/tiger-queue/prices/` | `POST /api/v1/crm/tiger-queue/prices/{id}/entered/` |
   | `GET /api/v1/crm/tiger-queue/customers/` | `POST /api/v1/crm/tiger-queue/customers/{id}/entered/` |
   | `GET /api/v1/crm/tiger-queue/contracts/` | `POST /api/v1/crm/tiger-queue/contracts/{id}/entered/` |

   Your code `TIGER_OPERATOR` is accepted. `/auth/login` now returns it as `role`, so add it to `UserRole`, `ROLE_ROUTES` and the labels; until then an operator who logs in has no page to go to.

   The operator can also propose a price: `POST /api/v1/crm/tiger-queue/prices/` with `{ "item_code": "S1", "new_price": 9000, "note": "" }`. The commercial director approves it.

### Wrong information on screen

8. **Başlyk home page has fixed numbers:** 34 customers, 92% finished work, 92 800 TMT profit, +14.2%. Today's sales also shows 48 500 when the server gives an error.
9. **Bank names:** the accountant's page shows Halkbank and Senagat. The company uses other banks. Take their names from `GET /api/v1/accountant/accounts`.
10. **`hidden` list:** `accountant/dashboard` and `accountant/expenses` name the figures this person may not see. Hide them instead of showing `0`.
11. **WhatsApp:** the app says a task was sent by WhatsApp. Nothing is sent.
12. **Completing a task** on the Başlyk page changes only the screen. There is no call for it yet.

### Improvements

13. **Sale form:** add a separate address field. Today the driver sees the delivery note (`note`).
14. **Chat:** reload messages every few seconds while the chat is open. There is no WebSocket yet.
15. **Exports:** the app expects only a file name. Exports answer `409` until the app can download a file.
16. **Import prices:** Başlyk needs a page for them. See "Logistics" below.

### Commercial director

17. **Sellers need a button to ask for a discount.** Without it the director's list stays empty.

    ```json
    POST /api/v1/seller/discount-requests
    { "item_id": "S1", "quantity": 1, "percent": 5, "customer_name": "Serdar", "reason": "VIP" }
    ```

    `GET` on the same path lists the seller's requests. When `status` is `approved`, send its `id` as `discount_request_id` in `POST /api/v1/seller/sales`. The server calculates the price.

18. **Show the server's error text.** The director may approve up to 10%. Above that the server answers `403`, and `detail` says that only Başlyk can approve it. The app shows a general error.
19. **Fixed names in the forms.** The operator task sends `op-rowsen` or `op-selbi`, and the contract form has four fixed companies. Use the `operators` and `customers` lists from the server. The approval ids (`d12`, `p5`) must be sent back unchanged.
20. **Hidden and missing figures.** `pricing` and `reports` have a `hidden` list like the accountant's. `reports` also has `costMissing`: show "no cost yet" instead of profit `0`.
21. **Settings:** the discount and bonus rules are saved as notes only. The six switches always stay off.
22. **Promotions** have no API in the contract; the list is empty. The month menu must use `availableMonths` and `availablePeriods`.
23. **Long lists:** `pricing` returns about 1,500 products. Show them in a virtual list. `customers` returns 500; use `?search=` to find the others.

### Logistics

24. **Başlyk needs a page for import prices.** Without it an import never gets its retail prices.

    | Call | Use |
    |---|---|
    | `GET /api/v1/boss/valuations` | Imports that wait, each with `items` and the landed cost |
    | `POST /api/v1/boss/valuations/{id}/approve` | `{ "items": [{ "sku": "S1", "bossPriceTmt": 8500 }] }` as you proposed, with a price for every product |
    | `POST /api/v1/boss/valuations/{id}/return` | `{ "note": "..." }` sends it back to logistics |

25. **Upload the real files.** The app sends only file names, so the server has no product list, and an import without one cannot go to Başlyk.

    ```js
    const form = new FormData();
    form.append("batchId", batchId);
    form.append("invoice", pdf);          // PDF
    form.append("packingList", sheet);    // XLSX or CSV
    await apiClient.post("/logistics/invoices/upload", form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    ```

    Columns: `sku`, `name`, `invoice_qty`, `packing_qty`, `price_usd`, `weight_kg`, `volume_m3`. The answer names the row when something is wrong.

26. **Do not send `actualLoadedQty` with a product list.** The form always sends `35`. Leave it out unless the person typed it.
27. **One shipment, one id.** An order and its batch are the same thing: `IMP-2026-48`. To add an invoice to an existing order, send its id as `orderId` in `POST /logistics/batches`.
28. **Fixed lists:** suppliers in the order form, and the resolution text "-$1 066". Use an input or the server's values.
29. **Settings:** remove the EUR option; all amounts are in USD and the server refuses it. Only the rate, the sharing rule and "notify Başlyk in chat" do something.
30. **Shortage act:** there is no PDF yet and `actFileName` is empty. Show the lines on the screen instead.
31. **Missing cost:** `boss/dashboard` and `accountant/dashboard` now have `cost_missing`. When it is `true`, show "no cost yet" instead of profit `0`.

### HR

32. **New employee: show `temporaryPassword`** after "add employee" and after "hire". It is shown only once. When it is `null`, the person has no login until Başlyk gives a role.
33. **Upload the real document.** The app sends only a title. Send `multipart/form-data` with `file`, `title` and `employeeId`. To open a file, use `documentFiles[].url` with the login header.
34. **Add a "new candidate" form.** The contract has no call for it: `POST /api/v1/hr/candidates` with `vacancyId`, `fullName`, `phone`. To close a vacancy: `PATCH /api/v1/hr/vacancies/{id}` with `{ "status": "Ýapyk" }`.
35. **Hide what is in `hidden`.** `attendance` and `leave` are empty for everyone, and the app would show an empty `dailyStatus` as "Rugsatda" (on leave). `salary` is empty without permission; leave out `baseSalaryTmt` then, because the form always sends `4000`.
36. **Months:** use `availableMonths` from `payroll-kpi`, and send the chosen `month` to `send-to-accountant`.

---

## 5. What is left in the backend

| Order | Work |
|---|---|
| Later | Attendance and leave: `/attendance/today`, `/hr/attendance/*`, `/hr/leave-documents/*`, `/hr/tabel/export` |
| Waiting for rules from Dayanch | Bonuses. The pages answer, but every value is `0` |

**These answer `409 not_available`:** all `export` and `export-pdf` calls, `waybill-pdf`, `cashier/printer/test`, `delivery/route/optimize`, `accountant/backup`, `POST /accountant/accounts` and `POST /warehouse/inventory`.

**These answer an empty list:** `delivery/vehicles` and the stops of `delivery/route`, because no GPS or map positions are recorded.

---

## 6. Where the contract and the app differ

The backend follows the app's code:

| Contract | App and backend |
|---|---|
| `/delivery/photos/{id}/upload` | `/delivery/orders/{id}/photos` |
| `/warehouse/movements/{id}/waybill` | `/warehouse/movements/{id}/waybill-pdf` |
| Directive: `title`, `assigneeId`, `dueDate` | `text`, `employee_id`, `deadline` |
| `403` for a switched-off role | `403` at login, `401` for an open session, because the app signs out only on `401` |

---

## 7. Deploy to the development server

| | |
|---|---|
| Server | `ssh root@162.62.62.80` |
| Code | `/opt/hilli_hyzmat`, branch `main` |
| Service | `hilli-backend` |
| Check | `http://162.62.62.80/api/health/` |

### 7.1 Get access (once)

**The server does not accept passwords, only SSH keys.** It refuses even a correct password.

1. Create a key on your computer and press Enter for the default file:

   ```bash
   ssh-keygen -t ed25519
   ```

2. Send Dayanch the **public** file, `~/.ssh/id_ed25519.pub`. Never send the file without `.pub`.

3. Dayanch adds it:

   ```bash
   cat id_ed25519.pub | ssh root@162.62.62.80 'cat >> /root/.ssh/authorized_keys'
   ```

4. Test it:

   ```bash
   ssh root@162.62.62.80
   ```

Five failed attempts within 10 minutes block your address for one hour.

### 7.2 Merge into `main`

The server runs `main`. Open a pull request on GitHub from `dayanch_dev` to `main` and merge it. Do not edit code on the server.

### 7.3 Back up the database

Run this on the server before every deploy:

```bash
mkdir -p /var/backups/hilli && chmod 700 /var/backups/hilli
runuser -u postgres -- pg_dump -Fc hilli_hyzmat > /var/backups/hilli/$(date +%F-%H%M).dump
ls -lh /var/backups/hilli
```

The new file must not be 0 bytes.

### 7.4 Deploy

```bash
cd /opt/hilli_hyzmat
git rev-parse --short HEAD        # write this down: you need it to go back
git pull --ff-only origin main
cd backend
/root/.local/bin/uv sync --python 3.12 --frozen --no-dev
.venv/bin/python manage.py migrate --noinput
.venv/bin/python manage.py collectstatic --noinput
systemctl restart hilli-backend
```

If one command fails, stop there and do not restart the service.

### 7.5 Check

```bash
systemctl is-active hilli-backend                       # active
curl http://162.62.62.80/api/health/                    # {"status": "ok"}
curl -i http://162.62.62.80/api/v1/auth/me              # 401: the new version is running
journalctl -u hilli-backend -n 50 --no-pager            # no Traceback
```

If `/api/v1/auth/me` answers `404`, the old version is still running.

### 7.6 If something breaks

Going back to the old code is usually enough:

```bash
cd /opt/hilli_hyzmat
git checkout <the commit you wrote down>
systemctl restart hilli-backend
```

Run `git checkout main` before the next deploy. Talk to Dayanch before restoring a database backup, because that erases everything entered since the backup.

### 7.7 Be careful

- The server holds a copy of the company's real finances and payroll. Do not copy the database or share screenshots of it.
- Never change `/opt/hilli_hyzmat/backend/.env` or put its values in GitHub, chat or this file.
- The connection is HTTP, not HTTPS. Do not reuse a password you use elsewhere.
- The Tiger data is a copy from 21 December 2026, so today's sales are `0`.

### 7.8 Test accounts

There is one test login per role. The usernames are in [`FRONTEND_TESTING.md`](FRONTEND_TESTING.md); ask Dayanch for the passwords.

The server hosts only the API. Run the web app on your own computer.
