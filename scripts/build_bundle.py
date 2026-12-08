#!/usr/bin/env python3
"""Bundle BPortal's modular js/*.js files into js/bportal.bundle.js in exact load order."""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
LOAD_ORDER = [
    "js/auth.js",
    "js/demo-data.js",
    "js/state-sync.js",
    "js/tax-lookup.js",
    "js/navigation.js",
    "js/meetings.js",
    "js/dashboard.js",
    "js/projects.js",
    "js/project-modals.js",
    "js/partner-report.js",
    "js/tasks.js",
    "js/sla-engine.js",
    "js/email-templates.js",
    "js/attio-engine.js",
    "js/mcc-data.js",
    "js/mcc-lookup.js",
    "js/push-pwa.js",
    "js/app-launcher.js",
    "js/omnibar-parsers.js",
    "js/omnibar.js",
    "js/notifications-automation.js",
    "js/automation-rules.js",
    "js/undo-engine.js",
    "js/vetting.js",
    "js/onboarding.js",
    "js/onboarding-copy.js",
    "js/calendar.js",
    "js/pipeline.js",
    "js/pipeline-prospects.js",
    "js/pipeline-import.js",
    "js/pipeline-zalo.js",
    "js/file-tools.js",
]

parts = []
for rel in LOAD_ORDER:
    p = ROOT / rel
    parts.append(f"\n/* === {rel} === */\n" + p.read_text(encoding="utf-8") + "\n;")

out = ROOT / "js/bportal.bundle.js"
out.write_text("\n".join(parts), encoding="utf-8")
print(f"Bundled {len(LOAD_ORDER)} files -> {out} ({out.stat().st_size:,} bytes)")
