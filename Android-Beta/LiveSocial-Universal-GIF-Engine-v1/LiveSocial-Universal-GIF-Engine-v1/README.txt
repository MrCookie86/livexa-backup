LIVE SOCIAL UNIVERSAL GIF ANIMATION ENGINE v1 — Android-first, safe installation
================================================================================
PROJECT: I:\LiveSocial-New

WHAT THIS DELIVERS
- One reusable GIF image render path for every assetImageSource GIF in the
  CinematicGiftEventRenderer (including new future GIF gifts).
- Preserves all existing known per-gift sizing/position/renderer choices by
  moving the legacy image presets into GiftGifLayout.ts.
- Queued identical gift sends remount the animation even when a gift object is reused.
- Expo Image native decoder (primary); when decoder reports static/error:
  retry the same original encoded bytes from expo-asset local file URI; then
  fall back to RN Image. Clear console diagnostics when animation is not decoded.
- Read-only GIF validator: node tools\check-gift-gifs.cjs
- Exact-source hash gate + lightweight renderer backup + rollback script.

NO CHANGES TO
- Any original GIF, MP4, sound, size, quality, transparency, frame timing.
- Gift catalog, gift IDs, visibility, Gift Studio, LiveKit, Supabase,
  prices, PK scoring, gift duration, or audio timing.
- Android Gradle files or node_modules. No package installation required.

HOW TO INSTALL (PowerShell)
1. Close any ongoing source edits. Download this ZIP to your PC.
2. Extract ZIP anywhere outside your project, e.g. I:\LiveSocial-GIF-Patch.
3. Run its install.ps1 specifying I:\LiveSocial-New.
   powershell.exe -NoProfile -ExecutionPolicy Bypass -File "I:\LiveSocial-GIF-Patch\install.ps1" -ProjectRoot "I:\LiveSocial-New"
4. It refuses to proceed if the active renderer differs from the uploaded
   renderer, and it refuses to overwrite existing helper files.
5. After successful install, open a NEW PowerShell window:
   Set-Location "I:\LiveSocial-New"
   node tools\check-gift-gifs.cjs
6. Existing Metro server: press r to reload; test Burj Khalifa Water &
   Fireworks, White Snow Lion, Atlantis Dubai; then Unicorn to confirm no
   regression. No APK rebuild initially.
7. Send [GiftGifEngine] console results plus phone appearance if needed.

HOW TO ROLLBACK
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "I:\LiveSocial-GIF-Patch\rollback.ps1" -ProjectRoot "I:\LiveSocial-New"
The old renderer is restored. New helper files are harmless/unreferenced.

ADDING FUTURE GIFS
1. Drop exact original transparent GIF into assets (do not convert).
2. Run validator to check frame count, transparency flag, timing and memory
   risk. (Only referenced registry GIFs are scanned.)
3. Add a static require to CinematicGiftAssetRegistry-V7R3.ts and include
   the gift in Gift Studio catalog as your existing workflow requires.
4. The universal renderer handles any new gift ID automatically; you do
   NOT edit CinematicGiftEventRenderer or GiftGifEngine.
5. Default GIF presentation: full-width, bottom-aligned, 68% overlay height,
   aspect-ratio preserving. Special art direction requires an optional layout
   preset in GiftGifLayout.ts, not changing playback code.

LIMITATIONS (IMPORTANT)
- A genuine GIF89a multi-frame file is not guaranteed to animate on every
  Android device. Decoder limitations, memory and asset packaging are real.
- The validator checks container structure, not decompressed pixels or
  visual playback; Android device test is the final acceptance gate.
- Returning isAnimated=true means the decoder recognized an animation,
  NOT that moving frames were actually observed by JavaScript.
- A very large decoded GIF may freeze or hit memory limits: the validator
  warns early, but never silently modifies the original asset.
- ZIP was compiled from the 2026-10-28 renderer attached to the chat. Other
  local changes since then trigger a STOP rather than being overwritten.
