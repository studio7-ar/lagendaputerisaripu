# Cloudflare + Puteri Saripu Testing Checklist
Mark each as PASS, FAIL, or NOT TESTED. If it fails, add the error or screenshot.

## A. Cloudflare Pages website
- [ ] PASS / FAIL / NOT TESTED — Deployment completed
- [ ] PASS / FAIL / NOT TESTED — Homepage opens on desktop
- [ ] PASS / FAIL / NOT TESTED — Homepage opens on phone
- [ ] PASS / FAIL / NOT TESTED — Images/logo load
- [ ] PASS / FAIL / NOT TESTED — Navigation links work
- [ ] PASS / FAIL / NOT TESTED — Mobile menu works
- [ ] PASS / FAIL / NOT TESTED — Scene cards appear
- [ ] PASS / FAIL / NOT TESTED — Scene 1 View in 3D opens the viewer

## B. Cloudflare R2 storage
- [ ] PASS / FAIL / NOT TESTED — R2 bucket created
- [ ] PASS / FAIL / NOT TESTED — GLB uploaded
- [ ] PASS / FAIL / NOT TESTED — Public HTTPS URL copied
- [ ] PASS / FAIL / NOT TESTED — URL opens/downloads model (not dashboard link)
- [ ] PASS / FAIL / NOT TESTED — CORS configured if required

## C. 3D Viewer
- [ ] PASS / FAIL / NOT TESTED — Scene 1 model loads
- [ ] PASS / FAIL / NOT TESTED — Drag rotation works
- [ ] PASS / FAIL / NOT TESTED — Zoom/pinch works
- [ ] PASS / FAIL / NOT TESTED — Auto-rotate toggle works
- [ ] PASS / FAIL / NOT TESTED — Animation control appears if model is animated
- [ ] PASS / FAIL / NOT TESTED — Animation plays/pauses (if applicable)
- [ ] PASS / FAIL / NOT TESTED — Reset view works
- [ ] PASS / FAIL / NOT TESTED — Fullscreen works
- [ ] PASS / FAIL / NOT TESTED — Previous/Next scene navigation works
- [ ] PASS / FAIL / NOT TESTED — Language dropdown/URL parameter works

## D. AR (phone recommended)
- [ ] PASS / FAIL / NOT TESTED — AR page opens over HTTPS
- [ ] PASS / FAIL / NOT TESTED — Start button asks for camera permission
- [ ] PASS / FAIL / NOT TESTED — Camera preview appears
- [ ] PASS / FAIL / NOT TESTED — Scene 1 marker detected
- [ ] PASS / FAIL / NOT TESTED — Model appears on marker
- [ ] PASS / FAIL / NOT TESTED — Model animation plays if present
- [ ] PASS / FAIL / NOT TESTED — Stop AR closes camera
- [ ] PASS / FAIL / NOT TESTED — AR can restart after stopping

## E. Error checks
- [ ] PASS / FAIL / NOT TESTED — No broken image files
- [ ] PASS / FAIL / NOT TESTED — No website-file 404s in browser DevTools
- [ ] PASS / FAIL / NOT TESTED — No CORS errors for model
- [ ] PASS / FAIL / NOT TESTED — No model load errors

## Report back
Send the checklist or screenshots. Suggested order: deploy website → set up R2 → test viewer → test AR camera → test marker.
