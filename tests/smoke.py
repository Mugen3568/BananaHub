"""Native-only Chromium E2E. Never use a personal profile or simulated APIs."""
import argparse
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
EXT = ROOT / "apps/extension/.output/chrome-mv3"


class Fixture(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        self.wfile.write(b"""<!doctype html><title>Local test tab</title>
          <button onclick="play()">Play tone</button>
          <script>
          async function play(){
            const ctx = window.audio = new AudioContext();
            await ctx.resume();
            const tone = ctx.createOscillator(), gain = ctx.createGain();
            gain.gain.value = 0.03;
            tone.connect(gain).connect(ctx.destination);
            tone.start();
          }
          </script>""")

    def log_message(self, *_):
        pass


def button(page, name):
    return page.get_by_role("button", name=name, exact=True)


def wait(page, condition, arg=None, timeout=15000):
    page.wait_for_function(condition, arg=arg, polling=300, timeout=timeout)


def message(page, payload):
    result = page.evaluate("m => chrome.runtime.sendMessage(m)", payload)
    if not result or "error" in result:
        raise RuntimeError(result)
    return result


def backup(page, directory):
    button(page, "Settings").click()
    with page.expect_download() as download:
        button(page, "Export JSON").click()
    path = Path(directory) / "backup.json"
    download.value.save_as(path)
    expected = json.loads(path.read_text())
    assert expected == page.evaluate("async()=> (await chrome.storage.local.get('config')).config")
    assert "runtime" not in expected and expected["settings"]["theme"] == "dark"
    # The only data cleared belongs to this extension in our temporary test profile.
    page.evaluate("""async()=>{
      await chrome.storage.local.clear();
      await chrome.storage.session.clear();
    }""")
    page.reload()
    expect(page.locator(".shell.light")).to_be_visible()
    expect(page.locator(".launch-strip button")).to_have_count(5)
    button(page, "Settings").click()
    page.locator("input[type=file]").set_input_files(path)
    button(page, "Replace").click()
    expect(page.locator(".import-preview")).to_have_count(0)
    page.reload()
    expect(page.locator(".shell.dark")).to_be_visible()
    assert page.evaluate("async()=> (await chrome.storage.local.get('config')).config") == expected
    print("PASS export, clear, import and full persisted config comparison", flush=True)


def run(context, origin, directory, minutes):
    worker = next((w for w in context.service_workers if w.url.endswith("/background.js")), None)
    if worker is None:
        worker = context.wait_for_event("serviceworker", predicate=lambda w:
            w.url.startswith("chrome-extension://") and w.url.endswith("/background.js"), timeout=20000)
    base = worker.url.rsplit("/", 1)[0]
    assert base.startswith("chrome-extension://")
    page = context.pages[0] if context.pages else context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(base + "/dashboard.html")
    expect(page.locator(".home-now")).to_be_visible()
    assert page.evaluate("chrome.runtime.getManifest().manifest_version") == 3
    print("PASS native MV3 loaded", page.evaluate("navigator.userAgent"), flush=True)
    config = message(page, {"type": "snapshot"})["config"]
    config["settings"]["theme"] = "dark"
    for key in ("sound", "quiet"):
        config["apps"].append({
            **config["apps"][0], "id": key, "name": key.title(),
            "url": origin + "/" + key,
            "match": {"host": "127.0.0.1", "exactHost": True, "pathPrefix": "/" + key},
            "policy": "smart", "smartMinutes": minutes, "multiInstance": False,
        })
        config["workspaces"][0]["appIds"].append(key)
    message(page, {"type": "save", "config": config})
    expect(page.locator(".shell.dark")).to_be_visible()
    expect(page.locator(".launch-strip button")).to_have_count(7)
    backup(page, directory)
    ids = {}
    for key in ("sound", "quiet"):
        url = origin + "/" + key
        launch = page.locator(".launch-strip").get_by_role("button", name=key.title(), exact=True)
        with context.expect_page() as created:
            launch.click()
        tab = created.value
        tab.wait_for_url(url)
        wait(page, "async url=>(await chrome.tabs.query({})).some(t=>t.url===url && t.active)", url)
        ids[key] = page.evaluate("async u=>(await chrome.tabs.query({})).find(t=>t.url===u).id", url)
        wait(page, "async id=>(await chrome.storage.session.get('runtime')).runtime?.visited[id]", ids[key])
        if key == "sound":
            button(tab, "Play tone").click()
            wait(page, "async id=>(await chrome.tabs.get(id)).audible===true", ids[key])
        page.bring_to_front()
        wait(page, "async id=>!(await chrome.tabs.get(id)).active", ids[key])
        if key == "quiet":
            launch.click()
            wait(page, "async id=>(await chrome.tabs.get(id)).active", ids[key])
            assert page.evaluate("async u=>(await chrome.tabs.query({})).filter(t=>t.url===u).length", url)==1
            print("PASS second launch focused original tab, one matching tab", flush=True)
            page.bring_to_front()
    wait(page, """async ids=>{
      const a=await chrome.alarms.get('sleep');
      const r=(await chrome.storage.session.get('runtime')).runtime;
      const quiet=await chrome.tabs.get(ids.quiet), audio=await chrome.tabs.get(ids.sound);
      return a && !quiet.active && !quiet.discarded && !audio.active && audio.audible &&
        r.visited[ids.sound] && r.activeTabs[ids.quiet]===false &&
        Math.abs(a.scheduledTime-r.lastActive[ids.quiet]-ids.duration)<1500;
    }""", {**ids, "duration": minutes*60000})
    print("Native alarm scheduled. Waiting", minutes, "minute(s) without messaging worker.", flush=True)
    # No synthetic alarm, fake clock, backdated storage or manual sleep command.
    page.wait_for_timeout(minutes*60000 + 1500)
    wait(page, "async id=>(await chrome.tabs.get(id)).discarded===true", ids["quiet"], 45000)
    wait(page, """async()=> (await chrome.storage.session.get('runtime')).runtime.activity
         .some(e=>e.label==='Slept Quiet')""")
    sound = page.evaluate("id=>chrome.tabs.get(id)", ids["sound"])
    assert sound["audible"] and not sound["active"] and not sound["discarded"]
    state = page.evaluate("async()=> (await chrome.storage.session.get('runtime')).runtime")
    elapsed = page.evaluate("Date.now()") - state["lastActive"][str(ids["sound"])]
    assert elapsed >= minutes*60000
    button(page, "Activity").click()
    expect(page.get_by_text("Slept Quiet", exact=True).first).to_be_visible()
    assert not errors, errors
    print("PASS native discard and Activity log, audible background tab survived", flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--minutes", type=int, choices=[1, 6], default=1)
    args = parser.parse_args()
    if not (EXT / "manifest.json").exists():
        raise SystemExit("Build first with pnpm build")
    exe = os.getenv("BANANAHUB_CHROMIUM")
    options = {"executable_path": exe} if exe else {"channel": "chromium"}
    with TemporaryDirectory() as directory, sync_playwright() as playwright:
        context = playwright.chromium.launch_persistent_context(
            str(Path(directory) / "profile"), **options, headless=True, accept_downloads=True,
            ignore_default_args=["--disable-extensions", "--mute-audio"],
            args=[f"--disable-extensions-except={EXT}", f"--load-extension={EXT}"],
        )
        try:
            with ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server:
                Thread(target=server.serve_forever, daemon=True).start()
                try:
                    run(context, f"http://127.0.0.1:{server.server_port}", directory, args.minutes)
                finally:
                    server.shutdown()
        finally:
            context.close()


if __name__ == "__main__":
    main()
