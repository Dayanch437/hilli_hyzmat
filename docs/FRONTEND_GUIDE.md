# Saýlan CRM: backend guide for the frontend

Status on 26 December 2026, branch `dayanch_dev`.

**The backend knows 239 of the 243 calls in the app on `main`.** Your newest commits on `bahadev` add 19 more; see "Your newest changes" below. All calls use your paths and field names, so most screens should work once you set the address.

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

`BACKEND_API_CONTRACT.md` still says that procurement, commercial, HR and logistics are pending. Merge `main` into `bahadev` and check these:

- **Commercial, logistics, HR and purchasing are built.** Only attendance and leave answer `409`.
- **Decided:** the panel code is `TIGER_OPERATOR`, and import prices use `items` and `bossPriceTmt`.
- **Not in the contract yet:** `GET`, `POST /seller/discount-requests`; `POST /hr/candidates`; `PATCH /hr/vacancies/{id}`; `POST /boss/valuations/{id}/return`; `/crm/tiger-queue/prices/`, `/customers/` and `/contracts/`.
- **Purchasing calls that are not in the contract:** see "Purchasing" in section 4.
- **Not needed:** `GET /employees` and `GET /bonuses` have no screen. For `/checklists/:role` use each panel's own checklist.
- **For real testing** set `EXPO_PUBLIC_ENABLE_MOCK_FALLBACK=false`. Otherwise a missing call shows sample data.

### Your newest changes: built

Sections 5.1, 5.12 and 5.14 of your contract are on the server with your paths and field names. Your pages should work without changes. What is worth knowing:

| Part | How the server behaves |
|---|---|
| `/boss/purchase-orders`, `/commercial/purchase-orders`, `…/decision` | Every order goes to Başlyk, then to the director. A wrong step is `409 order_state`; `reject` and `return` without a reason are `400`. Başlyk may also decide for the director |
| `/boss/purchases` | Now only `payments`: supplier invoices above their order. No page shows them yet (item 37) |
| `/boss/valuations` | `{ pendingCount, batches }`, waiting ones first, then this month's approved ones |
| `logistics/invoices/upload` | Accepts `invoiceFile` and `packingListFile`. `.xls` cannot be read, only `.xlsx` and `.csv` |
| `cashier/z-report/close` | `actual_cash_tmt` and `difference_reason` are saved. The server counts the difference itself and answers `400` when it is not 0 and has no reason. The archive has `countedCashTmt`, `differenceTmt`, `differenceReason` |
| `/boss/bonuses`, `/boss/bonus-rule` | Approving keeps the amount as it is at that moment, so approve a month after it has ended. A second approval is `409 already_decided`. A row id can be a Tiger seller without an account (`t5`) or a person (`s12`) |
| Sales behind the bonus | A seller linked to Tiger: Tiger invoices minus returns. Others: app sales the cashier confirmed |
| `/boss/sales-archive` | `rows` has the newest 500 invoices. `paymentMethod` and `paymentGroup` are empty when only Tiger knows the sale, because Tiger does not note how it was paid |
| `/boss/monthly-report` | `nonBuyReasons` is empty: no page asks for the reason. Category plans do not exist, so `plan` and `pct` are "—" |
| `costMissing` in both reports | Tiger has no cost prices for the month yet. Show "no cost yet" instead of profit `0`. On `/boss/dashboard` the month's profit is then absent |
| `/boss/settings` | Attendance, GPS and WhatsApp switches always come back `false`. `autoBackup` is `true` when a fresh backup exists |
| `/boss/profile` | `notifOrders` and `notifCashier` really switch Başlyk's notifications. `notifLate`, `notifDigest` and `twoFactorEnabled` stay `false` |
| `/seller/dashboard` | `bonus_missing: true` when Tiger is down, so the bonus is unknown and not 0 |
| `GET /attendance?period=` | Waits, with all attendance |

Answers to your open questions: the backend role `Satyn Alma` **is** the panel `UPJUNCILIK`. Every purchase needs Başlyk, so the amount limit is saved but does nothing.

| Panel | Calls | Notes |
|---|---|---|
| Login and sessions | 4 / 4 | |
| Team chat | 3 / 3 | |
| Başlyk (`BOSS`) | 29 / 30 | The missing one is attendance |
| Seller (`SATYJY`) | 19 / 19 | Live Logo Tiger products and prices |
| Cashier (`KASSIR`) | 23 / 23 | |
| Warehouse (`SKLADCY`) | 23 / 24 | The missing one is a path the app does not use |
| Driver (`ELTIP_BERIJI`) | 19 / 20 | The missing one is a path the app does not use |
| Accountant (`BUHGALTER`) | 26 / 26 | |
| Commercial director (`KOMMERSIYA_DIR`) | 28 / 28 | |
| Logistics (`LOGISTIKACY`) | 24 / 24 | |
| Purchasing (`UPJUNCILIK`) | 29 / 29 | WhatsApp and price inquiries answer `409 not_available` |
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

