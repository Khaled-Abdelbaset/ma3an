# Branding sources

The brand mark is the one on the sign-in screen (`BrandMark`): two overlapping circles ("together", white and sand `#F6E8C8` at 90%) on the deep-green primary `#0F6B5C`.

The PNGs in `assets/images/` are generated, not drawn by hand:

```powershell
node scripts/generate-brand-assets.js
```

The script uses only Node's `zlib` (no image dependency, no native build). The SVGs here are the editable sources with the same geometry; keep both in step if the mark changes.

| File | Used for |
| --- | --- |
| `icon.png` (1024, opaque) | `expo.icon`, store listing |
| `android-icon-foreground.png` | adaptive icon foreground, on `adaptiveIcon.backgroundColor` `#0F6B5C` |
| `android-icon-monochrome.png` | Android 13+ themed icon |
| `splash-icon.png` | splash logo (`expo-splash-screen` plugin, light `#0F6B5C`, dark `#0D1412`) |
| `notification-icon.png` (96, white on transparent) | Android status-bar icon, see docs/UI_POLISH.md |
