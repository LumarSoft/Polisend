# Developer, Owner and zones

How the panel splits the platform from the carteras. The plan is `docs/PLAN-OWNER-ZONAS.md` (§6) in the `john/`
folder above; the API contract is `docs/handoff/owner-zones-step3/contract-final.md` and its addendum.

## Roles

| Role | Who | Panel |
|---|---|---|
| `DEVELOPER` | Lumar, the platform | Platform screens only. Sees money. Never enters a cartera. |
| `OWNER` | Owner of a network of zones | "Mi red", "Usuarios" and Administración (Facturación, Configuración) of the whole network, then a trimmed SuperAdmin menu of the acting principal (Inicio, Métricas, Asegurados, Cobranzas, Ayuda). Never sees an amount. |
| `SUPERADMIN` | Runs one principal | As before. "Usuarios" adds a "Productores" tab. |
| `ADMIN` | Works some codes of one principal | Unchanged. |
| `NICO` | Lumar's commercial partner | Facturación (Tablero, Liquidación, Planes), read-only, Ayuda › Soporte, where it answers the offices, and Mi cuenta. Sees money. |

- The partner's account may also work inside one organization (30/12). `/users/me` then answers `role: SUPERADMIN` with
  `platformPartner: true`, so every screen treats it as a SuperAdmin of that organization with nothing to do for it, and
  `useRole().isAlsoPartner` adds the platform's part: the menu's second block, «Plataforma» (`PLATFORM_NAV`:
  Facturación with Tablero, Liquidación and Planes, and Soporte). It has no «Soporte» button in the top bar, because it
  answers the cases (`attendsSupport`). The footer names it `SuperAdmin · Socio`. Its organization sees it by its name,
  and in Usuarios read-only.
- No role literal outside `lib/roles.ts` and `src/types/api/`. An ESLint rule enforces it. Use `useRole()`
  (`isDeveloper`, `isPartner`, `isAlsoPartner`, `attendsSupport`, `isOwner`, `isSuperAdmin`, `isAdmin`, `canManageOrg`,
  `seesMoney`) or `ROLES`.
- Labels: `Lumarsoft · Developer`, `Nico · Socio`, `Owner`, `SuperAdmin`, `Admin` (`roleLabel`).
- Money (`USD`, price, cost, margin, profit, budget) renders only when `seesMoney` is true, that is, for the
  Developer and its partner. For `isAlsoPartner` it is false: amounts are only in `/admin/plataforma`, and its
  organization's Facturación is the SuperAdmin's. A button that changes something in Facturación, and
  «Costos reales» or «Proyección», need `isDeveloper`: the API answers 403 to the partner. The Owner, SuperAdmin and Admin see plans and consumption in tokens (see «Tokens» below).

## Acting principal (Owner)

- `useActingPrincipal()` (`context/acting-principal-context.tsx`) holds the principal an Owner works in.
- The choice is kept per user and per browser tab. `sessionStorage` holds `panel.acting.<userId>`; `localStorage`
  holds the last one (`panel.acting.last.<userId>`) as the starting value. Logging out clears both.
- `lib/api-client.ts` sends it as `X-Acting-Principal` on every request of an Owner (`apiRequest`, `apiStream`,
  `apiDownload`). The id is captured when the request is created. A response for another principal is dropped.
- Changing the principal remounts the panel content under a new `QueryClient` (`app/admin/providers.tsx`). Filters,
  open sheets, the assistant and drafts start over, on the same tab and without URL params. Changing the productor
  is only a filter.
- `ACTING_PRINCIPAL_INVALID` (or `actingInvalid` on `/users/me`) clears the choice, goes back to the own principal
  and shows «Ya no tenés acceso a ese principal».
