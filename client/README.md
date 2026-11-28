# NyayaPacket AI — Frontend Client

React 19 + TypeScript + Vite + Tailwind CSS v4 frontend for **NyayaPacket AI**.

## Architecture

- **Design System** (`src/index.css`, `index.html`): Judicial Alabaster (light) & Obsidian Slate (dark) surface tokens, `Plus Jakarta Sans` + `Inter` + `Newsreader` + `JetBrains Mono`, `tabular-nums`, accessible focus rings, and `prefers-reduced-motion` support.
- **UI Kit** (`src/components/ui/`): Standardized `Button`, `Input`, `Textarea`, `Badge`, `Card`, `Tabs`, `Table`, `Dialog`, and `Skeleton` primitives.
- **Portals & Layouts** (`src/components/layout/`, `citizen/`, `lawyer/`, `admin/`):
  - `PublicLayout` (`Navbar`, `Footer`) for Landing, Advocate Directory, and Auth pages.
  - `PortalShell` (`CitizenLayout`, `LawyerLayout`, `AdminLayout`) with collapsible sidebar, breadcrumbs, `NotificationBell`, and dark/light theme toggle.
- **Case Workspace Widgets** (`src/components/citizen/`): `CaseBriefPanel`, `InterviewChat`, `EvidenceManager`, `TimelineVerification`, `PacketViewer`, `ConsultationAndGrants`, and `CaseCollaboration`.

See [`../COMPONENT_REDESIGN_TRACKER.md`](../COMPONENT_REDESIGN_TRACKER.md) for the full 25-component inventory and verification log.

## Scripts

```bash
bun install
bun run dev       # Start Vite dev server on http://localhost:3000 (proxies /api -> localhost:5000)
bun run build     # TypeScript check (tsc -b) + production Vite bundle
bun run lint      # ESLint check
bun run preview   # Preview production build
```
