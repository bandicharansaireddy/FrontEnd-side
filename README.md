# FreshMart frontend

FreshMart is a responsive fruit and vegetable storefront with a bold neobrutalist visual system. This frontend repository contains the React application; the Spring Boot API belongs in the separate `BackEnd-` repository.

## Stack and current features

- React, TypeScript, Vite, React Router, Axios, and Lucide React
- Home, shop, product detail, cart, checkout, order history, about, contact, privacy, and terms routes
- Username registration and username/email/mobile login, protected account, password change, forgot password, OTP verification, and reset password
- Search, category filters, price sorting, product details, quantity controls, and cart persistence
- Signed-in carts, addresses, unpaid demo checkout, order history, and role-gated admin workspace through the backend API
- Responsive layouts, keyboard focus indicators, native form validation, and reduced-motion support
- Central Axios API client configured with `VITE_API_BASE_URL`

Product catalog content uses illustrative local demo data when the backend is unavailable. Guest checkout confirms a demo order locally; signed-in checkout records an unpaid demo order through the API. Neither path calls a payment provider or schedules delivery. Guest cart data is stored in browser local storage and contains only product display data and quantities; signed-in cart data is kept by the API. The authenticated profile stays in React memory. Authentication and refresh credentials are HttpOnly cookies, and reset challenges are not persisted by the browser.

## Prerequisites

- Node.js 20.19+ or 22.12+ (Vite 8 requirement)
- npm
- The FreshMart Spring Boot API for live catalog and account integration

## Run locally

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Vite serves the app at `http://localhost:5173`. Set `VITE_API_BASE_URL` in `.env.local` to the API root (default `http://localhost:8080/api`). Local environment files are ignored by Git.

## Build

```powershell
npm run build
npm run preview
```

## API integration

The shared Axios instance is in `src/api.ts`. It uses `withCredentials`, a 4-second timeout and one refresh retry for protected requests after a 401. AuthProvider restores the profile from the backend and uses the HttpOnly refresh cookie when the access cookie expires. Do not put access/refresh tokens or credentials in local storage. API calls should display safe server messages through `getApiErrorMessage` and retain the demo catalog fallback for development.

The companion backend documents authentication, catalog, cart, address, order, and admin APIs in its README and Postman collection. The backend repository is separate; do not nest it in this folder.

## Repository

Git remote: `https://github.com/bandicharansaireddy/FrontEnd-side.git`

The authenticated /customerhome route fetches categories and only the selected category from the protected catalog. Guest Home and Shop use the public catalog routes. The existing demo fallback remains available in guest browsing when the public service is offline.

The signed-in /cart view uses confirmed items, quantity counts and exact totals from the API. Guest baskets remain browser-local and import on sign-in after server confirmation. Failed requests do not add local items to a signed-in cart. The existing demo checkout is unpaid.

Cart checkout uses Razorpay Test Mode through the backend. Set the Razorpay variables in the backend process and follow the FreshMart workspace docs/PAYMENT_TEST_MODE.md. The frontend receives only the public Key ID and the provider order details.


## Windows storefront

Run `../Start-Frontend.ps1` in PowerShell. Vite serves the storefront on port 5173 and uses the backend on port 8080.


## Customer paid order history

The existing /orders page displays the authenticated customer's paid purchases, newest first. The existing empty-state button routes to /customerhome. The API provides item images, descriptions and historical amounts. The existing order cards render those details using Cart item styles and the existing image fallback.


Phase 6 clean install, TypeScript, production build and production npm audit passed.


## 2026-11-28 — Phase 7A Admin Services audit

Admin Phase 7A is planning only. The proposed dedicated login, eight dashboard actions and shared modal are documented in the FreshMart root docs/ADMIN_SERVICES_REQUIREMENTS.md.


## Phase 7B Admin Login and bootstrap

Admin Login uses /admin/login with FreshMart AuthFrame and fields. A valid ADMIN opens the existing /admin workspace. A CUSTOMER receives Access denied without obtaining an admin session. Admin logout returns to /admin/login. The standard customer Login page is unchanged.

## Phase 7C Admin Dashboard and reusable modal

The candidate adds the existing FreshMart logo, authenticated welcome and existing logout workflow to the admin workspace. Two desktop action columns collapse to one on mobile. The eight cards are Add Product, Delete Product, View User Details, Modify User, Daily Business, Monthly Business, Yearly Business and Overall Business.

One native dialog provides a labelled title, focus containment and restoration, Escape, Close and Cancel. The dialog locks background scrolling while open. Add Product uses the existing endpoint and presents validation, saving, success and error with duplicate submission protection. Existing product edit and deactivation, category creation, orders and status controls, accounts and operational statistics remain in the workspace. Report and user result components accept data explicitly. Product deletion, user lookup and modification, and paid-only business reporting await their approved API phases. Their submission controls are disabled.

TypeScript compilation and the production build passed. The production npm audit found zero vulnerabilities. Phase 7C closed after live deployment and verification on port 5173. The backend stayed UP on port 8080. All 25 Phase 7C matrix references passed. See the Admin Services test report for evidence, screenshot limitations and the distinction between live and controlled cases. Phase 7D awaits separate approval.

## Phase 7D admin product management checkpoint

POST /admin/products/add and POST /api/admin/products/add create an active product and return 201 with ProductResponse. The request contains categoryId, name, description, priceInr, stockQuantity and imageUrl. Unit defaults to each when omitted. Validation requires positive INR with up to two decimals, whole stock from 0 through 100000, an existing category and an HTTP(S) image URL. The legacy POST /products admin route remains available.

