# Panel screens with Mantine (the «Compacta» look)

Since 8/12/2026 the panel's screens are being rebuilt with Mantine 9 (`@mantine/core`) in a dense, dark-first look:
Geist type, 13–14 px text, mono numbers, violet accent, thin borders and small radii. The theme lives in
`components/panel-mantine-provider.tsx` (Mantine's variables point at the panel tokens, so a Mantine screen follows the
palette and mode the user picked) and the palette in `app/admin/panel.css` (`[data-palette='compacta']`).

Reference screens: `dashboard-home.tsx` (Inicio), `rejections-view.tsx` and `rejection-import-detail.tsx` (Rechazos),
`app-sidebar.tsx` (the menu, with Heroicons).

## What changes and what does not

A migration is **presentational only**. Never change hooks, queries, mutations, props, conditions, texts the office
reads, the order of the screen, toasts (`sonner`), plan-feature gating, role checks or navigation. Keep every
`data-help`, `id`, `data-section`, `aria-*` and `title` on the equivalent element: the guided tours and `?seccion=`
links find elements by them.

Shared components used by more than one screen (`asegurado-sheet`, `siniestro-sheet`, `section-scope-filter`,
`network-filter`, `require-principal`, `inbox-*`, `confirm-action-dialog`, …) stay as they are unless the migration is
about them; the palette already restyles them.

## Building blocks (`components/panel-ui.tsx`)

- `PageContainer` (`width`: `narrow` | `default` | `wide` | `full`): the padding and max width of a screen.
- `PageHeader` (`title`, `description`, `icon`, `actions`, `children`): replaces the old eyebrow (uppercase ember
  word) + big `font-display` title. Title 22 px, one dimmed line, actions on the right. Drop the eyebrow.
- `StatStrip` (`stats: Stat[]`): replaces rows of coloured KPI cards. One bordered strip with 1 px dividers, uppercase
  12 px label with a small light `ThemeIcon`, mono 24 px value, dimmed hint. A stat can be a button (`onClick`,
  `active`) when it filters the list below.
- `PanelState` (`kind`: `loading` | `empty` | `error`, `title`, `hint`, `icon`, `action`, `onRetry`, `bare`): every
  loading line, empty box and error box.

## Mantine pieces to use

| Old (shadcn / hand-made)                     | Mantine                                                                                   |
| -------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `Card` / bordered `div`                      | `Paper withBorder radius="md"` (`p="md"`); section titles `Text fz={14} fw={600}`         |
| `Button`                                     | `Button` (`size="xs"`/`"sm"`; `variant="default"` = outline, `"subtle"`, `"light"`), `leftSection` for the icon, `loading` instead of a spinner |
| icon-only button                             | `ActionIcon variant="subtle" color="gray"` (+ `aria-label`, `title`)                      |
| `Badge`, status pills, chips                 | `Badge variant="light" size="sm" radius="sm" color=…` (uppercase by default; `tt="none"` for counts) |
| filter chips / toggles                       | `Button size="compact-sm" variant={active ? 'light' : 'default'}` + `aria-pressed`, or `SegmentedControl` |
| `Tabs`                                       | `Tabs` (`variant="default"`), keep the same values                                        |
| `<table>` / shadcn `Table`                   | `Table.ScrollContainer minWidth` + `Table fz={13} verticalSpacing={8} highlightOnHover`; header row `text-[11px] uppercase tracking-wide text-muted-foreground whitespace-nowrap`; numbers `font-mono tabular-nums`; selected rows `bg="var(--mantine-primary-color-light)"` |
| checkbox                                     | `Checkbox size="xs"` (`indeterminate` for "select all")                                   |
| `Input`, `Label`, `textarea`                 | `TextInput`, `Textarea`, `NumberInput`, `PasswordInput` (`label`, `description`, `error`, `size="sm"`) |
| native `select`, `combobox`                  | `Select` / `MultiSelect` (`data`, `allowDeselect={false}` when one is required)           |
| switch                                       | `Switch size="sm"`                                                                        |
| `Dialog` / `AlertDialog` owned by the screen | `Modal centered` (title in `<Text fw={600}>`, footer `Group justify="flex-end"`; a confirm closes only when not busy: `closeOnClickOutside`/`closeOnEscape={!busy}`) |
| `Sheet`                                      | `Drawer position="right"`                                                                 |
| `Skeleton`                                   | Mantine `Skeleton h=… radius="md"`                                                        |
| tooltip                                      | `Tooltip label=…` (child must take a ref)                                                 |
| amber/red notices                            | `Alert variant="light" color="yellow" \| "red" \| "blue" radius="md"`                     |
| dropdown menu                                | `Menu` (`Menu.Target`, `Menu.Dropdown`, `Menu.Item leftSection`)                          |
| `Separator`                                  | `Divider`                                                                                 |
| progress bars                                | `Progress` / `Progress.Root` + `Progress.Section`                                         |

