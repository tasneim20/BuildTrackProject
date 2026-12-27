
# BuildTrack
### Construction Project Management System

[![CI](https://github.com/tasneim20/BuildTrakProject/actions/workflows/ci.yml/badge.svg)](https://github.com/tasneim20/BuildTrakProject/actions/workflows/ci.yml)
[![Tests](https://img.shields.io/badge/tests-208%20unit%20%2B%2024%20e2e-brightgreen)](#testing)
[![Angular](https://img.shields.io/badge/Angular-22-dd0031)](https://angular.dev)

![BuildTrack Dashboard](dashboard.png)
A web-based construction project management system designed to organize construction operations, monitor project progress, and improve project coordination.

---

## Overview

BuildTrack is a construction project management system that provides a centralized platform for managing projects, tasks, contractors, materials, expenses, and other project activities.

The system helps project managers monitor project performance, organize daily operations, and keep track of important project information through an interactive dashboard.

## Features

### Dashboard
- Overview of active projects
- Tasks in progress
- Collaborator statistics
- Overall project progress
- Projects in progress
- Recent activity tracking
- Income and expenses visualization

### Project Management
- Manage construction projects
- Monitor project status and progress
- Organize project information

### Project Operations
- **Phases:** Organize project execution stages
- **Tasks:** Manage and track project tasks
- **Contractors:** Manage contractor information
- **Materials:** Organize construction materials
- **Expenses:** Track project expenses
- **Issues:** Record and manage project issues
- **Documents:** Manage project documents
- **Team:** Organize team members
- **Notifications:** Follow project updates and activities

## Technologies Used

### Frontend
- Angular
- TypeScript
- HTML5
- CSS3

### Backend
- Java
- Spring Boot
- Spring Security
- RESTful APIs

### Database
- Add the database technology used by the project.

## Project Structure

```text
BuildTrakProject/
├── .github/
│   └── workflows/
│       └── ci.yml              Build, unit tests and end-to-end tests
├── src/
│   ├── app/
│   │   ├── core/               Services, models and the route guard
│   │   ├── shared/
│   │   ├── layouts/
│   │   └── features/           One folder per feature, with its *.spec.ts files
│   └── testing/                Shared test fixtures, imported as @testing
├── e2e/
│   ├── support/api.ts          In-memory backend for the end-to-end suite
│   └── *.spec.ts               End-to-end journeys
├── public/
├── screenshots/
│   └── dashboard.webp
├── angular.json
├── playwright.config.ts
├── package.json
└── README.md
```

## Getting Started

### Prerequisites
- Node.js
- npm
- Angular CLI

### Installation

1. Clone the repository:

```bash
git clone https://github.com/tasneim20/BuildTrakProject.git
```

2. Navigate to the project directory:

```bash
cd BuildTrakProject
```

3. Install dependencies:

```bash
npm install
```

4. Start the development server:

```bash
npm start
```

5. Open your browser at:

```text
http://localhost:4200
```

## Testing

Unit and component tests run on Vitest through the Angular CLI; end-to-end tests run on
Playwright. Both suites run in CI on every push and pull request.

| Command | What it runs |
| --- | --- |
| `npm test` | 208 unit and component tests (Vitest + Angular TestBed) |
| `npm run test:coverage` | the same suite plus a coverage report; it fails when coverage drops below the thresholds in `angular.json` |
| `npm run e2e` | 24 end-to-end tests (Playwright), which start the dev server themselves |

Current coverage: **95% of statements, 90% of branches, 97% of lines, and 100% of functions.**

### What is covered

- **Services and the route guard** — every call is checked for its URL, method, cookie
  credentials and request body, including the multipart upload that creates a project with
  its images, and the guard's redirect for a visitor with no session.
- **Components** — form validation, filtering, search and pagination, the image picker's
  format and size rules, role-based gating of write actions, the notifications panel and its
  polling. Each request is covered three ways: success, a `success: false` envelope, and a
  transport error.
- **Routing** — the lazy chunks resolve, every page sets its own title, the guard keeps a
  visitor with no session out of the dashboard, and the shell stays mounted across its pages.
- **Templates** — each component spec ends by pressing the real controls, so a button bound to
  the wrong handler fails a test instead of reaching production.
- **End to end** — signing in and out, route protection, listing and searching projects,
  creating a project through the modal, and the whole invitation round trip: a manager invites
  a team member, who receives the notification and answers it.

### No backend needed

[`e2e/support/api.ts`](e2e/support/api.ts) answers every `/api` call from in-memory state, so
the end-to-end suite drives the real application without Spring Boot running and without a
database to reset between tests. A test sets the starting state, then reads that state back to
assert what the application sent.

## Backend Integration

BuildTrack uses a Spring Boot backend to handle application data, authentication, and business logic through RESTful APIs.

The frontend communicates with the backend to retrieve and manage application data.

Backend Repository: [BuildTrack Backend](https://github.com/tasneim20/BuildTrakBakEnd)

## Screenshots

### Dashboard

![BuildTrack Dashboard](dashboard.png)

## Future Improvements

- Advanced project reporting and analytics
- Enhanced filtering and search capabilities
- Additional dashboard visualizations
- Improved collaboration features

## Author

**Tasneim Khlifat**

- GitHub: [tasneim20](https://github.com/tasneim20)
- Portfolio: [tasneim20.github.io](https://tasneim20.github.io)

---

*BuildTrack – Organizing Projects, Tracking Progress.*
