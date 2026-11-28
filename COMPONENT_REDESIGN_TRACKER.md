# NyayaPacket AI — Component-by-Component UI/UX Redesign Tracker

**Methodology:** Strict sequential component-by-component redesign (Audit -> Redesign -> Implement all variants & states -> Verify build/typecheck -> Mark `COMPLETE` -> Next).

---

## Component Inventory & Dependency Order

### Level 1: Design Primitives (`client/src/components/ui/`)
| # | Component | File | Type / Scope | Usage Locations | Audit | Redesign | Variants & States | Verified | Status |
|---|---|---|---|---|---|---|---|---|---|
| 1 | `Button` | `client/src/components/ui/Button.tsx` | Primitive / Shared (All Portals) | Auth, Public, Citizen, Lawyer, Admin, All Feature Widgets, Dialogs, Navbar | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 2 | `Input` | `client/src/components/ui/Input.tsx` | Primitive / Shared (All Portals) | Auth, Intake Wizard, Dashboards, Filters, Modals, Directory | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 3 | `Textarea` | `client/src/components/ui/Textarea.tsx` | Primitive / Shared (All Portals) | Intake Wizard, Onboarding, Notes, Rejection Modals, Directory | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 4 | `Badge` | `client/src/components/ui/Badge.tsx` | Primitive / Shared (All Portals) | Dashboards, Tables, Cases, Consultations, Admin Queues, Landing | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |

### Level 2: Surface, Navigation & Overlay Primitives (`client/src/components/ui/`)
| # | Component | File | Type / Scope | Usage Locations | Audit | Redesign | Variants & States | Verified | Status |
|---|---|---|---|---|---|---|---|---|---|
| 5 | `Card` | `client/src/components/ui/Card.tsx` | Composite Surface / Shared | Dashboards, Case Workspace, Admin, Auth, Onboarding, Directory | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 6 | `Tabs` | `client/src/components/ui/Tabs.tsx` | Composite Nav / Shared | `LoginPage`, `RegisterPage`, `CaseDetailPage`, `SharedCaseWorkspacePage` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 7 | `Table` | `client/src/components/ui/Table.tsx` | Composite Data / Shared | `CitizenDashboard`, Admin tables | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 8 | `Dialog` | `client/src/components/ui/Dialog.tsx` | Overlay / Shared | `CitizenDashboard`, `CaseDetailPage`, `LawyerDashboard`, `LawyerDirectoryPage`, Admin modals | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 9 | `Skeleton` | `client/src/components/ui/Skeleton.tsx` | Feedback / Shared | Dashboards, `CreateCaseWizard`, `LawyerDirectoryPage`, `SharedCaseWorkspacePage` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |

### Level 3: Global Shell, Navigation & Auth Wrappers
| # | Component | File | Type / Scope | Usage Locations | Audit | Redesign | Variants & States | Verified | Status |
|---|---|---|---|---|---|---|---|---|---|
| 10 | `NotificationBell` | `client/src/components/layout/NotificationBell.tsx` | Composite / Shared Header | `Navbar`, `PortalShell` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 11 | `Navbar` | `client/src/components/layout/Navbar.tsx` | Layout / Public | `PublicLayout` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 12 | `Footer` | `client/src/components/layout/Footer.tsx` | Layout / Public | `PublicLayout` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 13 | `PublicLayout` | `client/src/components/layout/PublicLayout.tsx` | Layout Wrapper / Public | `App.tsx` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 14 | `PortalShell` | `client/src/components/layout/PortalShell.tsx` | Layout / Authenticated | `CitizenLayout`, `LawyerLayout`, `AdminLayout` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 15 | `CitizenLayout` | `client/src/components/citizen/CitizenLayout.tsx` | Layout Wrapper / Citizen | `App.tsx` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 16 | `LawyerLayout` | `client/src/components/lawyer/LawyerLayout.tsx` | Layout Wrapper / Lawyer | `App.tsx` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 17 | `AdminLayout` | `client/src/components/admin/AdminLayout.tsx` | Layout Wrapper / Admin | `App.tsx` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 18 | `ProtectedRoute` | `client/src/components/auth/ProtectedRoute.tsx` | Route Guard / Shared | `App.tsx` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |

### Level 4: Feature-Specific Composite Components (`client/src/components/citizen/`)
| # | Component | File | Type / Scope | Usage Locations | Audit | Redesign | Variants & States | Verified | Status |
|---|---|---|---|---|---|---|---|---|---|
| 19 | `CaseBriefPanel` | `client/src/components/citizen/CaseBriefPanel.tsx` | Feature / Case Workspace | `CaseDetailPage`, `SharedCaseWorkspacePage` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 20 | `InterviewChat` | `client/src/components/citizen/InterviewChat.tsx` | Feature / Case Workspace | `CaseDetailPage` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 21 | `EvidenceManager` | `client/src/components/citizen/EvidenceManager.tsx` | Feature / Case Workspace | `CaseDetailPage` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 22 | `TimelineVerification` | `client/src/components/citizen/TimelineVerification.tsx` | Feature / Case Workspace | `CaseDetailPage` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 23 | `PacketViewer` | `client/src/components/citizen/PacketViewer.tsx` | Feature / Case Workspace | `CaseDetailPage` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 24 | `ConsultationAndGrants` | `client/src/components/citizen/ConsultationAndGrants.tsx` | Feature / Case Workspace | `CaseDetailPage` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
| 25 | `CaseCollaboration` | `client/src/components/citizen/CaseCollaboration.tsx` | Feature / Case Workspace | `CaseDetailPage` | Done | Done | Done | `tsc -b && vite build` | **COMPLETE** |
