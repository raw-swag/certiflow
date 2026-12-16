# Windows Code Signing with SignPath Foundation

This document describes how CertiFlow integrates with **SignPath Foundation** for free open-source Windows code signing.

## 1. Prerequisites & SignPath Application

1. Ensure the repository is **public** on GitHub (`https://github.com/raw-swag/certiflow`).
2. Add an OSI-approved `LICENSE` file (MIT) to the repository root and set `"license": "MIT"` in `package.json`.
3. Apply for the **SignPath Foundation** open-source program at https://signpath.org/.
4. Once approved, configure your SignPath Organization, Project, and Signing Policy (e.g., `release-signing`).
5. Upload `signpath/artifact-configuration.xml` as the Project's Artifact Configuration in SignPath.

## 2. GitHub Repository Configuration

Add the following in **Settings -> Secrets and variables -> Actions**:

- **Secret**:
  - `SIGNPATH_API_TOKEN`: API token generated in SignPath for GitHub Actions.
- **Variables**:
  - `SIGNPATH_ORGANIZATION_ID`: Your SignPath Organization ID.
  - `SIGNPATH_PROJECT_SLUG`: Your SignPath Project slug (e.g., `certiflow`).
  - `SIGNPATH_SIGNING_POLICY_SLUG`: Your SignPath Signing Policy slug (e.g., `release-signing`).

## 3. Verification Procedure

After downloading or building the signed installer, verify the signature on Windows using `signtool.exe` (from the Windows SDK):

```powershell
signtool verify /pa /v CertiFlow-Setup-1.0.0.exe
```

Verify that:
- The signature is valid (`Successfully verified`).
- The certificate chain resolves to a trusted root.
- The publisher identity matches **SignPath Foundation** (on behalf of CertiFlow).
- The file integrity check passes.

> **Note:** Microsoft SmartScreen reputation is controlled independently by Microsoft. Newly signed binaries may still trigger SmartScreen warnings until sufficient download/installation reputation is established.