DELETE /admin/products/delete and DELETE /api/admin/products/delete accept a positive productId query parameter and return 204. Unknown product and category IDs return 404. Invalid input returns 400. All product administration routes require ADMIN and retain the existing Origin and session protections. Deletion locks the product row, checks current unresolved checkout snapshots and returns 409 on conflict. The alias and active=false edit route use the same guard. Soft deletion clears only matching cart items within the transaction and preserves the product, image and order records. A repeated deletion returns 204 when no unresolved checkout exists. Deleted products cannot be edited or reactivated. Stock and checkout writers use the same product lock.

The existing modal now selects a genuine catalog category, provides product identification when available, and requires explicit deletion confirmation before sending a request. The other six modal actions retain their existing behavior. No CSS or schema changes are included. Live deployment and disposable-product browser verification are pending.

Phase 7D closed on 2026-11-29. Live rendered Fruit product addition and removal, isolated payment conflict protection, two-customer cart cleanup and seven-page responsive comparison passed. Phase 7D is live and Phase 7E awaits approval. See the Admin Services test report for capture limitations and case evidence.

## Phase 7E administrator user management checkpoint

GET /admin/user/getbyid and /api/admin/user/getbyid accept a positive userId query parameter. PATCH /admin/user/modify and /api/admin/user/modify accept the immutable userId plus one or more of username, email and role. Changes to role require confirmRoleChange=true. Both endpoints return only id, username, email, role and joiningDate. Invalid input returns 400, unknown IDs return 404, and identity conflicts or demotion of the last active administrator return 409. Existing role and Origin checks apply. The update rechecks the acting session after acquiring locks.

Changed usernames use the registration character rule and Phase 7E's six-character minimum. Existing usernames are preserved on unchanged submissions. Username and email are normalized to lowercase and surrounding whitespace is rejected. Database uniqueness constraints remain the final backstop. Administrators may change their own identity, or demote themselves when another active administrator remains. Self changes require fresh sign-in.

User modifications lock active administrator rows in ID order and then the target identity row. Login locks the selected identity. Refresh and recovery coordinate with identity updates through the user row. Effective identity changes and revocation of the affected access, refresh and outstanding recovery credentials share one transaction. Unchanged submissions retain sessions. Product, cart, order, payment and snapshot ownership remains keyed by immutable IDs. No migrations or CSS changes were added.

View User Details and Modify User use the existing reusable dialog. Modify loads the current record before editing and requires explicit confirmation for role changes. The four business reporting cards remain deferred. TypeScript build and production npm audit passed. Live deployment, final visual comparison and complete case outcomes remain pending.

Phase 7E closed on 2026-11-29 with all 44 Admin Services references passed. Live user details and disposable identity edits passed. Isolated MySQL covered role protection, recovery revocation and rollback. The seven-page desktop and mobile comparison passed with capture limitations documented in the Admin Services test report. Phase 7F awaits approval.

## Phase 7F business reporting checkpoint

GET /admin/business/daily?date=YYYY-MM-DD, /monthly?month=1&year=2026, /yearly?year=2026 and /overall are ADMIN-only, with matching /api/admin/business aliases. Invalid input returns 400. The response contains period, timeZone, startInclusive, endExclusive, totalRevenueInr as an exact decimal string, and categories with id, name and quantitySold. Overall has null boundaries. Empty periods return 0.00 and an empty category list.

Revenue sums final stored orders.total_inr once per order, including original delivery. It includes SUCCESS and PAID only. The reporting period follows the approved payment_verified_at convention with inclusive start and exclusive end in Asia/Kolkata converted to UTC instants. Eligible legacy records with no verification timestamp appear in Overall only, with a dashboard undated-paid count. The category query groups SUM(order_items.quantity) through the current product category, including inactive products. Category reassignment can change historical attribution because order items lack a category snapshot.

A read-only REPEATABLE_READ transaction holds one MySQL snapshot for both parameterized aggregate queries. The dashboard shares the revenue eligibility rule and distinguishes paid counts and recorded totals from operational counts and Test Mode amounts. All four report actions reuse the shared modal, display only backend results and preserve existing styles. No migration, index or CSS changes are included. Isolated build and live verification evidence is recorded separately.

Phase 7F closed on 2026-11-29. All 56 Admin Services references passed. The live four report periods and dashboard matched independent read-only SQL at INR 416.00 in Test Mode totals, with Fruit 1 and Greens 3. See the Admin Services test report for query plans, reporting limits and visual evidence. Phase 7G awaits approval.

Phase 7G closed on 2026-11-29. All 46 closure references passed, and the verification index reconciles all 307 Admin Services references. Phase 8 awaits approval. See the Admin Services test report for live and isolated evidence, retained Test Mode evidence, screenshot comparison and outstanding project requirements.

## Phase 8 integration

Phase 8 integration closed with current Maven, production build, API health and disposable restart coverage, plus retained genuine provider and desktop/mobile evidence. The three implemented Payment requirements were verified. See docs/INTEGRATION_TEST_REPORT.md and docs/PHASE_8_REQUIREMENT_RECONCILIATION.md. Phase 9 awaits approval and the external payment-method gate remains open.

## Phase 9 verification

A clean frontend installation or isolated backend package build is recorded in the Phase 9 closeout. Live backend cutover requires separate approval. See docs/FINAL_PROJECT_REPORT.md in the FreshMart project root.
