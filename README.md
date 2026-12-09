# CertiFlow

**Certificate Automation, Simplified.**

[![Version](https://img.shields.io/badge/Version-1.0.0-0284C7)](https://github.com/raw-swag/certiflow)
[![Electron](https://img.shields.io/badge/Electron-33-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![pdf-lib](https://img.shields.io/badge/PDF-pdf--lib-EC1C24)](https://pdf-lib.js.org/)

**An Independent Product — Designed & Developed by Saugat**  
© 2026 CertiFlow. All rights reserved.

---

## Product Overview

**CertiFlow** is a local-first Windows desktop application for generating personalized PDF certificates at scale and delivering them directly to recipients via Gmail SMTP.

Bring your own high-resolution PNG/JPG/PDF certificate template, import an Excel or CSV participant roster, fine-tune typography and field placement in a live visual editor, preview personalized emails with real spreadsheet data, and batch-export & email hundreds of certificates in minutes—with zero cloud lock-in and complete data privacy.

---

## Key Features

- **100% Offline Certificate Generation:** Generate individual and combined PDFs completely offline. Internet access is only required when sending emails.
- **Visual Template Editor:** Configure X/Y coordinates, font family, font size, weight, color, alignment, letter spacing, and optional cover boxes live.
- **Excel & CSV Import with Auto-Mapping:** Import `.xlsx` or `.csv` files, auto-detect Name and Email columns, validate email syntax, and flag duplicates or missing records.
- **Email Automation & Live Preview:**
  - Rich/HTML email composer with predefined variables (`{{name}}`, `{{email}}`, `{{event_name}}`, `{{certificate_id}}`, `{{organization_name}}`, `{{sender_name}}`, `{{department}}`, `{{date}}`) plus automatic custom variables from your spreadsheet columns.
  - Real-time desktop and mobile email preview using actual imported records.
  - Optional subtle CertiFlow email attribution (`Certificate generated and delivered using CertiFlow.`), toggleable per template.
- **Controlled Email Queue:** Sequential throttled delivery with **Pause**, **Resume**, **Cancel**, and **Retry Failed** (never resending already submitted emails).
- **Clean PDFs:** Generated PDF certificates contain **zero** watermarks, logos, or automatic CertiFlow branding.
- **Project & Batch History:** Organize events into projects and inspect per-recipient PDF and email delivery status in Batch History.

---

## Installation

### Windows Installer (Recommended)
1. Download `CertiFlow-Setup-1.0.0.exe` from the release artifacts (`dist/`).
2. Run the installer and follow the setup wizard.
3. Launch **CertiFlow** from the Start Menu or Desktop shortcut.

### From Source (Development)
Requires [Node.js](https://nodejs.org) 18+.

```bash
git clone https://github.com/raw-swag/certiflow.git
cd certiflow
npm install
npm run dev
```

To build the Windows installer from source:
```bash
npm run dist:win
```

---

## Gmail SMTP Setup

1. Enable **2-Step Verification** on your Google Account.
2. Go to **Google Account → Security → App passwords** and generate a 16-character App Password for **Mail**.
3. In CertiFlow, open **Email Automation → 1. Gmail Account**.
4. Enter your Gmail address, the 16-character App Password, SMTP host (`smtp.gmail.com`), port (`465` SSL/TLS), and your Sender Display Name.
5. Click **Save Credentials**, then **Test Connection** and **Send Test Email** to verify.

---

## Usage Guide

1. **Create or Open a Project** in **My Projects**.
2. **Template & Fields:** Upload your certificate template and position dynamic fields (`name`, `certificate_id`, etc.).
3. **Data & Mapping:** Import your `.xlsx` or `.csv` spreadsheet and verify column mappings.
4. **Bulk Generator** *(offline)*: Generate all personalized PDFs to your output folder.
5. **Email Automation:** Design your email template, preview it with real recipient data, and click **Generate & Send Emails** to deliver certificates one-to-one.
6. **Batch History:** Track submitted, failed, and skipped emails, open generated PDFs, and retry any failed deliveries.

---

## Security & Privacy

- **Local-First Architecture:** All spreadsheets, templates, and generated PDFs stay on your machine.
- **Encrypted Credentials:** Gmail App Passwords are encrypted locally using Electron `safeStorage` and are never exposed to the renderer UI or logs.
- **HTML Escaping:** Imported spreadsheet values are HTML-escaped before rendering in emails, and live previews run inside a sandboxed `<iframe>`.
- **One-to-One Delivery:** Each recipient receives an individual email with only their own certificate attached.

---

## Project Structure

```text
src/
  main/                 Electron main process (window, IPC handlers, settings store)
    services/           PDF generation, bulk generation, Excel import, email queue, projects, templates
  preload/              Secure contextBridge API exposed to the renderer
  renderer/             React + Tailwind CSS frontend (Vite)
    src/
      components/       Reusable UI components
      pages/            Dashboard, Projects, Template Editor, Data Import, Bulk Generator, Email Automation, History, Settings
  shared/               Shared TypeScript types, defaults, and email template/variable utilities
resources/
  template/             Bundled default certificate template PNG
  fonts/                Bundled default font files (Playfair Display, Inter)
test/                   PDF regression and email automation unit tests
```

---

## GitHub Pages Website

The official CertiFlow product website is located in `docs/` (`docs/index.html` and `docs/assets/`).

To publish it with GitHub Pages:
1. Open your repository on GitHub and go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Select branch **`main`** and folder **`/docs`**, then click **Save**.

---

## Known Limitations

- Currently supports **Gmail SMTP** (App Password authentication); OAuth2 and other SMTP providers are not yet bundled.
- Unattended background sending requires the application window to remain open while the queue is running.
- Windows installer (`CertiFlow-Setup-1.0.0.exe`) is unsigned; Windows SmartScreen may prompt on first run.

---

## Version 1.0.0 Release Notes

- Initial official release of **CertiFlow** (`com.certiflow.app`).
- Complete offline bulk PDF certificate generation engine (`pdf-lib` + `@pdf-lib/fontkit`).
- Integrated **Email Automation** module with Gmail SMTP, dynamic variable picker, live desktop/mobile preview, and resilient delivery queue.
- Extended **Batch History** with per-recipient email tracking and retry support.
- Official CertiFlow product branding and About section.
