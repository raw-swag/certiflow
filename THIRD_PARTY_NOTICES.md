# Third-Party Notices

CertiFlow is licensed under the MIT License (`LICENSE`). The packaged Windows distribution also includes third-party open-source software and fonts under their respective licenses:

## Desktop Runtime & Bundled Binaries
- **Electron** (`^33.3.1`): MIT License.
- **Chromium** (bundled via Electron): BSD-style and other open-source licenses. Full notices are distributed in `LICENSES.chromium.html` alongside the application binary.
- **FFmpeg** (`ffmpeg.dll`, bundled via Electron): LGPL v2.1+ (or respective Chromium-bundled configuration).
- **ANGLE / SwiftShader / Vulkan** (`libEGL.dll`, `libGLESv2.dll`, `d3dcompiler_47.dll`, `vk_swiftshader.dll`, `vulkan-1.dll`): BSD-style / Apache-2.0 / MIT licenses via Chromium/Electron.
- **NSIS & Electron Builder Helpers** (`elevate.exe`, NSIS installer stub): zlib/libpng and MIT licenses.

## Bundled Fonts
- **Inter** (`@fontsource/inter`, `resources/fonts/Inter-*.ttf`): SIL Open Font License 1.1 (OFL-1.1).
- **Playfair Display** (`@fontsource/playfair-display`, `resources/fonts/PlayfairDisplay-*.ttf`): SIL Open Font License 1.1 (OFL-1.1).

## Key Application Dependencies
- `react`, `react-dom`, `pdf-lib`, `@pdf-lib/fontkit`, `qrcode`, `electron-store`, `react-hook-form`, `react-hot-toast`: MIT License.
- `nodemailer`: MIT-0 License.
- `lucide-react`: ISC License.
- `xlsx`: Apache-2.0 License.