Colours: `violet` = the panel's accent (ember); states use `green`, `red`, `yellow`, `blue`, `gray` (their `light`
variants are 15 % alpha in dark mode). Text colours `c="dimmed"`, `c="red"`. Never hex, `bg-white` or `text-black`.

Type: no `font-display` big titles, no `clamp()` sizes, no emoji in headings. Numbers (amounts, counts, dates,
policies, phones) in `font-mono tabular-nums` (or `ff="monospace"`). Tailwind utilities still work next to Mantine
(utilities beat Mantine's layer) for layout: `flex`, `grid`, `gap-*`, `min-w-0`, `truncate`, borders with `border-line-2`.

A count inside a `SegmentedControl` or a button needs `shrink-0` on its `Badge`: it is the only part that can shrink, so
it is the one that gets cut. The control does not scroll either: on a phone, options that do not fit are out of reach.

Icons: keep the screen's `lucide-react` icons (Heroicons are only for the menu).

Compound `Modal.Content` / `Drawer.Content`: Mantine puts their `className` and `style` on the fixed outer box
(`.mantine-Modal-inner`) too. A `relative` there drops the modal below the page, and a `flex-col` stretches the drawer
across the screen. Put the content's classes in the root's `classNames={{ content: '…' }}`, or the layout in a div of
its own inside the Content. `data-*` attributes (`data-help`) stay on the content only.

## Phones and touch

The office also works from a phone. Two variants of `panel.css` cover it; check a screen at 440, 360 and 820 px wide.

- **`touch:`** is a narrow screen or a finger as the pointer (tablets too). What is tapped is 44 px there: menu rows, a
  record's X, its tabs and its buttons. The panel's `rem` is 15 px, so write `touch:h-[44px]`, not `touch:h-11`. With a
  mouse nothing changes size.
- **Lists fold**: `<Table.ScrollContainer minWidth={…} className="table-fold">` turns each row into a small card of two
  columns when the list itself (not the window) has less than 720 px. Each cell takes the next place and says otherwise
  with `fold:`: `fold:order-1` (second line), `fold:hidden`, `fold:col-span-2`, `fold:[--fold-indent:41px]` (lines up
  under the name, past the initials), and on the row `fold:[--fold-columns:auto_minmax(0,1fr)_auto]` when it starts with a
  checkbox. What decides (an amount, a state) goes on the right of the first line. The heading is gone, unless it has a
  checkbox or a sort: a figure that needs its heading to be understood carries its own word (`<FoldLabel>`, or `<FoldLabel block>` to put it on top).
- **A table with a column per month** (Balance) does not fold: a phone shows one month, with arrows to the next ones.
- **Records** take the whole screen: `useRecordDialog` returns `phone` and `height`, and `RECORD_CLOSE` is the class of
  the X. Only the name and the X stay fixed; contact, badges and actions scroll away with the rest, and short data goes in
  two columns, so what the record was opened for is in sight at once.
- `useIsPhone()` (`hooks/use-is-phone.ts`) is for a layout that is another one on a phone, also lying down. For sizes and
  columns use the variants.

## Crossfades

What replaces something on screen fades in while the old one fades out. These pieces already have the panel's timings
and are off with «reduce motion»; do not write new ones:

- **Loading → data, or any swap inside a screen**: `<Crossfade swapKey={listState({ isLoading, isError, isEmpty })}>`
  around the states (`components/crossfade.tsx`). The key names what is shown, never the data: a refetch, a search or a
  poll must not fade. A top margin goes on the `Crossfade`'s `className`, not on its content.
- **Tabs**: `<TabPanels panels={{ value: … }}>` inside `Tabs`, in place of one `Tabs.Panel` per tab.
- **Filters and pages of a list**: `const shown = useShownView({ status, page }, isPlaceholderData)` and a second
  `<Crossfade swapKey={shown.key}>` around the rows only (filters and pager stay outside, so they keep the focus). The rows
  are drawn with `shown.view`, not with the filter just picked. While the new ones load, dim with `isPlaceholderData`,
  never with `isFetching`: a poll would dim them too. Two things stay out of the view: what is typed in a search, and a
  sort whose button is in the table's header (it would lose the focus).
- **Steps**: `Crossfade` keyed by the step. In the pages without the panel around them (login, recuperar, activar) inside
  `<CenteredColumn>`, which slides to its new place when a step is taller. It slides only when the page itself renders:
  keep the step's state there.
- **Two contents that scroll** (the assistant's greeting and its conversation, a chat and the next one): `Crossfade` with
  `fill` around the scroller, not inside it, so the one leaving keeps its place while the new one starts at its own. A ref
  they share (the scroller, the box to write in) goes through `useSwappedRef`: a plain one is emptied by the one leaving.
- **Photos from the API**: `<FadeImage>` (`components/fade-image.tsx`) instead of `<img>`. It fades in once loaded;
  `loadingClassName` keeps its room until then when nothing else gives it a size.
- **A record's modal**: closing it sets its id to null; render `useLastPresent(id)` so the content stays until it is gone.
  When what empties it is something else (a selection, a count), `useWhileOpen(value, open)`.

Do not fade what grows on its own (an answer being written, new messages, a poll): in Whatsapp the key is the chat, and
inside it only «no messages yet» → «messages».

Do not fade a list whose rows keep their own open state (Liquidación, Consumo de la red): swapping it would close them.

Going to another screen fades on its own (`<ViewTransition>` in `AdminShell`, rules in `panel.css`). Change the query with
the hooks of `use-address.ts` (`docs/panel/navigation.md`): a bare `history.replaceState(null, …)` would fade the whole
screen. The theme fades too, only when it is picked in Apariencia (`fadePanelTheme` in `lib/panel-theme.ts`).

## Shared element

What is touched travels to what it opens, and back when it closes. The browser draws it over the page (view transitions,
`lib/shared-element.ts`, rules in «Shared element» of `panel.css`), so no `overflow` on the way clips it. It is off with
«reduce motion», and without view transitions things open as they always did.

- **A row and its record**: mark the same things on both sides with `data-shared` (`mark` for the initials or icon,
  `name` for the name), open with `openShared(event.currentTarget, open)`, from the keyboard too, and give the record what
  `useRecordDialog(opened, onClose)` returns: `<Modal.Root {...root} size={…}>` and
  `<Modal.Content ref={surfaceRef} data-shared-surface="dialog">`. It also fixes where the dialog starts (not `centered`:
  the header has to stay where the name landed when the rest loads), puts it under the assistant, which can open over a
  record, and leaves Escape to the assistant while it is open.
- **The record's header has to be there at once**: the list passes what it already knows (`known`), and only the rest
  loads. With a skeleton in its place nothing travels.
- **Photos**: `onClick={viewPhoto}` on the link and `data-shared="photo"` on its `FadeImage`. The photo opens whole over
  the panel (`PhotoViewer`, one in the shell). It is still a link: ctrl, ⌘ or the middle button open it in another tab.
  PDFs keep opening in another tab.
- **Tabs**: `<TabsList>` (`components/tabs-list.tsx`) instead of `Tabs.List`: one line that slides under the open tab.
- **Assistant**: `TravellingMark` on what opens the panel and on its header; `AssistantMark` everywhere else.

Not for a chat in Whatsapp (every avatar is the same), nor from one section of the menu to another. A record opened from
a link, a notice or the assistant has nowhere to come from, so it opens with the dialog's own animation: leave it.

## Magnification

In the side menu the icon under the mouse grows and the ones around it grow less, as in the Mac's dock: `useMagnify`,
`MagnifyColumn` and `Magnified` (`components/magnify.tsx`). Only the icon grows, so rows, texts and what is clicked stay
in place. It follows a mouse only (never a finger) and is off with «reduce motion». Keep it for a column of icons one
moves along, not for buttons on their own or tables.

The menu has no scrollbar. `menu-scroller` (`panel.css`) fades its bottom edge while there is more below, also when it is
down to icons: every entry has to be within reach on a short screen.

## Checks

```bash
pnpm dlx prettier@3 --write --single-quote --no-semi --print-width 120 --arrow-parens avoid <files>
pnpm exec tsc --noEmit
pnpm exec eslint <files>
```
