---
name: test-changes-yourself
description: >-
  Verify UI and behavior yourself before claiming a fix works. Use when changing
  UI, CSS, maps, client state, APIs, or any user-visible flow; when the user
  reports a bug still happens; or after a patch that looks correct in code.
---

# Test your own changes

Do not tell the user a change works until you have exercised the same path they use.

## Required

1. After a UI / map / layout / CSS / client-state change, open the app (browser tools, or the closest substitute) and run the **user steps**, not only the first paint.
2. For a bugfix: reproduce the failure first if you can, then apply the patch, then repeat the failing steps. A screenshot of the idle screen is not verification.
3. Check related screens that share the state you touched.
4. If you cannot run the app, say that plainly. Do not imply it was tested.

## Do not

- Ship a second guess at the same bug without running the flow (remount, nudge, CSS tweaks).
- Treat unit tests as a substitute for a visual map/layout bug.
- Finish with "should be fixed" after code-only reasoning.

## This project

- Dev: `npm run dev` on port 3001. Admin: `admin` / `admin123`.
- Minimart Place pin: tiles must stay visible after **Place pin** and after dropping a pin.