1. ✅ **Management page uses the server.** Done.

2. ✅ **New employee: show the temporary password.** The server returns it only once, and the new employee cannot log in without it.

   ```json
   POST /api/v1/boss/employees
   { "fullName": "Batyr Kakajanow", "phone": "+993 65 71-22-33", "roleKey": "SATYJY" }

   201
   { "success": true, "employee": { "id": "14" }, "temporaryPassword": "..." }
   ```

   ✅ The "change password" screen is done. The server asks for at least 8 characters, not 6.

3. ✅ **Editing an employee is sent.** Done.

4. ✅ **Tasks use real employee ids.** Done.

5. ✅ **Driver photos are uploaded.** Done.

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

45. **Başlyk needs a "Reset password" button** on the employees page. The server is ready; the app never calls it.

    ```json
    POST /api/v1/users/staff/{id}/reset-password/      (with the slash at the end)
    {}

    200
    { "temporary_password": "..." }
    ```

    - Show the password once, like after adding an employee. The server cannot show it again.
    - The old password and all open sessions stop working. At the next login `mustChangePassword` is `true`.
    - To set a chosen password send `{ "new_password": "..." }`, at least 8 characters.
    - HR may use the same call, but gets `403` for finance staff such as the cashier, and for Başlyk.
    - "Paroly unutdyňyzmy?" on the login page has no call behind it. Show a text such as "Başlykdan täze parol soraň".

46. **Refresh signs people out.** `login.tsx` sets `rememberMe` to `false`, and `setSession` in `src/store/authStore.ts` then clears the storage, so a refresh finds nothing. Without the tick, keep the token and user in the browser's `window.sessionStorage` (it survives a refresh and ends with the tab). With the tick, keep them in `localStorage` as now. `hydrate` must look in both, and `clearSession` must clear both.

47. **Chat over WebSocket.** It is on for http://162.62.62.80. Your code already supports it; on your computer set `EXPO_PUBLIC_WS_URL=ws://162.62.62.80` when you start the app. The server speaks your format on `/ws/chat?token=...`:

    | Event | Meaning |
    |---|---|
    | `{ type: "message", channelId, message }` | A new message in one of the person's channels, also their own from another device |
    | `{ type: "unread", channelId, unreadCount: 0 }` | They opened that channel on another tab or device |
    | `{ type: "presence", onlineCount, staffId, online }` | Someone came or left. `staffId` and `online` are new: update that person in the staff list |
    | `{ type: "notification", notification }` | New: one item for the bell, the same shape as in number 48 |

    Reconnecting is done well in your code. **What is left: stop the timers while the WebSocket is connected.** Now the app asks for messages every 5 seconds even when they already come live. Let `connectChatWebSocket` report `onopen` and `onclose`, keep that as `wsConnected`, and use:

    | Query | WebSocket connected | Not connected |
    |---|---|---|
    | Messages of the open chat | `false` | `5_000` |
    | Channel list | `false` | `30_000` |
    | `/notifications` in `AppShell.tsx` | `false` | `30_000` |

    ```ts
    refetchInterval: wsConnected ? false : 5_000,
    ```

    - **After every reconnect** reload all three once: the server does not repeat what was missed. Now only the channel list is reloaded.
    - **A message in the chat that is open:** reload that chat once. `GET …/messages` is what marks messages as read; without it the unread number would grow while the person is reading.

    The app only listens; messages are still sent with `POST`.

    **Alert for a new message:** on a `message` event whose `senderId` is not the signed-in person, and whose channel is not open, show a toast with the sender and the text and play a short sound. A direct message also arrives as `notification`, so alert only once.