- A dropped response (no echo, or another principal's) asks for `/users/me` again: an Owner the Developer took back
  to SuperAdmin gets answers without the echo, and only its profile ends the Owner session (the content remounts on
  its own principal, «Tu cuenta ya no es Owner»).
- A write sent only later (after reading an Excel, or after the changes before it) passes
  `startedIn: panelIdentityFor(token)`, taken when the person acted: if the Owner switched principal, or entered or left
  support, meanwhile, `apiRequest` does not send it (`PANEL_IDENTITY_CHANGED`).

## Cascading filter

- Zona › Principal › Productor in every Owner work tab, in the place of `ScopeFilter`. Productor shows only where
  the data is per code. SuperAdmin and Admin keep `ScopeFilter`.
- A new work screen needs: `SectionScopeFilter` + `useScopeFilterState()` on top, its data inside
  `<RequirePrincipal>`, its queries with `enabled: useTenantQueriesEnabled()`, and its route in
  `SCREENS_WITH_NETWORK_FILTER` (`lib/panel-areas.ts`).
- A zone that does not hold the acting principal leaves Principal empty. The screen then shows «Elegí un principal
  de la zona …» and no data: work screens never mix principals.
- Network-wide lists (Mi red, Usuarios, Consumo de la red) use `<NetworkFilter mode="network">`: there the three
  levels are plain list filters.

## Routes

| Route | Who | What |
|---|---|---|
| `/admin/red` | Owner | Mi red: zones, principals, productores and their Admins. «Sin SuperAdmin · crear uno», «Entrar», «Ver usuarios». |
| `/admin/red/consumo` | Owner | Consumo de la red: plan, plan tokens, sent and campaign messages, and «Cambiar» on each number's plan in the running month. No amount. Productor = the numbers billed to that code. |
| `/admin/usuarios` | Developer, Owner, SuperAdmin | One screen and one form for SuperAdmins and Admins. `?principal=<id>` preselects one. |
| `/admin/owners` | Developer | Owners y zonas: Owners with their zones and «2 pasos» badge; zones, plus a «Sin zona» row. |
| `/admin/cuenta` | Every role | Mi cuenta, with «Verificación en dos pasos». The only Configuración screen of the Developer. |
| `/admin/soporte` | Developer, partner | Soporte: the offices' cases, answered live (`docs/panel/support-chat.md`). An office goes back to Inicio. |
| `/admin/plataforma` | The partner that works inside an organization | The platform's Facturación (Tablero, Liquidación, Planes), the same view the partner has at `/admin/facturacion`, which here is its organization's. Everybody else goes back to their home. |
| `/admin/activar` | Public | Choose a password from a mailed link. Outside `(panel)`. |
| `/admin/recuperar` | Public | «¿Olvidaste tu contraseña?»: a 6-digit code by e-mail, then a new password. Outside `(panel)`. |

- `DEVELOPER_PATHS` (`lib/panel-areas.ts`) is the Developer's whole panel. Any other path, a pasted cartera URL
  included, goes back to Organizaciones, and no tenant request fires. `PARTNER_PATHS` is the partner's, back to
  Facturación. `PLATFORM_ONLY_PATHS` are the platform's screens closed to every office but `isAlsoPartner`.

## What changed for each role

- **Developer.**
  - Organizaciones gets a Zona column and selector. Its detail links to Usuarios instead of listing users.
  - "Nueva organización" uses the new-principal form, with an optional first account by invitation.
  - Facturación → Tablero groups Owner › Zona › Principal › Número, plus "Sin zona" (see «Tokens» below).
  - New screens: Owners y zonas, and Usuarios for every principal.
- **Owner.**
  - Home is Mi red.
  - Above the menu of the acting principal, a "Mi red" group: Mi red, Usuarios and Administración (Facturación,
    Configuración).

## The Owner's trimmed panel (18/11/2026)

- The Owner does not use an office's day: `OWNER_HIDDEN_PATHS` (`lib/panel-areas.ts`) leaves Asuntos pendientes,
  Whatsapp, Campañas, Solicitudes, Siniestros, Rechazos and Números out of its menu, the shell sends a pasted URL of
  them to Inicio, and the sidebar does not load their pending counts.
- Facturación (`/admin/facturacion`) renders `NetworkUsageView variant="billing"`: the network's tokens with
  Todas/Todos at every level of `<NetworkFilter mode="network">`. `/admin/red/consumo` still answers, out of the menu.
- Configuración is global (`OwnerSettingsView`, no filter, no principal): Cuenta (with the codes preference), Logo
  (its own principal's, sent with `forPrincipal` = home) and Triunfo (only the web-service user). Assistant, hours,
  prices, coverages and each principal's Triunfo access stay with the SuperAdmins.
- Inactive codes and the ones Triunfo blocks (`triunfoBlocked` from `/hierarchy/tree` and `/hierarchy/principals`)
  are hidden in Mi red, Usuarios › Productores and the filters unless «Mostrar códigos inactivos y bloqueados» is on
  (Configuración › Cuenta, Owner and SuperAdmin; `hooks/use-hidden-codes.ts`, per browser).
  - The sidebar header shows the active zone and principal.
  - Tareas opens on "Todo el equipo"; the Owner is never an assignee.
  - The "nuevo" marks of Novedades and Mejoras are hidden.
- **SuperAdmin.**
  - Usuarios has no branch question: the principal is its own.
  - A "Productores" tab holds the principal's codes. It is the same `PrincipalCodesBlock` that Mi red uses.
  - "Alta guiada de productor" replaces the old branch flow of "Nuevo usuario".
  - It never sees an Owner or the Developer.
- **Admin.** Nothing, apart from the vocabulary of plan §6.5.
- **Everyone.**
  - Optional two-step verification: login second step, Mi cuenta card, «2 pasos» badge and reset in Usuarios and
    Owners y zonas.
  - Password-setup links (`/admin/activar`).

## The Developer and accounts (decision of 17/11)

The Developer manages users without seeing data. In any principal it may:

- create SuperAdmins and Admins, always by invitation. There is no password field: «Polisend nunca elige ni ve
  contraseñas; la persona la elige con el enlace»;
- change an account's name, role, codes and principal. Moving an account drops its codes; an Admin picks new ones;
- delete an account, the last one of a principal included;
- restore a deleted account (the 409 `EMAIL_RESTORABLE` of "Nuevo usuario"). It sends no password: the API mails a
  link;
- send the password-setup link and reset two-step verification.

Two limits stay, because with either the platform could log in as the person:

- the Developer never chooses or changes a password;
- the Developer never changes the e-mail of an existing account. The field is read-only, with the reason.

Its session still gets 403 on every data route. Each of these acts mails the principal's SuperAdmins and Owners
(«El equipo de Polisend modificó una cuenta de …»); the dialogs say so.

A restore (any role) lands only in the principal the form shows, or changes nothing. The API brings an account back
in the principal it was deleted from and the 409 does not name it, so its code check decides: an Admin goes back with
the codes chosen; a SuperAdmin restored by an Owner or the Developer goes back as an Admin with one code of the
form's principal and is then promoted (two notices for the Developer: restored, role changed). A miss says «Ese
usuario eliminado era de otro principal».

Any `PLATFORM_*` refusal the API still returns is shown with the API's Spanish message (`apiErrorMessage`).
Owner and SuperAdmin keep their rules: they may type a password (empty = invitation), edit the e-mail, and never
move an account to another principal.

## Tokens, password recovery and consumption per Admin (decisions of 17/11)

Plan: `docs/PLAN-TOKENS-Y-RECUPERACION.md` in the `john/` folder above (§1 decisions, §2 API contract, §3 panel).

### Tokens

- Every role but the Developer sees plans and consumption in **tokens**: 1 message = 1 token, a campaign message = 2.
  The API keeps its JSON names (`messages`, `includedMessages`, `messagesUsed`, `consumedMessages`, `planMessages`):
  they already hold tokens. Wording helpers: `lib/tokens.ts` (`tokens(n)`, `TOKENS_HINT`) and `<TokensHint>`
  (`billing-ui.tsx`), shown next to every consumption view (Facturación › Consumo and Por administrador, Números,
  Consumo de la red).
- Facturación › Consumo, Números, the sidebar bar, the limit notice (`plan-limit-actions.tsx`), Consumo de la red, Mi
  red and the assistant's suggestions say tokens. No `USD`, price or `$` of the platform outside the Developer
  (insurance prices in ARS and campaign premiums are the office's own, not platform money).
- The landing shows the plans in tokens without a price and a «Consultanos» button (`src/lib/plans.ts` reads
  `GET /public/plans` → `{ plans: [{ name, tokens, isTrial? }], blockTokens? }`, and falls back to `messages` /
  `blockMessages` of an older API; a price is never read). The structured data has no offers.

### Developer's and partner's Facturación

- Costos reales (Developer only, its first tab; `real-costs-tab.tsx`, `GET /platform/real-costs`): the
  providers' costs next to the Costo Lumarsoft, by kind of use and by organization and number. It loads as its own
  chunk. The badge of each number says where its Meta cost comes from: «Meta» (what it charged in USD), «Lista» (its
  count at list price) or «Polisend» (our record at list price).
- Proyección (Developer only; `projection-tab.tsx`, `GET /platform/real-costs/projection`): what a month and the first
  year would leave with other clients, numbers per client, tokens or price per number. Every field starts on the average
  of the reference month (`?mes=`, the last finished one without it) and goes back to it when emptied. The API does the
  sums and writes the texts; the panel sends what was typed, which stays out of the address.
- The partner sees Tablero, Liquidación and Planes as the Developer does, without «Cerrar mes» nor the catalog's
  buttons.
- Tablero: cards Facturado, Costo Lumarsoft, Margen de ganancia, Margen Lumarsoft and Margen Nico; the table, grouped
  Owner › Zona › Organización › Número, has exactly Tokens usados, Tokens del plan, Costo Lumarsoft, Margen de
  ganancia, Margen Lumarsoft and Margen Nico (`settledTokens`, `planTokens`, `costUsd`, `marginUsd`,
  `lumarsoftMarginUsd`, `nicoMarginUsd`; a null amount renders «—»). An Owner's row sums its zones with the API's rule
  (`sumBillingTotals`, `lib/platform-billing-groups.ts`): an amount is null as soon as one part is null, and an empty
  group sums to 0. The provider costs are shown only in Costos reales.
- Liquidación: Costo Lumarsoft (per token), Margen de ganancia, Margen Lumarsoft, Margen Nico and Total Lumarsoft
  (the API's settlement fields keep their names). Planes: «Tokens» and «Por token».

### Plan per number

- `PlanSelect` (`billing-number-parts.tsx`) changes the plan of the running month with
  `PATCH /admin/billing/numbers/:id/plan`. SuperAdmin and Owner (`canManageOrg`): Facturación › Consumo, Por
  administrador and, for the Owner, «Cambiar» in each number of Consumo de la red.
- In Consumo de la red the number may belong to a principal other than the acting one. The popover reads that
  principal's `/admin/billing` and sends the change with `forPrincipal` (`lib/api-client.ts`): X-Acting-Principal
  carries the number's principal **for that request only**, the answer must echo it like any other, and the panel
  stays on its acting principal (no remount). `forPrincipal` is ignored outside an Owner's session.
- «Cambiar» shows only when the answer on screen is for the chosen month, the API has not closed it and it is
  Argentina's running month (`thisMonth()` in `billing-ui.tsx`, the API's `currentPeriod()`; never the browser's local
  clock). The popover checks again that `/admin/billing` (the API's running month) answers that same month.

### Por administrador (SuperAdmin, and an Owner inside a principal)

- Facturación › Por administrador reads `GET /admin/billing/by-admin?period=` → `{ period, admins: [{ userId, name,
  email, codes: [{ id, code, name }], numbers }], unassigned }` (numbers in the shape of `/admin/billing`). One
  collapsible block per Admin with its codes, tokens used against the plans' and each number with its bar and, in the
  running month, `PlanSelect`; then «Sin administrador». The catalog comes from `/admin/billing`.

### Password recovery

- `/admin/login` links «¿Olvidaste tu contraseña?» to `/admin/recuperar` (public, outside `(panel)`, like
  `/admin/activar`; no session is read or ended). Step 1: the e-mail → `POST /auth/password-reset/request`, always
  the neutral «Si el correo tiene una cuenta, te mandamos un código». Step 2: the 6 digits, the new password twice
  (the activation's rules) → `POST /auth/password-reset/confirm`; `PASSWORD_RESET_INVALID` says the code is wrong or
  expired; a 429 on either step (too many requests or confirms from one connection) asks calmly to wait a few minutes.
  «Reenviar código» unlocks after 60 s. Success leaves the e-mail for the login form (tab storage, never the URL). No
  retries; the e-mail and the code live only in memory.

### Usuarios: read-only rows (Owner, SuperAdmin)

- `GET /hierarchy/users?includeReadOnly=true` adds rows with `readOnly: true` (no principal, zone or codes,
  `twoFactorEnabled: null`): for an Owner, role `DEVELOPER` or `OWNER`; for an Owner and a SuperAdmin, the platform's
  partner working inside one of their organizations (role `SUPERADMIN`, label «Polisend · <organization>»). The panel
  asks for them only when it shows them: an Owner with its checkbox, a SuperAdmin always. The Rol column shows the API's `label` («Lumarsoft · Developer», «Owner · <shared
  zones>»), or the role's name without one. They render after the managed accounts under «Solo lectura», with «—» in
  those columns, a lock instead of the actions menu, and only when no zone, principal, productor or role filter is on
  (the search still applies). `isManagedUser` / `isReadOnlyUser` (`lib/network-users.ts`) split the list; every form and dialog
  only ever gets managed accounts.

## Code groups (18/11/2026)

A principal with hundreds of codes (a zone's) orders them in groups: `PrincipalCodesBlock` (Mi red, Usuarios ›
Productores) shows a search box, «Nuevo grupo», one collapsible section per group (rename, delete; deleting leaves its
codes «Sin grupo») and «Sin grupo». A code moves by dragging its row onto a section or with its «Grupo» selector
(`PATCH /hierarchy/principals/:id/codes/:codeId` with `groupId`). The grouped layout shows when the principal has
groups or more than 20 codes; the first groups come from an operations script, one per Triunfo organizer with two or
more productores.

## A zone's groups as principals (18/11/2026)

A principal can hold a zone's productores and be shown as its code groups (`groupsAsPrincipals` from
`/hierarchy/principals`): the Owner's work filter lists each group (an organizer's principal or an independent
productor) at the level of a principal, plus «Sin clasificar» while some codes have no group, and never the holding
principal itself. Choosing a group sets `selection.groupId` (kept in the stored selection): the content remounts only
when the principal changes, the productor level offers the group's codes, the sidebar section and the brand take the
group's name, and `useScopeFilterState` sends `codeGroupId` to Asegurados (list and KPIs), Cobranzas, Métricas and
Inicio. Reclassifying is moving codes between groups in Mi red: no data moves.

## Owner: Inicio, Mi red, Usuarios and Facturación (18/11/2026, night)

- Tareas joins `OWNER_HIDDEN_PATHS`: it is the office's own work.
- Inicio for the Owner: counts only (Asegurados, Solicitudes nuevas, Uso del bot, Siniestros abiertos) and charts
  without premium. «Uso del bot» = `GET /admin/dashboard` `bot`: chats of the month the bot handled without a request
  for a person.
- Mi red: a principal with `groupsAsPrincipals` is not a card: its groups are shown as the zone's principals
  (`PrincipalCodesBlock asPrincipals`) with Entrar (`selectGroup`), rename, «Fusionar» (merge into another one,
  `POST …/groups/:groupId/merge`) and delete; the zone header counts principals and independent productores. Its
  Principal filter lists the groups too (`NetworkFilter expandGroups`); Usuarios and Facturación leave such a
  principal out.
- Usuarios: rows grouped by principal (a heading per principal), a «Dos pasos» filter, and the Owner's read-only
  accounts only with «Mostrar también las cuentas de Lumarsoft…».
- Facturación: search (number, branch, principal, productor), «Estado» (con consumo, cerca del límite, límite,
  pausado, sin consumo) and principals without numbers only with «Mostrar principales sin números».
- Inicio, «Todos» in a zone (18/11): `SectionScopeFilter allowZoneTotal` adds «Todos · Toda la zona sumada» at the
  principal level; choosing it clears the principal (`clearPrincipal`) and Inicio shows `GET /hierarchy/dashboard
  ?zoneId=` (every principal of the zone added up, counts only). The shell does not ask for a principal on Inicio with
  a zone chosen; the other work screens still do.

## User form: zone first, a zone's productores through an Admin (18/11/2026, night)

- «Zona» comes first (`ZonePicker`, from the list's zone filter, the principal's zone or the only one); «Principal» /
  «Depende de» lists only that zone's principals and stays disabled until a zone is chosen.
- A principal with `groupsAsPrincipals` is offered as its groups (`principalId:groupId`), never as itself; an Admin also
  gets «Sin clasificar» (its codes without a group).
- Since 19/11 (Lucas): **SuperAdmin of one or more of a zone's principals, Admin of one.** Choosing a group as Admin
  checks its active codes, and the list shows only that group's codes (an Admin sees a single group; the API refuses
  two). Choosing it as SuperAdmin opens «Principales que administra» (`GroupsPicker`) with that group checked and the
  zone's other groups to add. The API stores that SuperAdmin as an ADMIN with `codeGroupIds` (UserCodeGroup): it sees
  every code of those groups as they are, and nothing of the whole zone (numbers, settings, user management, mails to
  SuperAdmins). The form sends `role: ADMIN` + `codeGroupIds` (`apiRole`, `codesBody`) and shows it as SuperAdmin
  everywhere (`shownRole()` in `lib/network-users.ts`): the role badge and filter of Usuarios (filtered in the panel,
  not by the API), the sidebar footer (`managedGroups` of `/users/me`) and the delete dialog. Its panel is an Admin's,
  branded with its groups' names (`organization.displayName` from the API).
- Usuarios lists a zone principal's accounts under their groups (`userHeading()`): a SuperAdmin of groups under its
  groups, an Admin under the group of its codes; an old SuperAdmin of the whole principal (none in production on 19/11)
  stays under the principal and is fixed by editing it (choose its groups).
- The summary and the fixed principal of an edit name the groups.
- Codes of different real principals still cannot share one account (a user belongs to one principal).

## Support: the Owner inside a SuperAdmin's or Admin's panel (19/11/2026)

Lucas: the Owner must be able to help any SuperAdmin or Admin of its network "con las mismas funcionalidades que tenga
este", clearly apart from its own Owner view so configuration is never mixed up. The Owner's own panel stays as it was
(network, Inicio of the zone, cartera in counts); everything else is done inside the person.

- **Entering.** Usuarios (Owner) › a row's menu › «Entrar a dar soporte». `SupportProvider`
  (`context/support-context.tsx`, above the acting principal) keeps the user in this tab's sessionStorage
  (`lib/support-storage.ts`, tied to the session's token) and the API client sends `X-Support-User` on every request
  instead of `X-Acting-Principal`. `/users/me` then answers the user's profile with `supportedBy`, so the role, menu,
  Inicio with amounts, organization and its Configuración are the user's own. Another tab stays in the Owner's panel.
- **Seeing it.** `SupportBanner` sits over every screen: «Modo soporte · Estás en el panel de … (rol de principal). Lo
  que hagas queda registrado a tu nombre» and «Salir del soporte», which goes back to the Owner's Usuarios.
- **What stays the person's.** Mi cuenta shows that only that person changes its account (the API answers
  `SUPPORT_ROUTE_BLOCKED` to `PATCH /users/me` and `/auth/2fa`). Its "seen" marks don't move, and the assistant's
  history made in support is the Owner's. Every change is in the activity log against the person and the Owner.
- **Refused.** A user that can no longer be helped (`SUPPORT_USER_INVALID`, or `supportInvalid` on `/users/me`) takes
  the panel out of support with «Ya no podés dar soporte a esa cuenta». Logging out or another login forgets it.
