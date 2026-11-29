# NyayaPacket AI

> **Your Story. Organized. Your Legal Journey, Simplified.**

NyayaPacket AI is an enterprise-grade LegalTech and citizen legal empowerment platform purpose-built for the Indian legal ecosystem. It bridges the critical divide between distressed citizens and legal advocates by converting fragmented personal narratives, WhatsApp screenshots, UPI receipts, rent agreements, handwritten notices, voice memos, and police complaints into verified, source-linked, cryptographically stamped, and lawyer-ready **Court Dossiers**.

---

## 📑 Table of Contents

- [Executive Overview & Problem Statement](#-executive-overview--problem-statement)
- [System Architecture](#️-system-architecture)
- [Repository & Directory Structure](#-repository--directory-structure)
- [Key Portals & Capabilities](#-key-portals--capabilities)
  - [1. Citizen Portal](#1-citizen-portal)
  - [2. Advocate Workspace](#2-advocate-workspace)
  - [3. Platform Administration](#3-platform-administration)
  - [4. Shared Identity, Profile & Security Controls](#4-shared-identity-profile--security-controls)
- [Database & Relational Model](#-database--relational-model)
- [Core Functional Pipelines](#-core-functional-pipelines)
  - [1. Dynamic AI Intake Interview](#1-dynamic-ai-intake-interview)
  - [2. Multimodal Evidence Vault & Processing](#2-multimodal-evidence-vault--processing)
  - [3. AI Case Synthesis & Anti-Hallucination Provenance](#3-ai-case-synthesis--anti-hallucination-provenance)
  - [4. Citizen Verification & Tamper-Evident PDF Dossier Engine](#4-citizen-verification--tamper-evident-pdf-dossier-engine)
  - [5. Granular Scoped Access Grants, Collaboration & Due-Date Reminders](#5-granular-scoped-access-grants-collaboration--due-date-reminders)
- [Zero-Trust Security & Anti-IDOR Architecture](#-zero-trust-security--anti-idor-architecture)
- [Technology Stack](#️-technology-stack)
- [Local Setup & Development Guide](#-local-setup--development-guide)
  - [Prerequisites](#prerequisites)
  - [Environment Variables](#environment-variables)
  - [One-Click Docker Startup (Recommended)](#one-click-docker-startup-recommended)
  - [Manual Local Development Setup](#manual-local-development-setup)
- [Testing & Quality Assurance](#-testing--quality-assurance)
- [Complete REST API Reference](#-complete-rest-api-reference)
- [Documentation Index](#-documentation-index)
- [License & Disclaimers](#️-license--disclaimers)

---

## 🎯 Executive Overview & Problem Statement

India's judicial system faces a backlog of tens of millions of pending cases across District Courts, High Courts, and the Supreme Court. A major portion of pre-litigation friction occurs before formal pleadings are even drafted:

1. **Information Asymmetry & Emotional Burden**: Citizens unfamiliar with legal procedure struggle to organize facts into actionable claims, often bringing unindexed folders of WhatsApp exports, UPI screenshots, bank PDFs, and physical receipts.
2. **Advocate Intake Inefficiency**: Legal practitioners spend valuable consultation hours reconstructing chronologies, cross-checking transaction dates, and identifying missing statutory notices.
3. **Lack of Evidentiary Provenance**: Informal digital exports lack verifiable integrity hashes, chain-of-custody metadata, and explicit client sign-off before drafting.

**How NyayaPacket AI Solves Intake Friction:**
- Guides citizens through an empathetic, domain-aware **AI Legal Intake Interview** tailored to Indian dispute categories (Consumer Protection, Tenancy & Deposit Recovery, Labour & Wages, Debt & Section 138 NI Act, Cyber Fraud, etc.).
- Automatically extracts text from images and scanned PDFs via **Google Gemini Multimodal Vision** and transcribes audio memos via **Deepgram Nova-3 STT**.
- Synthesizes chronologies, party rolls, and statutory claim summaries with **mandatory source provenance** (`evidenceId` / `statementId` grounding).
- Enforces **explicit citizen verification** (`CaseVerification`) before compiling a **SHA-256 stamped PDF Court Dossier** via Puppeteer Chromium.
- Enables **Zero-Trust Advocate Collaboration** through editable, time-bound, revocable `AccessGrant` scopes, dual-channel messaging with file attachments, origin-badged action plans, and real-time consultation scheduling.

---

## 🏛️ System Architecture

NyayaPacket AI is engineered as a **Modular Monolith API** paired with an **Asynchronous BullMQ Background Worker** and a **React 19 Single-Page Application**:

```mermaid
flowchart TB
    subgraph Client["Frontend Client (React 19 + TypeScript + Vite 8 + Tailwind CSS v4)"]
        CP["Citizen Portal & Dispute Launchpad"]
        LP["Advocate Workspace & Onboarding"]
        AP["Admin Governance Console"]
        Profile["Shared Profile, Avatar Crop & +91 Settings"]
        AuthClient["Better Auth / Neon Auth + Demo JWT Client"]
    end

    subgraph API["Backend API Service (Bun + Express 5 + Strict TypeScript)"]
        Gateway["REST API Gateway (/api/v1)"]
        SecurityMid["Helmet + CORS + Rate Limiter + Request ID"]
        JWKSMid["JWKS / HS256 Token Verifier (jose)"]
        RBACMid["PostgreSQL-Authoritative RBAC Guard"]
        AuthzMid["Anti-IDOR Resource Evaluator (canAccessCase)"]

        subgraph DomainModules["Domain Routers & Services"]
            CaseMod["Cases, Parties & Status History"]
            InterviewMod["AI Legal Interview & Statements"]
            EvidenceMod["Evidence Vault (Presigned S3 & Server Relay)"]
            AnalysisMod["AI Synthesis & Fact Chronology"]
            PacketMod["Puppeteer PDF Dossier Engine"]
            CollabMod["Grants, Comments (+Attachments) & Action Items"]
            ConsultMod["Consultations & Scheduling"]
            LawyerMod["Advocate Directory & Bar Verification"]
            NotifMod["Notifications & Action-Item Due Reminders"]
            AdminMod["Admin KPIs, User Inspection, Queues & Audit Logs"]
        end
    end

    subgraph Infrastructure["Infrastructure & Persistence"]
        Postgres[("Neon / PostgreSQL 16 (Prisma ORM)")]
        RedisQueue[("Upstash / Redis (TLS rediss://)")]
        PrivateS3[("Neon Private S3 / MinIO Object Storage")]
    end

    subgraph Workers["Asynchronous Background Workers (BullMQ)"]
        BullMQRouter["BullMQ Task Router"]
        VisionWorker["Multimodal OCR Worker (Gemini Vision API)"]
        AudioWorker["Audio Transcriber (Deepgram Nova-3 STT)"]
        SynthesisWorker["AI Synthesis Worker (Gemini LLM)"]
        PDFWorker["PDF Renderer (Puppeteer Chromium)"]
    end

    Client --> Gateway
    Gateway --> SecurityMid --> JWKSMid --> RBACMid --> AuthzMid --> DomainModules
    DomainModules --> Postgres
    DomainModules --> RedisQueue
    DomainModules --> PrivateS3
    RedisQueue --> BullMQRouter
    BullMQRouter --> VisionWorker & AudioWorker & SynthesisWorker & PDFWorker
    VisionWorker & AudioWorker & SynthesisWorker & PDFWorker --> Postgres
    VisionWorker & AudioWorker & SynthesisWorker & PDFWorker --> PrivateS3
```

---

## 📁 Repository & Directory Structure

```text
NyayaPacket-AI/
├── client/                              # React 19 + Vite 8 + Tailwind CSS v4 frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── admin/                   # Admin-specific UI components
│   │   │   ├── auth/                    # Auth guards & session helpers
│   │   │   ├── citizen/                 # CaseCollaboration, ConsultationAndGrants, EvidenceVault, InterviewChat, PacketViewer, etc.
│   │   │   ├── lawyer/                  # Advocate workspace helpers
│   │   │   ├── layout/                  # PortalShell, CitizenLayout, LawyerLayout, AdminLayout, NotificationBell
│   │   │   └── ui/                      # Button, Card, Dialog, Input, Badge, Tabs, Table, Skeleton, AvatarCropModal
│   │   ├── context/                     # AuthContext, ThemeContext
│   │   ├── lib/                         # apiClient (Axios), utils (dates, bytes, name formatting/validation), indianLocations
│   │   └── pages/
│   │       ├── admin/                   # AdminDashboard, AdminUsersPage, AdminLawyerVerificationPage, AdminCasesPage, AdminTaxonomyPage, AdminQueuesPage, AdminAuditLogsPage
│   │       ├── auth/                    # LoginPage, RegisterPage, AuthCallbackPage
│   │       ├── citizen/                 # CitizenDashboard, CreateCaseWizard, CaseDetailPage
│   │       ├── common/                  # ProfileSettingsPage
│   │       ├── lawyer/                  # LawyerDashboard, LawyerOnboardingPage, SharedCaseWorkspacePage
│   │       └── public/                  # LandingPage, LawyerDirectoryPage, NotFoundPage, UnauthorizedPage
│   ├── .env.example
│   └── package.json
├── server/                              # Bun + Express 5 + Prisma ORM backend
│   ├── prisma/
│   │   ├── schema.prisma                # 24-model relational schema
│   │   └── seed.ts                      # Categories, practice areas & default data seeder
│   ├── src/
│   │   ├── __tests__/                   # 14 Bun integration & security test suites
│   │   ├── middleware/                  # authenticate, authorizeRole, errorHandler, requestId
│   │   ├── routes/                      # 21 REST route modules (/api/v1/*)
│   │   ├── services/                    # ai, audit, auth, authz, case, consultation, events, interview, lawyer, notification, pdf, storage
│   │   ├── utils/                       # response helpers, custom errors, logger
│   │   ├── app.ts                       # Express app & route mounting
│   │   ├── index.ts                     # HTTP server entrypoint (port 5000)
│   │   └── worker.ts                    # BullMQ background worker entrypoint
│   ├── bunfig.toml                      # Test timeout configuration (60000ms)
│   └── package.json
├── docs/                                # Detailed architecture, security, deployment & testing docs
├── docker-compose.yml                   # Full-stack local orchestration (Postgres, Redis, MinIO, Server, Worker, Client)
├── start.sh                             # One-click Docker startup script
└── README.md
```

---

## 💻 Key Portals & Capabilities

### 1. Citizen Portal
- **Legal Matters Dashboard** ([CitizenDashboard.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/pages/citizen/CitizenDashboard.tsx)):
  - Live KPI strip: Active Matters, Awaiting Sign-off, Open Action Items, and Consultations.
  - Search, status/priority/category filtering, grid/table view toggle, and quick-launch dispute templates.
  - **Upcoming Consultations Rail**: Displays recent `PENDING` and `ACCEPTED` meetings with advocate name, mode (Video Call / In-Person), scheduled or preferred timestamp, direct matter link, and video meeting join link.
  - **Action Queue**: Lists urgent open tasks with one-click completion toggle and origin badges (`Advocate` vs `Citizen`).
- **Case Intake & AI Interview** ([CreateCaseWizard.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/pages/citizen/CreateCaseWizard.tsx), [CaseDetailPage.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/pages/citizen/CaseDetailPage.tsx)):
  - Multi-turn conversational AI intake assistant tailored to Indian dispute categories, compiled into persistent `Statement` records.
  - Opposing & related party management (`CaseParty`).
- **Secure Evidence Vault**:
  - Computes client-side SHA-256 digests using Web Crypto API before uploading to private S3 via presigned PUT URL (15-minute TTL) with automatic server-relay streaming fallback.
  - Displays OCR transcripts (`extractedText`), audio transcriptions, and processing status badges.
- **Fact Timeline, Citizen Sign-off & Court Packet**:
  - Review, edit, dispute, or verify AI-extracted timeline events before formal sign-off (`CaseVerification`).
  - Generate and preview/download SHA-256 stamped Court Dossier PDFs.
- **Advocate Access Grants & Collaboration** ([ConsultationAndGrants.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/components/citizen/ConsultationAndGrants.tsx), [CaseCollaboration.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/components/citizen/CaseCollaboration.tsx)):
  - Issue, **modify later** (`Edit Permissions` via `PATCH`), or immediately revoke granular `AccessGrant` scopes (`canViewSummary`, `canViewEvidence`, `canDownload`, `expiresInDays`).
  - Book `ONLINE` or `IN_PERSON` consultations (with future-only date/time validation).
  - **Matter Discussion Thread** supporting bidirectional text messages and file attachments (`POST/GET /comments/attachment`, up to 25 MB).
  - **Action Plan Checklist** with `Assigned by Advocate` vs `Citizen Task` origin badges and future-only target due dates (`min={today}`).

### 2. Advocate Workspace
- **Bar Council Onboarding & Verification** ([LawyerOnboardingPage.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/pages/lawyer/LawyerOnboardingPage.tsx)):
  - Captures Bar Council Enrollment Number, State Bar Council, enrollment year, practice areas, languages, city/state, and verification documents.
- **Chambers Dashboard** ([LawyerDashboard.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/pages/lawyer/LawyerDashboard.tsx)):
  - Consultation Inbox to accept (with scheduled date/time and Google Meet / room URL), request reschedule, or decline citizen requests.
  - List of active shared client cases governed by valid `AccessGrant` records.
- **Shared Case Workspace** ([SharedCaseWorkspacePage.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/pages/lawyer/SharedCaseWorkspacePage.tsx)):
  - **Brief & Statutes**: Case overview, parties, citizen statements, and AI-synthesized claims.
  - **Evidence & OCR**: Inspect extracted text and download permitted evidence files.
  - **Timeline**: View verified/disputed chronological facts.
  - **Court Dossier**: **Preview in Browser** (inline `<iframe>` Blob PDF viewer via `/packets/:version/file`) and **Download PDF** (when `canDownload` is granted).
  - **Dual-Channel Notes**: Switch between `SHARED_WITH_CITIZEN` (client-visible advisory thread with file attachments) and `PRIVATE_LAWYER_NOTE` (privileged internal work-product hidden from citizens and admins), both supporting file attachments.
  - **Action Plan**: Assign follow-up tasks to citizens with future-only target deadlines and `Assigned by Advocate` / `Citizen Task` badges.

### 3. Platform Administration
- **Executive Governance Console** ([AdminDashboard.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/pages/admin/AdminDashboard.tsx)): Real-time KPI metrics across users, advocates, cases, and packets.
- **User Accounts & Profile Inspection** ([AdminUsersPage.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/pages/admin/AdminUsersPage.tsx)): Search, filter by role/status, click any user to inspect their full profile details, and suspend/reactivate accounts with immediate session/cache invalidation.
- **Advocate Accreditation Queue** ([AdminLawyerVerificationPage.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/pages/admin/AdminLawyerVerificationPage.tsx)): Review Bar Council credentials and approve or reject applications.
- **Case Monitoring** ([AdminCasesPage.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/pages/admin/AdminCasesPage.tsx)): Metadata-only monitoring enforcing the **Admin Privacy Guard** (no access to evidence binaries or confidential statements).
- **Categories & Taxonomy** ([AdminTaxonomyPage.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/pages/admin/AdminTaxonomyPage.tsx)), **BullMQ Queue Health** ([AdminQueuesPage.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/pages/admin/AdminQueuesPage.tsx)), and **System Audit Logs** ([AdminAuditLogsPage.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/pages/admin/AdminAuditLogsPage.tsx)).

### 4. Shared Identity, Profile & Security Controls
- **Profile & Settings** ([ProfileSettingsPage.tsx](file:///home/niraj/projects/NyayaPacket-AI/client/src/pages/common/ProfileSettingsPage.tsx)):
  - **Full Name Auto-Capitalization & Validation**: Live word-start capitalization while typing, whitespace collapsing and Title-Casing on blur/save (`formatPersonName`), and strict validation (2–100 chars, letters/spaces/periods/hyphens/apostrophes only) on both client and `PATCH /api/v1/users/me`.
  - **Indian Mobile Number Formatting (`+91`)**: Enforces exactly 10 numeric digits with `+91` prefix auto-applied and normalized to `+91XXXXXXXXXX`.
  - **Interactive Avatar Crop & Preview**: Client-side image preview and crop modal before uploading PNG/JPG/WEBP portraits (up to 5 MB) to private S3.
- **Notifications Panel**: Real-time unread count and automatic `ACTION_ITEM` reminder generation (24h deduplicated) for open tasks due within 48 hours or overdue.

---

## 🗄️ Database & Relational Model

Backed by a **24-model relational schema** in PostgreSQL via Prisma ORM ([schema.prisma](file:///home/niraj/projects/NyayaPacket-AI/server/prisma/schema.prisma)):

```mermaid
erDiagram
    USER ||--o| LAWYER_PROFILE : "registers as"
    USER ||--o{ CASE : "owns"
    USER ||--o{ STATEMENT : "writes"
    USER ||--o{ INTERVIEW_SESSION : "conducts"
    USER ||--o{ EVIDENCE : "uploads"
    USER ||--o{ CONSULTATION_REQUEST : "requests"
    USER ||--o{ ACCESS_GRANT : "grants access"
    USER ||--o{ CASE_COMMENT : "comments"
    USER ||--o{ ACTION_ITEM : "creates / assigned"
    USER ||--o{ CASE_VERIFICATION : "verifies"
    USER ||--o{ NOTIFICATION : "receives"
    USER ||--o{ AUDIT_LOG : "triggers"

    LAWYER_PROFILE ||--o{ LAWYER_VERIFICATION_DOC : "submits"
    LAWYER_PROFILE ||--o{ LAWYER_PRACTICE_AREA : "practices"
    PRACTICE_AREA ||--o{ LAWYER_PRACTICE_AREA : "categorizes"
    LAWYER_PROFILE ||--o{ CONSULTATION_REQUEST : "receives"
    LAWYER_PROFILE ||--o{ ACCESS_GRANT : "held by"
    LAWYER_PROFILE ||--o{ CASE_COMMENT : "attaches notes"

    CASE_CATEGORY ||--o{ CASE : "classifies"
    CASE ||--o{ CASE_PARTY : "involves"
    CASE ||--o{ CASE_STATUS_HISTORY : "tracks"
    CASE ||--o{ STATEMENT : "contains"
    CASE ||--o{ INTERVIEW_SESSION : "records"
    CASE ||--o{ EVIDENCE : "stores"
    CASE ||--o{ TIMELINE_EVENT : "chronicles"
    CASE ||--o{ AI_RUN : "analyzed by"
    CASE ||--o{ CASE_VERIFICATION : "signed off"
    CASE ||--o{ PACKET_GENERATION : "compiles into"
    CASE ||--o{ ACCESS_GRANT : "governs"
    CASE ||--o{ CASE_COMMENT : "annotated with"
    CASE ||--o{ ACTION_ITEM : "tracks tasks"

    INTERVIEW_SESSION ||--o{ INTERVIEW_MESSAGE : "contains"
    TIMELINE_EVENT ||--o{ TIMELINE_SOURCE : "referenced by"
    EVIDENCE ||--o{ TIMELINE_SOURCE : "cites"
    STATEMENT ||--o{ TIMELINE_SOURCE : "cites"
    AI_RUN ||--o{ AI_OUTPUT_SOURCE : "justified by"
```

### Key Models & Enums

| Model | Purpose | Key Attributes |
| :--- | :--- | :--- |
| **`User`** | Platform user registry | `id`, `authUserId`, `email`, `fullName`, `phone`, `profileImage`, `role` (`CITIZEN`, `LAWYER`, `ADMIN`), `isActive` |
| **`LawyerProfile`** | Advocate accreditation | `barCouncilNumber`, `stateBarCouncil`, `enrollmentYear`, `verificationStatus` (`PENDING`, `APPROVED`, `REJECTED`) |
| **`Case`** | Core legal matter | `caseNumber`, `title`, `status`, `priority` (`LOW`, `NORMAL`, `HIGH`, `URGENT`), `ownerId`, `categoryId` |
| **`Evidence`** | Document & media vault | `storageKey`, `sha256`, `mimeType`, `fileType`, `extractedText`, `processingStatus` |
| **`TimelineEvent`** | Fact chronology ledger | `eventDate`, `title`, `description`, `verificationStatus` (`PENDING`, `VERIFIED`, `DISPUTED`, `CORRECTED`) |
| **`CaseVerification`** | Immutable citizen sign-off | `snapshotVersion`, `verifiedById`, `verifiedAt`, `sha256` |
| **`PacketGeneration`** | Compiled PDF Court Dossiers | `version`, `storageKey`, `sha256`, `status`, `snapshotData` |
| **`AccessGrant`** | Scoped advocate authorization | `caseId`, `lawyerProfileId`, `canViewSummary`, `canViewEvidence`, `canDownload`, `expiresAt`, `revokedAt` |
| **`CaseComment`** | Dual-channel discussion & files | `visibility` (`SHARED_WITH_CITIZEN`, `PRIVATE_LAWYER_NOTE`), `attachmentKey`, `attachmentName`, `attachmentMimeType`, `attachmentSize` |
| **`ActionItem`** | Procedural tasks & deadlines | `title`, `status` (`TODO`, `IN_PROGRESS`, `COMPLETED`, `CANCELLED`), `dueDate`, `createdById`, `assignedToId` |
| **`ConsultationRequest`** | Legal appointment booking | `citizenId`, `lawyerProfileId`, `mode` (`ONLINE`, `IN_PERSON`), `status`, `preferredAt`, `scheduledAt`, `meetingLink` |
| **`Notification`** | Alerts & due reminders | `type` (`CONSULTATION`, `LAWYER_VERIFICATION`, `CASE_UPDATE`, `EVIDENCE_PROCESSING`, `AI_PROCESSING`, `ACTION_ITEM`, `SYSTEM`), `isRead` |

---

## ⚡ Core Functional Pipelines

### 1. Dynamic AI Intake Interview
- Citizens interact with a guided conversational interviewer tailored to their `CaseCategory`.
- Interview sessions track turn-by-turn `InterviewMessage` records and compile into persistent `Statement` records attributed to the case owner.

### 2. Multimodal Evidence Vault & Processing
- **Integrity First**: The browser computes a **SHA-256 hash** via the Web Crypto API prior to upload.
- **Private S3 + Relay Fallback**: Requests a 15-minute presigned S3 PUT URL (`POST /evidence/upload-url`), seamlessly falling back to server-relay streaming (`POST /evidence/upload-relay`) if browser CORS blocks direct upload.
- **Asynchronous Workers**:
  - **Images & Scanned PDFs**: Processed via **Google Gemini Multimodal Vision API** for OCR text extraction.
  - **Audio Recordings**: Transcribed via **Deepgram Nova-3 Speech-to-Text**.

### 3. AI Case Synthesis & Anti-Hallucination Provenance
- Synthesizes evidence transcripts, citizen statements, and party records into an executive legal summary, chronological timeline, statutory claims (e.g., Consumer Protection Act 2019, Section 138 NI Act, Indian Contract Act 1872), and strength/gap assessment.
- **Anti-Hallucination Guard**: Assertions and timeline events link back to verifiable `evidenceId` or `statementId` records (`TimelineSource`, `AiOutputSource`).

### 4. Citizen Verification & Tamper-Evident PDF Dossier Engine
- Citizens inspect and verify or dispute AI-extracted timeline events and submit a formal `CaseVerification` sign-off.
- **Puppeteer Chromium Compiler** (with spec-compliant fallback) generates a court-ready PDF dossier stamped with per-page SHA-256 digests and verification seals.

### 5. Granular Scoped Access Grants, Collaboration & Due-Date Reminders
- Citizens issue `AccessGrant` records with independent toggles (`canViewSummary`, `canViewEvidence`, `canDownload`, `expiresInDays`), can **modify permissions later** (`PATCH /grants/:grantId`), or **revoke immediately** (`DELETE /grants/:grantId`).
- Both citizens and advocates can attach files to the Matter Discussion Thread, assign tasks with future-only deadlines, and receive automatic `ACTION_ITEM` reminder notifications within 48 hours of due dates or when overdue.

---

## 🔒 Zero-Trust Security & Anti-IDOR Architecture

```mermaid
sequenceDiagram
    autonumber
    actor Client as Citizen / Advocate / Admin
    participant Gateway as Express Gateway (/api/v1)
    participant AuthGuard as JWKS / JWT Verifier
    participant DB as PostgreSQL (Prisma)
    participant Evaluator as canAccessCase Evaluator
    participant S3 as Private S3 / MinIO

    Client->>Gateway: Request with Bearer JWT
    Gateway->>AuthGuard: Verify JWT signature (JWKS / HS256)
    AuthGuard->>DB: Fetch authoritative User record (role, isActive)

    alt User is Suspended
        DB-->>Gateway: isActive = false
        Gateway-->>Client: 403 Forbidden (ACCOUNT_SUSPENDED)
    end

    Gateway->>Evaluator: canAccessCase(userId, caseId, requiredScope)

    alt Citizen is Case Owner
        Evaluator-->>Gateway: Granted (OWNER)
    else Advocate has Active AccessGrant
        Evaluator->>DB: Verify non-revoked, non-expired grant & scope
        alt Grant Valid
            Evaluator-->>Gateway: Granted (SCOPED_ADVOCATE)
        else Grant Missing / Revoked / Expired
            Evaluator-->>Gateway: 403 Forbidden (GRANT_REQUIRED)
        end
    else Admin accessing Metadata
        Evaluator-->>Gateway: Granted (ADMIN_METADATA_ONLY)
    else Admin accessing Evidence / Statements / Private Notes
        Evaluator-->>Gateway: 403 Forbidden (ADMIN_PRIVACY_GUARD)
    else Unrelated User
        Evaluator-->>Gateway: 403 / 404 Anti-IDOR Blocked
    end

    Gateway->>S3: Presigned URL (15m TTL) or Authorized Binary Stream
    S3-->>Gateway: Protected Resource
    Gateway-->>Client: 200 OK
```

### Defense-in-Depth Controls
1. **PostgreSQL as Single Source of Truth**: JWT claims never override database roles or suspension state (`isActive`), preventing privilege escalation via `PATCH /api/v1/users/me`.
2. **Centralized Anti-IDOR (`canAccessCase`)**: Every case, evidence, packet, comment, grant, and action-item route evaluates ownership or active `AccessGrant` scopes.
3. **Private Object Storage**: No public S3 buckets; presigned URLs enforce 15-minute TTLs and private `PRIVATE_LAWYER_NOTE` comments are strictly filtered out for citizens and admins.
4. **Security Middleware**: `helmet`, strict CORS, global `/api/` rate limiting (`express-rate-limit`), request ID correlation, and immutable `AuditLog` entries.

---

## 🛠️ Technology Stack

| Layer | Technologies & Verified Versions |
| :--- | :--- |
| **Runtime & Language** | [Bun](https://bun.sh/) (v1.2+ / v1.3+), Node.js (v24), TypeScript (`^5` / `~5.9.3`, Strict Mode) |
| **Backend Framework** | Express.js (`^5.3.0`), Prisma ORM (`^6.4.1`), `zod` (`^4.6.7`), `jose` (`^6.2.14`), `pino` (`^10.4.0`) |
| **Database** | PostgreSQL 16 (Neon Serverless Pooled SSL or Docker `postgres:16-alpine`) |
| **Background Queues** | `bullmq` (`^6.5.3`), `ioredis` (`^6.0.0`), Upstash Redis (`rediss://`) or Docker `redis:7-alpine` |
| **Object Storage** | AWS SDK v3 (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` `^3.1161.0`), Neon S3 / MinIO |
| **AI & Media** | Google Gemini Multimodal Vision & LLM API, Deepgram Nova-3 STT API |
| **PDF Engine** | Puppeteer (`^25.16.0`, Headless Chromium) |
| **Frontend** | React (`^19.3.1`), Vite (`^8.3.5`), React Router (`^7.18.5`), TanStack React Query (`^5.105.1`), Axios (`^1.21.0`) |
| **UI & Styling** | Tailwind CSS (`^4.3.3`), `lucide-react` (`^1.66.0`), `class-variance-authority` (`^0.7.1`) |
| **Testing** | `bun test`, `supertest` (`^7.3.1`), `@playwright/test` (`^1.64.1`) |

---

## 🚀 Local Setup & Development Guide

### Prerequisites
- [Bun](https://bun.sh/) (v1.2 or higher) and/or [Node.js](https://nodejs.org/) (v20+)
- [Docker & Docker Compose](https://docs.docker.com/compose/) (for one-click local stack)
- For cloud/manual setup: PostgreSQL (Neon), Redis (Upstash), S3-compatible storage, Google Gemini API Key, and Deepgram API Key.

### Environment Variables

#### Server (`server/.env`)
```bash
# Neon Better Auth (leave/configure for OAuth + JWKS; Demo JWT secret also supported locally)
AUTH_URL="https://your-neon-auth-endpoint.tech/neondb/auth"
JWKS_URL="https://your-neon-auth-endpoint.tech/neondb/auth/.well-known/jwks.json"

# PostgreSQL
DATABASE_URL="postgresql://user:password@host/neondb?sslmode=require"

# Redis (BullMQ)
REDIS_URL="rediss://default:token@your-upstash-host.upstash.io:6379"

# S3-Compatible Storage (Neon S3 or MinIO)
AWS_ENDPOINT_URL_S3="https://your-storage-endpoint.tech"
AWS_ACCESS_KEY_ID="your_access_key"
AWS_SECRET_ACCESS_KEY="your_secret_key"
AWS_REGION="ap-southeast-1"
S3_BUCKET_NAME="nyayapacket-ai"

# AI & Speech-to-Text (supports round-robin multiple keys via GEMINI_API_KEYS or GEMINI_API_KEY_1/2/...)
GEMINI_API_KEY="your_gemini_api_key"
GEMINI_API_KEYS="key1,key2,key3"
GEMINI_MODEL="gemini-3.5-flash-lite"
DEEPGRAM_API_KEY="your_deepgram_api_key"

# Server
PORT=5000
NODE_ENV="development"
```

#### Server (`server/.env`)
See [`server/.env.example`](file:///home/niraj/projects/NyayaPacket-AI/server/.env.example) (all fields empty template).

#### Client (`client/.env`, Optional)
`client/.env` is optional (`VITE_API_URL` defaults to `"/api/v1"`). See [`client/.env.example`](file:///home/niraj/projects/NyayaPacket-AI/client/.env.example):
```bash
VITE_API_URL="/api/v1"
```

### One-Click Docker Startup (Recommended)

`./start.sh` automatically installs host prerequisites (`curl`, `gnupg`, `ca-certificates`), Docker Engine, and Docker Compose v2 if missing (ideal for fresh EC2 Ubuntu/Debian/Amazon Linux instances), reads Neon PostgreSQL, Upstash Redis, Neon Auth, Neon S3, Gemini, and Deepgram directly from `server/.env`, and starts the `server`, `worker`, and `client` containers:

```bash
./start.sh
# or directly:
docker compose up --build -d
```

- **Web App**: `http://localhost:8000`
- **API Health**: `http://localhost:5000/health`

Default seeded demo accounts (created automatically when the `User` table is empty):
- **Admin**: `admin@nyayapacket.in` (`Demo Administrator`)
- **Citizen**: `rahul.sharma@nyayapacket.in` (`Rahul Sharma`)
- **Advocate**: `vikram.sharma@nyayapacket.in` (`Adv. Vikram Sharma`, approved & listed)

### Manual Local Development Setup

```bash
# 1. Install & prepare database (in server/)
cd server
bun install
bunx prisma db push
bun run prisma/seed.ts

# 2. Start Backend API Server (Port 5000)
bun run dev

# 3. Start BullMQ Background Worker (separate terminal in server/)
bun run src/worker.ts

# 4. Start Frontend Client (Port 8000, separate terminal in client/)
cd ../client
bun install
bun run dev
```

---

## 🧪 Testing & Quality Assurance

### Commands
```bash
# Backend TypeScript check & full integration/security test suite (14 files)
cd server
bun run typecheck
bun test --timeout=60000

# Run targeted test suites
bun test --timeout=60000 src/__tests__/auth.test.ts src/__tests__/usersProfile.test.ts
bun test --timeout=60000 src/__tests__/collaboration.test.ts src/__tests__/consultations.test.ts src/__tests__/adminNotifications.test.ts

# Frontend TypeScript check, lint & production Vite build
cd ../client
bun run lint
bun run build

# End-to-End Playwright tests (optional, requires running app)
bun run test:e2e
```

### Backend Test Suites (`server/src/__tests__/`)
1. `health.test.ts` — Liveness & readiness probes
2. `auth.test.ts` — JWT verification, user auto-provisioning, privilege escalation & suspension blocking
3. `usersProfile.test.ts` — Profile updates, name auto-capitalization/validation, Indian `+91` phone normalization, avatar S3 upload/delete
4. `cases.test.ts` — Case CRUD, party management, dashboard KPIs & anti-IDOR
5. `interviews.test.ts` — AI legal intake interview sessions & statement compilation
6. `evidence.test.ts` — Presigned S3 URLs, server-relay upload, SHA-256 integrity & RBAC
7. `aiAnalysis.test.ts` — AI synthesis runs, timeline generation & source provenance
8. `packets.test.ts` — Citizen verification sign-off, Puppeteer PDF compilation & inline streaming
9. `lawyers.test.ts` — Advocate onboarding, Bar Council verification & public directory
10. `consultations.test.ts` — Consultation requests, advocate responses & scoped access grants
11. `collaboration.test.ts` — Dual-channel comments, privacy guards & action item lifecycle
12. `adminTaxonomy.test.ts` — Dispute category & practice area management
13. `adminNotifications.test.ts` — Notifications, admin metrics, user suspension, privacy guard, BullMQ status & audit logs
14. `security.test.ts` — Cross-cutting security matrix (SEC-01+)

---

## 📖 Complete REST API Reference

All endpoints are mounted under `/api/v1` (except root `/health` probe):

| Domain | Base Path | Key Endpoints |
| :--- | :--- | :--- |
| **Health** | `/health`, `/api/v1/health` | `GET /` — API, DB, and Redis health checks |
| **Auth** | `/api/v1/auth` | `GET /me`, `POST /demo-login`, `POST /google-url`, `POST /google-session`, `POST /email/sign-up`, `POST /email/sign-in`, `POST /email/verify-otp`, `POST /email/send-otp`, `POST /email/reset-password` |
| **Users & Profile** | `/api/v1/users` | `GET /me`, `PATCH /me`, `POST /me/avatar`, `DELETE /me/avatar`, `GET /:userId/avatar` |
| **Categories** | `/api/v1/categories` | `GET /`, `GET /practice-areas` |
| **Cases** | `/api/v1/cases` | `GET /dashboard/stats`, `GET /`, `POST /`, `GET /:id`, `PATCH /:id`, `DELETE /:id` |
| **Case Parties** | `/api/v1/cases/:caseId/parties` | `GET /`, `POST /`, `PATCH /:partyId`, `DELETE /:partyId` |
| **AI Interviews** | `/api/v1/cases/:caseId/interviews` | `POST /start`, `POST /message`, `POST /compile`, `GET /` |
| **Statements** | `/api/v1/cases/:caseId/statements` | `GET /`, `POST /` |
| **Evidence Vault** | `/api/v1/cases/:caseId/evidence` | `POST /upload-url`, `POST /upload-relay`, `POST /complete`, `GET /`, `GET /:evidenceId/download`, `DELETE /:evidenceId` |
| **AI Synthesis** | `/api/v1/cases/:caseId/ai` | `POST /analyze`, `GET /runs` |
| **Timeline & Sign-off** | `/api/v1/cases/:caseId/timeline` | `GET /`, `POST /`, `PATCH /:eventId`, `POST /verify` |
| **Court Packets** | `/api/v1/cases/:caseId/packets` | `POST /generate`, `GET /`, `GET /:version/file`, `GET /:version/download` |
| **Access Grants** | `/api/v1/cases/:caseId/grants` | `POST /`, `GET /`, `PATCH /:grantId`, `DELETE /:grantId` |
| **Comments & Files** | `/api/v1/cases/:caseId/comments` | `POST /attachment`, `POST /`, `GET /`, `GET /:commentId/attachment` |
| **Action Items** | `/api/v1/cases/:caseId/action-items` | `POST /`, `GET /`, `PATCH /:itemId` |
| **Lawyers & Directory** | `/api/v1/lawyers` | `GET /`, `GET /:id`, `POST /me/profile`, `GET /me/profile`, `GET /me/shared-cases`, `GET /me/shared-cases/:caseId` |
| **Consultations** | `/api/v1/consultations` | `POST /`, `GET /my`, `GET /lawyer`, `PATCH /:id/respond` |
| **Notifications** | `/api/v1/notifications` | `GET /`, `PATCH /:id/read`, `PATCH /read-all` |
| **Admin Law Verification** | `/api/v1/admin/lawyers` | `GET /pending`, `POST /:id/verify` |
| **Admin Governance** | `/api/v1/admin` | `GET /dashboard/metrics`, `GET /users`, `GET /users/:id`, `PATCH /users/:id/status`, `GET /cases`, `GET /queues/status`, `GET /audit-logs`, category/taxonomy CRUD |

---

## 📚 Documentation Index

Detailed engineering specifications live in [`docs/`](docs/):

- [**Project Understanding**](docs/PROJECT_UNDERSTANDING.md) — Platform vision, ethical boundaries, user personas, and Indian dispute journeys.
- [**Implementation Decisions**](docs/IMPLEMENTATION_DECISIONS.md) — Technical choices across Better Auth, Gemini Vision, Deepgram Nova-3, BullMQ, and S3.
- [**Implementation Plan**](docs/IMPLEMENTATION_PLAN.md) — Phased delivery blueprint and milestones.
- [**Security Design**](docs/SECURITY_DESIGN.md) — Zero-trust authorization matrix, Anti-IDOR evaluation, and cryptographic integrity controls.
- [**Testing Strategy**](docs/TESTING_STRATEGY.md) — Automated integration, security regression, and E2E testing methodology.
- [**Deployment Guide**](docs/DEPLOYMENT_GUIDE.md) — Production environment variables, Docker Compose setup, and security checklist.
- [**Feature Checklist**](docs/FEATURE_CHECKLIST.md) — Functional specifications and capability tracking.

---

## ⚖️ License & Disclaimers

NyayaPacket AI is provided for legal empowerment and pre-litigation workflow assistance. It organizes factual evidence, transcribes documentation, and compiles structured dispute dossiers for legal review. It does **not** provide legal advice, establish an attorney-client relationship independently of licensed advocates, or replace qualified legal counsel.
