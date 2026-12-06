# UX Standards

Interaction rules that apply to every screen. Specs reference these instead of repeating them. Visuals and voice: [theme guide](theme-guide.md). Strings: [copy catalog](copy-catalog.md).

## 1. Feedback and timing

| ID | Rule |
|---|---|
| <a id="ux-01"></a>UX-01 | **Optimistic UI** for task actions (complete, edit, delete, reorder fields). The change shows at once and syncs in the background. If the server rejects it, revert the row and show `error.save_failed` with Retry. |
| <a id="ux-02"></a>UX-02 | **Notes are not optimistic.** After Make tasks, the editor shows "Reading your note…" (`note.reading`) until the result arrives. The result screen opens only with the real plan. |
| <a id="ux-03"></a>UX-03 | **Loading thresholds:** nothing for the first 300 ms. Then a skeleton in the shape of the content (never a full-screen spinner). After 10 s, add `error.slow` with Retry. |
| <a id="ux-04"></a>UX-04 | **Toasts** show for 5 s each. Up to three show at once, stacked: the newest in front, the older ones behind it, each a little smaller with only its top edge showing; a fourth drops the oldest, whose Undo stays available from the row it changed. Hovering or focusing the stack opens it into a list (newest at the bottom, oldest at the top); on a phone a tap opens it and another tap closes it, a tap on Undo or Retry staying that button's. A thin bar along the bottom of each toast shows the time left and stops whenever the toasts are paused, so a pause keeps the time left. A new toast rises into place with a spring, and a closed one fades and shrinks; on a phone a swipe moves the whole toast with the finger, past 70 px it flies off that way and closes, short of that it springs back; while it is swiped, the toasts behind move toward their new places in step with the swipe (a little for a short swipe, all the way and with their text showing when it is nearly gone). Pulling the stack down past 60 px closes every toast, and the stack stays down until they have faded; a shorter pull springs back. A closing toast never shows over the front one. With reduced motion the list is always open and nothing slides. Hovering, focusing or touching any toast, or an open stack, pauses them all, and they restart when focus leaves (WCAG 2.2.1). Each keeps its own action (Undo, Retry) and close; screen readers hear each new toast once. |
| <a id="ux-05"></a>UX-05 | **Undo in toasts** reverses exactly the action named. It works offline (it is a local edit like any other). |
| <a id="ux-06"></a>UX-06 | **Double submit** is impossible: a primary button turns busy (spinner inside, label kept for screen readers) and ignores taps until the request ends. Note and task creation also carry a client ID, so a retry can't duplicate ([ADR-003](../07-architecture/decisions/ADR-003-offline-note-queue-and-idempotency.md)). |
| <a id="ux-07"></a>UX-07 | **Errors stay until fixed or dismissed.** Field errors show under the field on blur and on submit, never while typing the first time. The first invalid field gets focus on submit. |

## 2. Focus and keyboard

