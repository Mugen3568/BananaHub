"""Run after building, with Python Playwright and installed Chromium."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
extension = str((Path(__file__).resolve().parents[1] / "apps/extension/.output/chrome-mv3").resolve())
with sync_playwright() as p, TemporaryDirectory() as profile:
    context = p.chromium.launch_persistent_context(profile, channel="chromium", headless=True, args=["--disable-extensions-except=" + extension, "--load-extension=" + extension], ignore_default_args=["--disable-extensions"])
    worker = context.service_workers[0] if context.service_workers else context.wait_for_event("serviceworker")
    base = worker.url.rsplit("/", 1)[0]
    page = context.new_page()
    page.goto(base + "/popup.html")
    page.get_by_role("heading", name="BananaHub").wait_for()
    page.get_by_text("YouTube", exact=True).wait_for()
    page.goto(base + "/dashboard.html")
    page.get_by_role("button", name="+ Add app").click()
    page.get_by_role("textbox", name="Name").fill("Example")
    page.get_by_label("URL").fill("https://example.com")
    page.get_by_role("button", name="Save app").click()
    page.get_by_text("Example", exact=True).wait_for()
    context.close()