48. **Connect the bell.** The server now has the list you proposed:

    | Call | Use |
    |---|---|
    | `GET /api/v1/notifications` | `{ "unreadCount": 2, "items": [...] }`, the latest 50 |
    | `POST /api/v1/notifications/{id}/read` | One is read |
    | `POST /api/v1/notifications/read-all` | All are read |

    ```json
    { "id": "7", "title": "Täze satuw #1012", "body": "DIWAN LOFT, 8500 TMT. Satyjy: Jemal",
      "time": "14:05", "unread": true, "kind": "order", "target": "12", "createdAt": "2026-12-26T14:05:11+05:00" }
    ```

    - Ask once after login, and every 30 seconds only while the WebSocket is not connected. Fill `notifications` in `uiStore.ts` from it, and let `markAllNotificationsRead` call `read-all`.
    - When `unreadCount` grows, show a toast and play a short sound.
    - `kind` and `target` say what to open:

    | `kind` | Who gets it | `target` |
    |---|---|---|
    | `chat` | The person a direct message is for | Channel id, `dm-4`. Opening that channel marks it read |
    | `task` | The people a task is for | Task id. Opening the task list marks it read |
    | `order` | New sale: cashiers. Paid: warehouse. Loaded: drivers | Order id |
    | `approval` | Discount or price: commercial director, or Başlyk above the limit. Supplier invoice: accountants | `d12`, `p5` or `HF-2026-3` |

    Purchases and imports that wait for Başlyk arrive as a direct message, so as `chat`. Group channels do not ring; they have their own unread number. Nothing is sent while the app is closed: real push needs `https` and comes later.

### Wrong information on screen

8. **Başlyk home page has fixed numbers:** 34 customers, 92% finished work, 92 800 TMT profit, +14.2%. Today's sales also shows 48 500 when the server gives an error.
9. **Bank names:** the accountant's page shows Halkbank and Senagat. The company uses other banks. Take their names from `GET /api/v1/accountant/accounts`.
10. ✅ **The accountant pages use `hidden`.** Done.

11. **WhatsApp:** the app says a task was sent by WhatsApp. Nothing is sent.
12. **Completing a task** on the Başlyk page changes only the screen. There is no call for it yet.

### Improvements

13. ✅ **Sale address.** Your `address` field is saved. The driver and the warehouse get `address`, and the rest of the note as `customerNote`; please show it. You can stop putting the address into `note`.
14. ✅ **Chat reloads by itself.** Done.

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
21. **Settings:** the discount rules are saved as notes only. The six switches always stay off.
22. **Promotions** have no API in the contract; the list is empty. The month menu must use `availableMonths` and `availablePeriods`.
23. **Long lists:** `pricing` returns about 1,500 products. Show them in a virtual list. `customers` returns 500; use `?search=` to find the others.

### Logistics

24. ✅ **Import prices** have their page. The calls:

    | Call | Use |
    |---|---|
    | `GET /api/v1/boss/valuations` | `{ pendingCount, batches: [{ batch, items }] }` |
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

### Purchasing

The role `Satyn Alma` opens `UPJUNCILIK`. Every order goes to Başlyk and then to the commercial director.

37. **Invoices above their order have no page.** The server sends them to Başlyk, but your `/boss/approvals` shows only orders:

    | Call | Use |
    |---|---|
    | `GET /api/v1/boss/purchases` | `payments` that wait for Başlyk |
    | `POST /api/v1/boss/purchase-payments/{id}/approve` or `/reject` | `{ "note": "" }`; `reject` needs a note |

38. **The accountant needs a list of supplier invoices.** `GET /api/v1/accountant/purchase-payments`, then `POST /api/v1/accountant/purchase-payments/{id}/pay` with `{ "accountLabel": "" }`.
39. **Suppliers' offers have to be typed in.** The app has no form for it, and the server does not invent offers: a new order has one. Send `POST /api/v1/procurement/orders/{id}/quotes` with `supplierName`, `totalPriceTmt`, `deliveryDays`, `note`.
40. **Changing a supplier's price or phone:** `PATCH /api/v1/procurement/suppliers/{id}` with the same fields as adding one.
41. ✅ **The real invoice is uploaded.** To open it use `attachmentUrl` with the login header.
42. **Order of steps.** An invoice or a receiving act needs an approved order; otherwise the answer is `409` with `code: "order_state"` and the reason in `detail`.
43. **Names in the code:** "Myrat B.", "Maral O.", "MDF-Turkmen HJ", `#PO-2026-105`. `chat/send` finds a person by exact name, so use names from the server. A supplier cannot be written to.
44. **Always empty:** ratings, budget and due dates. Hide them.

---

## 5. What is left in the backend

| Order | Work |
|---|---|
| Later | Attendance and leave: `/attendance/today`, `/hr/attendance/*`, `/hr/leave-documents/*`, `/hr/tabel/export` |

**These answer `409 not_available`:** all `export` and `export-pdf` calls, `waybill-pdf`, `cashier/printer/test`, `delivery/route/optimize`, `accountant/backup`, `POST /accountant/accounts`, `POST /warehouse/inventory`, and in purchasing `rfq`, `rfq/broadcast` and `send-whatsapp`.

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
systemctl restart hilli-backend hilli-live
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
systemctl restart hilli-backend hilli-live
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