| ID | Rule |
|---|---|
| <a id="ux-10"></a>UX-10 | Opening a sheet or dialog moves focus to its first field, or to its title if it has no field. Focus is trapped inside. Escape closes it (unless it has unsaved input, then [UX-13](#ux-13)). |
| <a id="ux-11"></a>UX-11 | Closing a sheet, dialog or pushed screen returns focus to the control that opened it. If that control is gone (the task was deleted), focus goes to the list heading. |
| <a id="ux-12"></a>UX-12 | **Shortcuts:** Ctrl+Enter submits the note editor and every sheet. Enter in a single-line field submits the form. `/` opens Search on list screens when no field has focus, and Ctrl+K opens it anywhere in the signed-in app. |
| <a id="ux-13"></a>UX-13 | **Unsaved input:** closing the note editor with text asks "Discard this note?" (Discard / Keep editing). Meanwhile a draft is kept on the device, restored if the app closed mid-note. Closing a sheet with changes asks "Discard changes?" (`common.discard`). |
| <a id="ux-14"></a>UX-14 | Tab order follows the visual order. Every control has a visible 2px focus ring ([NF-2](../05-quality/nfr.md#nf-2)). |
| <a id="ux-15"></a>UX-15 | **Modal Dialog & Settings Scroll Locking:** Opening a dialog (Settings modal, Search popup, TaskPanel popup) locks background body scrolling (`useBackgroundScrollLock` intercepting touchmove and wheel events without shifting layout) and renders a backdrop with `bg-scrim/60 backdrop-blur-[2px]`. |

## 3. Viewport

| ID | Rule |
|---|---|
| <a id="ux-20"></a>UX-20 | Fixed bottom bars (capture bar, primary buttons) sit above the on-screen keyboard, using `visualViewport` to measure it, and above `env(safe-area-inset-bottom)`. |
| <a id="ux-21"></a>UX-21 | A focused field is scrolled into view above the keyboard. Inputs use 16px text or larger, so iOS doesn't zoom. |
| <a id="ux-22"></a>UX-22 | Inputs set `inputmode`, `autocomplete` and `enterkeyhint` (email, current-password, new-password, search, done). |
| <a id="ux-23"></a>UX-23 | No horizontal scroll from 320px wide. Long words in titles wrap (`overflow-wrap: anywhere`). |
| <a id="ux-24"></a>UX-24 | Below 768px wide the app is one centred column up to 600px ([NF-8](../05-quality/nfr.md#nf-8)). The capture bar, tab bar, toasts and sheets are as wide as that column, not the window, and the paper background fills both sides. The header shows Search and the account avatar at the top right. |
| <a id="ux-25"></a>UX-25 | The side margin is at least 20px (`space-20`) at every width, plus `env(safe-area-inset-left)` / `env(safe-area-inset-right)` when a phone is held sideways. |
| <a id="ux-26"></a>UX-26 | Held sideways (a viewport about 320–420px tall), the bottom bars stay visible and the content scrolls above them; no fixed element covers a list row or a field. When the viewport is 480px tall or less, tab bar items shrink from 56px to 48px. A phone at least 768px wide sideways gets the sidebar layout instead ([UX-27](#ux-27)). |
| <a id="ux-27"></a>UX-27 | From 768px wide (tablet, laptop, a large phone held sideways) the layout follows the Figma desktop frames (03 · Desktop 1440). A 248px sidebar on `surface` replaces the tab bar: the Agendal mark, a Search field, the four tabs with their counts (Notes counts every note; the current one in accent on `primary-tint`), the project list, and the account (avatar, name) at the bottom. The content is one column up to 712px with 40px side margins (`px-gutter-wide`) on `paper`, centred in the space left. The capture bar sticks to the bottom of that column over a paper fade; there is no tab bar. The header leaves Search and the avatar to the sidebar. Sheets open as a centred dialog up to 560px wide; toasts centre on the content column. Signed-out screens (sign in, create account, forgot and reset password) have no sidebar. |
| <a id="ux-28"></a>UX-28 | From 1280px wide a screen may show a 400px side panel on `surface` as a fixed overlay on the right (task detail); the content column doesn't resize, the panel slides in from the right, the list row shows as selected, the URL carries `?task={id}`, and closing does Back when the panel added the entry, else replace (Escape and × also close it). Below 1280px the same content opens as its own screen. The sidebar and the side panel are as tall as the window and scroll on their own, so the capture bar and the panel never scroll away. |
| <a id="ux-29"></a>UX-29 | **Page View Modes:** On tablet and desktop, the app supports `Flat view` (default, 800px centred content column, single project per row, task details opened in a centred popup modal) and `Full width` (fluid layout, multi-column grid, task details opened in the 400px right side panel). Configured in Settings > General. |

## 4. Truncation and formatting

| ID | Rule |
|---|---|
| <a id="ux-30"></a>UX-30 | Task titles in rows: up to 2 lines, then an ellipsis. Full title in Task details and in the accessible name. |
| <a id="ux-31"></a>UX-31 | Note excerpts on Notes cards: 2 lines. Note names: 34 characters, cut at a word boundary (business rules). |
| <a id="ux-32"></a>UX-32 | Dates: Today, Tomorrow, Yesterday as words. Otherwise `Mon 26 Oct`, with the year only when it isn't the current year. Times: 24-hour `16:00` by default, or 12-hour `4:00 pm` when the user picks it ([AP-5](../03-modules/AP-app-platform.md#ap-5)). Ranges `16:00 – 17:00` ([NF-12](../05-quality/nfr.md#nf-12)). Due labels: "Due 14:00", "Due Thu 19, 14:00", "Due today", "Due tomorrow". Multi-day states: "In progress", "Planned Sun 15". |
| <a id="ux-33"></a>UX-33 | Counts use the singular for 1: "1 task", "2 tasks". The copy catalog has `_one` / `_other` forms for every count. |

## 5. Connectivity and updates

| ID | Rule |
|---|---|
| <a id="ux-40"></a>UX-40 | Going offline shows the "You're offline" banner on list screens within 2 s. Nothing becomes read-only. Coming back hides it, and queued work syncs without a prompt. |
| <a id="ux-41"></a>UX-41 | A sync conflict or a failed replay is never silent. It shows a toast, and the affected row shows a small notice until opened (AP module). |
| <a id="ux-42"></a>UX-42 | **New version:** when a new service worker is waiting, show "A new version is ready." with Reload (`app.update_ready`). Never reload by itself while a field has input or a sheet is open. Reload anyway on the next cold start. |
| <a id="ux-43"></a>UX-43 | Rate limited (`429`): show `error.rate_limited`. Keep the user's input, and enable the button again after `Retry-After`. A screen whose own load is limited (Inbox, Upcoming, Projects, a project, Notes, a note, Task details, Search) shows the rate-limited page in its content instead, the sidebar and tab bar staying: a flat illustration, then the limit it hit. A burst (a 1-second window) reads `rate.burst_title`, "Slow down a little", and `rate.burst_body`; a longer window reads `rate.window_title`, "Taking a short break", and `rate.window_body`, "You've reached {max} requests per {per}, the most Agendal allows." Below them `rate.wait` counts down the seconds, and the button reads `rate.try_again_in` until `Retry-After` has passed, then `rate.try_again`, which loads the screen again. A limited note action's toast, which has no seconds to show, reads `error.rate_limited_soon`. |
| <a id="ux-44"></a>UX-44 | Session expired (`401` on a signed-in screen): keep unsynced changes on the device, open Sign in with `auth.session_expired`, and return to the same screen afterwards. |

## 6. Motion

| ID | Rule |
|---|---|
| <a id="ux-50"></a>UX-50 | Fades and slides only, 150–200 ms, `ease-out` in and `ease-in` out. Sheets slide up, pushed screens slide from the right. |
| <a id="ux-51"></a>UX-51 | `prefers-reduced-motion: reduce` turns slides into fades of 100 ms or less, and turns off progress-bar animation. |
| <a id="ux-52"></a>UX-52 | Nothing moves on its own except "Listening…" and loading skeletons, and both stop under reduced motion. |
| <a id="ux-53"></a>UX-53 | **Theme Toggle Transition & Pulse Feedback:** Toggling appearance or selecting a theme palette triggers a Circular Reveal animation using the View Transitions API (`document.startViewTransition`) expanding `clip-path: circle(...)` from the pointer coordinates `(clientX, clientY)` over 450ms with easing `cubic-bezier(0.16, 1, 0.3, 1)`. Theme card clicks produce an expanding pulse ripple keyframe micro-interaction. Both animations are disabled under `prefers-reduced-motion: reduce`. |

## 7. Announcements (NF-3)

| ID | Rule |
|---|---|
| <a id="ux-60"></a>UX-60 | Toasts, "Listening…", "Reading file…", "Reading your note…" and the offline banner are in a polite live region. Errors that block an action use an assertive one. |
| <a id="ux-61"></a>UX-61 | After a note is processed, the result screen heading gets focus and reads its overline (for example "3 tasks made"). |
| <a id="ux-62"></a>UX-62 | Completing a task announces the new progress ("2 of 5 done"). |
