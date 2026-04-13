# [App Name] Spec

## 1) Product Vision
<!-- One paragraph: what this app does, who it is for, and what problem it solves. -->

## 2) Tech Stack
<!-- Be explicit. Agents read this and use exactly what is listed here — nothing else. -->
- **Backend:** 
- **Frontend:** 
- **Database:** 
- **ORM / Query Builder:** 
- **Validation:** 
- **UI:** 
- **Auth:** 
- **Package Manager:** 
- **Monorepo tool (if any):** 

## 3) Core Features
<!-- List every feature the app must have. Agents will not invent features outside this list. -->
- 

## 4) Main Domain Modules
<!-- Group features into logical modules. Each becomes a backend module and a frontend section. -->
- 

## 5) Database Design
<!-- List the main entities and their key relations. Agents use this to design the schema. -->

### Core Entities
- 

### Key Relations
<!-- Example: User -> Orders is one-to-many. Order <-> Coupon is many-to-many. -->
- 

## 6) Validation Strategy
<!-- How inputs are validated. Example: Zod schemas shared between backend and frontend. -->
- 

## 7) API Conventions
<!-- URL pattern, error format, pagination style, auth headers, idempotency rules. -->
- **Base path:** `/api/v1/...`
- **Error format:** 
- **Pagination:** 
- **Auth:** 

## 8) Frontend UX Scope
<!-- Pages and views that must exist. Agents will not build pages not listed here. -->
- 

## 9) Non-Functional Requirements
<!-- Security, performance, observability, testing minimums. -->
- **Security:** 
- **Performance:** 
- **Observability:** 
- **Testing:** unit + integration + e2e for [list critical flows here]

## 10) MVP Delivery Plan
<!-- Phases executed in order by /build-app. Each phase is implement → review → test before advancing. -->
1. **Phase 1 — Foundation:** [auth, users, core schema, base API]
2. **Phase 2 — [Name]:** [next logical slice]
3. **Phase 3 — [Name]:** [next]
4. **Phase 4 — [Name]:** [growth features, admin, analytics]
