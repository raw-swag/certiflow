# CertiFlow

**Offline-First Bulk Certificate Generator & Template Studio**

[![Electron](https://img.shields.io/badge/Electron-33-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![pdf-lib](https://img.shields.io/badge/PDF-pdf--lib-EC1C24)](https://pdf-lib.js.org/)

CertiFlow is a fast, **100% offline** desktop application for generating personalized PDF certificates at scale. Bring your own certificate template PNG, import a recipient list from Excel or CSV, fine-tune typography and QR code placement in a live visual editor, and batch-export hundreds of print-ready PDFs in seconds—with zero cloud lock-in, zero per-certificate fees, and complete data privacy.

---

## Why CertiFlow?

Most certificate tools force you to upload sensitive attendee/student data to third-party servers, pay per-certificate subscriptions, or rebuild your existing Canva/Figma designs from scratch inside a clunky web editor.

**CertiFlow takes a different approach:**
- **Your Design, Untouched:** Use your exact high-resolution PNG template as the background. CertiFlow only overlays the dynamic fields you configure—nothing else is redrawn or compressed.
- **Privacy by Default:** Everything runs locally on your machine. Student names, IDs, and spreadsheets never leave your computer.
- **Built for Scale:** Whether you're issuing 1 certificate or 1,000, import your `.xlsx` / `.csv` roster and generate every PDF in one click.

---

## Key Features

- **Visual Template Editor:** Configure X/Y coordinates, font family, font size, weight, color, text alignment, letter spacing, and optional cover boxes live in the app.
- **Bulk Generation (Excel & CSV):** Import recipient data from `.xlsx` or `.csv` files (`xlsx`) and batch-generate individual PDFs automatically.
- **QR Code Embedding:** Generate and place dynamic QR codes on certificates for verification or linking.
- **Project & History Management:** Organize different events or cohorts into separate projects and review past generation runs in the History view.
- **Custom Typography:** Comes bundled with **Playfair Display** and **Inter**, with support for adding custom `.ttf` / `.otf` fonts.
- **Cross-Platform Packaging:** Ready to build distributable installers for Windows (`.exe`), macOS, and Linux via `electron-builder`.

---

## Roadmap

- [x] Offline PDF generation engine (`pdf-lib` + `@pdf-lib/fontkit`)
- [x] Visual Template Editor & live field positioning
- [x] Excel / CSV data import & Bulk Generator
- [x] Project management & generation history
- [x] QR code generation support
- [ ] **Mail Automation** *(In Progress)* — Automated bulk email dispatch with personalized certificate attachments directly from CertiFlow.

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) 18+
- npm

### 1. Install Dependencies

```bash
git clone https://github.com/raw-swag/certiflow.git
cd certiflow
npm install
```

### 2. Run in Development Mode

```bash
npm run dev
```

This launches CertiFlow in a live-reloading Electron window.

### 3. Build & Run Locally

```bash
npm run build
npm run electron
```

### 4. Build Distributable Installers

```bash
# Windows (.exe)
npm run dist:win

# macOS
npm run dist:mac

# Linux
npm run dist:linux
```

Installers are output to the `dist/` directory.

### 5. Test PDF Generation (Headless)

You can verify the PDF generation pipeline without launching the Electron UI:

```bash
npm run test:pdf
```

This runs `test/manual-generate.ts` and outputs a sample PDF to `test-output/`.

---

## Project Structure

```text
src/
  main/                 Electron main process (window, IPC handlers, settings store)
    services/           PDF generation, bulk generation, Excel import, projects, templates
  preload/              Secure contextBridge API exposed to the renderer
  renderer/             React + Tailwind CSS frontend (Vite)
    src/
      components/       Reusable UI components
      pages/            Dashboard, Projects, Template Editor, Data Import, Bulk Generator, History, Settings
  shared/               Shared TypeScript types and default configurations
resources/
  template/             Bundled default certificate template PNG
  fonts/                Bundled default font files (Playfair Display, Inter)
test/                   Manual PDF generation test scripts
```

---

## Contributing

Contributions, issues, and feature requests are welcome! If you'd like to help build the **Mail Automation** module or improve the Template Editor, feel free to fork the repo and open a pull request.

If you find CertiFlow useful, consider giving it a **Star** on GitHub!
