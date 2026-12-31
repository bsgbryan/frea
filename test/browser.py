"""Local macOS browser conformance checks. No driver or browser downloads."""

import base64
import hashlib
import os
import re
import secrets
import statistics
import subprocess
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from collections.abc import Callable
from typing import Protocol, TypeGuard, override

from selenium import webdriver
from selenium.common.exceptions import WebDriverException
from selenium.webdriver.chrome.service import Service as ChromeService
from selenium.webdriver.firefox.service import Service as FirefoxService
from selenium.webdriver.remote.webelement import WebElement

ROOT = Path(__file__).resolve().parents[1]
LEGION = Path(os.environ.get('FREA_LEGION_FIXTURE', ROOT.parent / 'legion')).resolve()
FULL = '1e6dd6776c52b43a6dc1f9092e6f19ec356446404d756ebd20f73e02842040eb'


def require(ok: bool, message: str) -> None:
    if not ok:
        raise ValueError(message)


def fixture(data: bytes) -> bytes:
    require(len(data) <= 16384 and hashlib.sha256(data).hexdigest() == FULL,
            'Expected reviewed Legion 31231cd full.wasm; verify make test_world and toolchain')
    return data


def expected() -> list[list[list[int]]]:
    # Start with the documented checkpoint, not bytes returned by the browser.
    contract = (LEGION / 'WORLD.md').read_text()
    match = re.search(r'```text\n([0-9a-f \n]+)```', contract)
    if match is None:
        raise ValueError('Missing F29/1 vector')
    golden = bytes.fromhex(match[1])
    require(len(golden) == 64, 'Invalid F29/1 vector')
    rows: list[list[list[int]]] = []
    for flags, tags in [(1, [0, 0, 5, 6]), (0, [0, 0, 0, 0]),
                        (3, [4, 0, 5, 6]), (5, [0, 0, 5, 7])]:
        history: list[list[int]] = []
        for tick, tag in zip([11, 11, 12, 13], tags, strict=True):
            record = bytearray(golden) + bytearray(8)
            record[24] = tick
            record[40] = 12 if flags and tick == 11 else 0
            record[48] = 12 if flags and tick >= 12 else 0
            record[56] = bool(flags)
            record[57] = flags != 3
            record[59] = bool(flags) and tick >= 12
            record[60] = flags in (1, 3) and tick == 13
            if tag:
                record[64:66] = bytes([1, tag])
            history.append(list(record))
        rows.append(history)
    return rows


def resources() -> dict[str, tuple[str, bytes]]:
    folder = LEGION / 'target/phase29'
    wasm = fixture((folder / 'full.wasm').read_bytes())
    try:
        _ = fixture((folder / 'silent.wasm').read_bytes())
    except ValueError:
        pass
    else:
        raise ValueError('Omitted-warning profile accepted')
    bundle = subprocess.check_output(['bun', 'build', 'test/browser.js', '--target=browser',
                                      '--loader', '.wgsl:text'], cwd=ROOT, timeout=20)
    crystal = subprocess.check_output(['bun', 'build', 'scratch/crystal.ts', '--target=browser',
                                       '--format=iife', '--loader', '.wgsl:text'], cwd=ROOT, timeout=20)
    page = (ROOT / 'scratch/crystal.html').read_bytes().replace(b'../build/crystal.js', b'crystal.js')
    gallery = subprocess.check_output(['bun', 'build', 'scratch/gallery.ts', '--target=browser',
                                       '--format=iife', '--loader', '.wgsl:text'], cwd=ROOT, timeout=20)
    html = (ROOT / 'scratch/gallery.html').read_bytes().replace(b'../build/gallery.js', b'gallery.js')
    cavern = subprocess.check_output(['bun', 'build', 'scratch/cavern.ts', '--target=browser',
                                      '--format=iife', '--loader', '.wgsl:text'], cwd=ROOT, timeout=20)
    cave = (ROOT / 'scratch/cavern.html').read_bytes().replace(b'../build/cavern.js', b'cavern.js')
    return {
        'cavern.html': ('text/html', cave),
        'cavern.js': ('text/javascript', cavern),
        'gallery.html': ('text/html', html),
        'gallery.js': ('text/javascript', gallery),
        'crystal.html': ('text/html', page),
        'crystal.js': ('text/javascript', crystal),
        '': ('text/html', b'<!doctype html><title>Frea test</title><script type=module src="suite.js"></script>'),
        'suite.js': ('text/javascript', bundle),
        'worker.js': ('text/javascript', (ROOT / 'test/worker.js').read_bytes()),
        'full.wasm': ('application/wasm', wasm),
    }


def handler(paths: dict[str, tuple[str, bytes]]) -> type[BaseHTTPRequestHandler]:
    class Handler(BaseHTTPRequestHandler):
        @override
        def log_message(self, format: str, *args: object) -> None:
            pass

        def do_GET(self) -> None:
            if self.path not in paths:
                return self.send_error(404)
            mime, data = paths[self.path]
            self.send_response(200)
            self.send_header('Content-Type', mime)
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            _ = self.wfile.write(data)

    return Handler


# SafariDriver ends the WebDriver session but can leave the automation app alive.
# Retain a process identity, never a quit-by-name command or a saved PID.
SAFARI_GUARD = '''
import AppKit
import CoreGraphics
let apps = NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.Safari")
if apps.isEmpty { print("closed"); exit(0) }
guard apps.count == 1, let app = apps.first, let date = app.launchDate,
      let executable = app.executableURL, executable.lastPathComponent == "Safari"
else { print("unconfirmed"); exit(0) }
let pid = app.processIdentifier
let token = String(pid) + ":" + String(date.timeIntervalSince1970)
let expected = ProcessInfo.processInfo.environment["FREA_SAFARI_OWNER"] ?? ""
if expected == "before" { print("preexisting"); exit(0) }
let ps = Process(), pipe = Pipe()
ps.executableURL = URL(fileURLWithPath: "/bin/ps")
ps.arguments = ["-ww", "-p", String(pid), "-o", "command="]
ps.standardOutput = pipe
try ps.run()
let command = String(decoding: pipe.fileHandleForReading.readDataToEndOfFile(), as: UTF8.self)
ps.waitUntilExit()
guard ps.terminationStatus == 0, command.hasPrefix(executable.path + " "),
      command.split(whereSeparator: { c in c.isWhitespace }).contains("--automation")
else { print("unconfirmed"); exit(0) }
if expected == "capture" { print(token); exit(0) }
guard expected == token, !app.isTerminated,
      let windows = CGWindowListCopyWindowInfo(.optionAll, kCGNullWindowID) as? [[String:Any]], !windows.isEmpty
else { print("unconfirmed"); exit(0) }
for w in windows where w[kCGWindowOwnerPID as String] as? Int32 == pid {
    guard let layer = w[kCGWindowLayer as String] as? Int,
          let bounds = w[kCGWindowBounds as String] as? [String:Any], let height = bounds["Height"] as? Double
    else { print("unconfirmed"); exit(0) }
    // Safari leaves short, hidden menu strips behind after closing the window.
    if layer == 0 && (height > 40 || w[kCGWindowIsOnscreen as String] as? Bool == true) {
        print("window open"); exit(0)
    }
}
guard !app.isTerminated, app.terminate() else { print("quit declined"); exit(0) }
for _ in 0..<30 {
    if NSRunningApplication(processIdentifier: pid) == nil { print("closed"); exit(0) }
    Thread.sleep(forTimeInterval: 0.1)
}
print("quit pending")
'''


def safari_guard(owner: str) -> str:
    try:
        return subprocess.check_output(['/usr/bin/swift', '-e', SAFARI_GUARD], text=True, timeout=12,
                                       env={**os.environ, 'FREA_SAFARI_OWNER': owner}, stderr=subprocess.DEVNULL).strip()
    except (OSError, subprocess.SubprocessError):
        return 'unconfirmed'


def launch(name: str):
    if name == 'Safari':
        return webdriver.Safari(service=webdriver.SafariService(executable_path='/usr/bin/safaridriver'))
    if name == 'Chrome':
        chrome = webdriver.ChromeOptions()
        chrome.binary_location = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
        return webdriver.Chrome(service=ChromeService(driver_path('chromedriver')), options=chrome)
    if name == 'Firefox':
        firefox = webdriver.FirefoxOptions()
        firefox.binary_location = '/Applications/Firefox.app/Contents/MacOS/firefox'
        return webdriver.Firefox(service=FirefoxService(driver_path('geckodriver')), options=firefox)
    raise ValueError('Unsupported browser')


def driver_path(driver: str) -> str:
    path = ROOT / '.browser-tools/bin' / driver
    require(path.is_file(), f'Install {driver} in .browser-tools/bin')
    return str(path)


def is_record(value: object) -> TypeGuard[dict[object, object]]:
    return isinstance(value, dict)


def is_list(value: object) -> TypeGuard[list[object]]:
    return isinstance(value, list)


def timing(value: object, limit: int, message: str) -> float:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 <= value < limit:
        raise ValueError(message)
    return float(value)


class WindowSwitch(Protocol):
    def window(self, window_name: str, /) -> None: ...


class BrowserSession(Protocol):
    """Only the WebDriver calls we use; script results need runtime checks."""

    @property
    def capabilities(self) -> object: ...
    @property
    def current_window_handle(self) -> str: ...
    @property
    def switch_to(self) -> WindowSwitch: ...
    def set_page_load_timeout(self, time_to_wait: float, /) -> None: ...
    def set_script_timeout(self, time_to_wait: float, /) -> None: ...
    def get(self, url: str, /) -> None: ...
    def set_window_size(self, width: int, height: int, /) -> None: ...
    def find_element(self, by: str, value: str, /) -> WebElement: ...
    def execute_async_script(self, script: str, /) -> object: ...
    def execute_script(self, script: str, /) -> object: ...


def presentation(session: BrowserSession) -> None:
    # Isolate browser timeline observation from the policy measurements.
    session.execute_script('''
      const supported = globalThis.PerformanceObserver?.supportedEntryTypes ?? []
      const types = ['paint','event','long-animation-frame','longtask']
      const evidence = {supported:types.filter(t=>supported.includes(t)),click:null,events:0,longFrames:0,longTasks:0}
      const observers = []
      for (const type of evidence.supported) {
        const observer = new PerformanceObserver(list => {
          for (const entry of list.getEntries()) {
            if (type==='event') {
              evidence.events++
              if (entry.name==='click') evidence.click = entry.duration
            }
            if (type==='long-animation-frame') evidence.longFrames++
            if (type==='longtask') evidence.longTasks++
          }
        })
        if (type==='event') observer.observe({type,durationThreshold:16})
        else observer.observe({type})
        observers.push(observer)
      }
      const canvas = document.querySelector('canvas')
      document.querySelector('#forward').addEventListener('click',event => {
        evidence.trusted = event.isTrusted
        evidence.before = canvas.walkState.drawn
        const start = performance.now()
        requestAnimationFrame(() => {
          evidence.callback = performance.now()-start
          evidence.after = canvas.walkState.drawn
          requestAnimationFrame(() => { evidence.next = performance.now()-start })
        })
      },{once:true})
      window.finishProbe = () => {
        for (const observer of observers) observer.disconnect()
        return evidence
      }
    ''')
    session.find_element('id','forward').click()
    result: object = session.execute_async_script('''
      const done = arguments[0], canvas = document.querySelector('canvas')
      let frames = 0
      function settle() {
        if (document.hidden || ++frames>120) return done(false)
        if (frames<12 || !canvas.walkState.ready || canvas.walkState.pending) return requestAnimationFrame(settle)
        const row = window.finishProbe()
        done(row.trusted && row.after>row.before && row.next>=row.callback ? row : false)
      }
      requestAnimationFrame(settle)
    ''')
    require(is_record(result), 'Trusted click or subsequent animation callbacks missing')
    print('Presentation proxies',result,flush=True)


def live_observers(session: BrowserSession, url: str) -> None:
    print('Live: views, slots, writes, external max ms, >25, submit max ms, wait max ms, probe ms, trial, peak, reverse ms, stop drain ms')
    modes = ['full', '4hz', 'quiet', 'off', 'baseline', 'auto', 'early', 'probe', 'two']
    for mode in modes + modes[::-1]:
        # A fragment change alone would reuse the previous instrument.
        session.get('about:blank')
        session.get(url + 'cavern.html#' + mode)
        result: object = session.execute_async_script('''
          const done = arguments[0], canvas = document.querySelector('canvas'), mode = location.hash.slice(1)
          const frame = () => new Promise(requestAnimationFrame)
          const key = (type,key) => canvas.dispatchEvent(new KeyboardEvent(type,{key}))
          const until = performance.now()+20000
          const wait = async () => {
            while (!canvas.walkState?.ready || canvas.walkState.pending) {
              if (performance.now()>until) throw new Error('busy')
              await frame()
            }
          }
          async function run() {
            await wait()
            if (['full','4hz','quiet','off'].includes(mode)) {
              const limit = document.querySelector('#limit')
              limit.value = '3'
              limit.dispatchEvent(new Event('change'))
              await wait()
            }
            let last = await frame(), worst = 0, late = 0
            key('keydown','w')
            for (let i=0;i<180;i++) {
              const now = await frame()
              if (document.hidden) return false
              worst = Math.max(worst,now-last)
              if (now-last>25) late++
              last = now
              if (i===90) key('keydown','h')
            }
            key('keyup','w')
            await wait()
            const {capacity,views,data,worst_wait_ms,decision,strategy,trial,probe_ms} = canvas.walkReport()
            if (worst_wait_ms!==undefined && strategy!==mode) return false
            if (mode==='probe' && (!Number.isFinite(probe_ms) || !!trial!==(probe_ms>25))) return false
            if (mode==='two' && !trial || trial && typeof trial.retained!=='boolean') return false
            if (decision && decision.window!==24 && !(mode!=='baseline' && decision.window===16)) return false
            if (!views || canvas.walkState.drawn<=-2.2 || document.documentElement.scrollHeight>innerHeight) return false
            if (mode==='off' ? data!==undefined : (!data || data.manual.length!==13 || data.manual[6][0]!==data.marked ||
              !data.marker?.moving || data.marker.trusted || data.marker.segment!==1 ||
              data.submissions.count!==views-1 || data.peak>3 || data.segments!==1)) return false
            if (mode==='full' ? data.updates!==views : mode==='4hz' ? !(data.updates>0 && data.updates<views) :
              (data?.updates || document.querySelector('#status').textContent)) return false
            const far = canvas.walkState.drawn, reverse = performance.now()
            key('keydown','s')
            while (canvas.walkState.drawn>=far) {
              if (document.hidden || performance.now()>until) return false
              await frame()
            }
            const stop = performance.now()
            key('keyup','s')
            await wait()
            const drained = performance.now()-stop, final = canvas.walkState.drawn
            for (let i=0;i<5;i++) await frame()
            if (canvas.walkState.drawn!==final || canvas.walkState.pending || document.hidden) return false
            return [views,capacity,data?.updates ?? null,worst,late,data?.submissions.max ?? null,worst_wait_ms ?? null,
              probe_ms ?? null,trial ?? null,data?.peak ?? null,stop-reverse,drained]
          }
          run().then(done,()=>done(false))
        ''')
        if not is_list(result) or len(result)!=12:
            raise ValueError('Invalid live walk: ' + mode)
        print('Live',mode,result,flush=True)


def rhythm(session: BrowserSession) -> None:
    session.set_window_size(900, 580)
    session.get((ROOT / 'build/rhythm.html').as_uri())
    cancelled = session.execute_script('''
      const el = id => document.getElementById(id)
      el('start').click()
      el('stop').click()
      return !el('start').disabled && el('save').hidden && el('summary').textContent.startsWith('Cancelled')
    ''')
    require(cancelled is True, 'Walk cancellation failed')
    # Reverse the observer order on the repeat. Keep the depth controls separate.
    for mode, limit in [(0,3),(1,3),(2,3),(2,3),(1,3),(0,3),(2,1),(2,8)]:
        result: object = session.execute_async_script('''
          const done = arguments[0], el = id => document.getElementById(id)
          const output = el('summary'), start = el('start')
          el('observer').selectedIndex = MODE
          el('depth').value = 'LIMIT'
          let updates = 0, visible = false
          const monitor = new MutationObserver(records => {
            for (const r of records) if (r.addedNodes[0]?.textContent.startsWith('Analytic')) updates++
          })
          monitor.observe(output,{childList:true})
          start.click()
          const timer = setInterval(() => {
            if (start.disabled) {
              if (!visible) {
                const r = el('route').getBoundingClientRect()
                visible = r.height>=100 && Math.abs(r.width/r.height-1.6)<.01
              }
              return
            }
            clearInterval(timer)
            monitor.disconnect()
            if (!output.dataset.report) return done(output.textContent)
            const report = JSON.parse(output.dataset.report)
            if (!visible || report.updates!==updates || el('save').hidden || !el('save').href.startsWith('blob:') ||
                document.documentElement.scrollHeight>innerHeight || document.documentElement.scrollWidth>innerWidth ||
                performance.getEntriesByType('resource').length) return done(false)
            done(report)
          },100)
        '''.replace('MODE',str(mode)).replace('LIMIT',str(limit)))
        if isinstance(result, str) and result.startswith(('Hidden', 'Walk timed out', 'WebGPU', 'Callback budget')):
            raise ValueError('Rhythm interrupted: '+result.split(' · ')[0])
        if not is_record(result) or result.get('study') != 'frea-rhythm-v1':
            raise ValueError('Invalid local rhythm report or layout')
        name = ('Full','4 Hz','Quiet')[mode]
        require(result.get('mode') == name and result.get('limit') == limit and result.get('views') == 360, 'Wrong rhythm case')
        z = result.get('final_z')
        require(isinstance(z, (float,int)) and abs(z+2.2)<1e-6, 'Route diverged')
        callbacks, draws = result.get('callbacks'), result.get('submissions')
        blocked, peak, updates = result.get('blocked'), result.get('peak'), result.get('updates')
        if not is_record(callbacks) or not is_record(draws) or not isinstance(blocked,int) or not isinstance(peak,int) or not isinstance(updates,int):
            raise ValueError('Missing rhythm counters')
        require(1 <= peak <= limit and 0 <= blocked <= 7640 and callbacks.get('count') == 359+blocked and draws.get('count') == 359, 'Rhythm accounting')
        require((updates==360, 0<updates<360, updates==0)[mode], 'Diagnostic cadence mismatch')
        trace = result.get('trace')
        if not is_list(trace) or len(trace)>13 or not all(is_list(r) and len(r)==11 for r in trace):
            raise ValueError('Invalid hitch trace')
        require(bool(trace) == (result.get('trigger') != -1), 'Missing hitch trace')
        def stats(row: dict[str, object]) -> list[object]:
            return [row.get(k) for k in ['p50','p95','p99','max','over25','over50','recovered']]
        print('Rhythm',name,limit,'updates, peak, blocked',updates,peak,blocked,'callbacks',stats(callbacks),'draws',stats(draws),flush=True)
        if '--samples' in sys.argv:
            print('Hitch window',trace)


def immediate_walk(session: BrowserSession) -> None:
    page = (ROOT / 'build/turns.html').as_uri()
    session.set_window_size(830,560)
    session.get(page)
    cancelled: object = session.execute_script('''
      document.querySelector('#run').click()
      document.querySelector('#cancel').click()
      return document.querySelector('#save').hidden && document.querySelector('#progress').textContent.startsWith('Cancelled')
    ''')
    require(cancelled is True, 'Immediate cancellation failed')
    modes = ['auto','early','probe','two','pair','reserve']
    for name in modes + modes[::-1]:
        session.get('about:blank')
        session.get(page)
        result: object = session.execute_async_script('''
          const done = arguments[0], el = id => document.getElementById(id)
          const original = URL.createObjectURL
          let saved
          URL.createObjectURL = blob => { saved = blob; return original.call(URL,blob) }
          el('policy').value = 'POLICY'
          el('run').click()
          const until = performance.now()+22000
          async function check() {
            if (performance.now()>until || document.hidden) return done(false)
            if (!el('cancel').disabled) return setTimeout(check,50)
            if (!saved || el('save').hidden || !el('save').href.startsWith('blob:') || saved.size>16384 ||
                document.documentElement.scrollHeight>innerHeight || document.documentElement.scrollWidth>innerWidth ||
                performance.getEntriesByType('resource').length) return done(false)
            const data = JSON.parse(await saved.text()), w = data.walk
            if (data.study!=='frea-turns-v1' || data.strategy!=='POLICY' || w.strategy!==data.strategy ||
                data.initial_pending!==1 || data.yaw<=0 || w.peak>3 || w.views<3 || w.data.updates ||
                data.changes.length!==2 || !data.changes.every((c,i)=>c.direction===(i ? 1 : -1) &&
                  c.pending>=0 && c.pending<=3 && Number.isFinite(c.response_ms) && c.response_ms>=0) ||
                Math.abs(data.first_motion_ms-data.entrance_ms-data.after_input_ms)>.01) return done(false)
            for (const c of data.changes) {
              if (c.pending ? !(Number.isFinite(c.oldest_ms) && Number.isFinite(c.newest_ms) && c.oldest_ms>=c.newest_ms && c.newest_ms>=0) :
                c.oldest_ms!==null || c.newest_ms!==null) return done(false)
              if (!Number.isFinite(c.slot_ms) || !Number.isFinite(c.submit_ms) || c.slot_ms<0 || c.slot_ms>c.submit_ms ||
                  c.submit_ms>c.response_ms || typeof c.limit_changed!=='boolean' || c.pending<c.capacity && c.slot_ms!==0) return done(false)
            }
            if (['pair','reserve'].includes(data.strategy) && (data.limits.length!==1 || data.limits[0][1]!==2 || w.peak>2)) return done(false)
            if (!data.limits.length || data.limits.length>12 || !data.limits.every(([at,n],i)=>
                n>=1 && n<=3 && at>(data.limits[i-1]?.[0] ?? 0))) return done(false)
            if (data.strategy==='two' && (typeof w.trial?.retained!=='boolean' || data.limits[0][1]!==2)) return done(false)
            done([data.entrance_ms,data.after_input_ms,data.first_motion_ms,w.worst_wait_ms,w.views,
              ...data.changes.flatMap(c=>[c.pending,c.response_ms]),data.stopped,data.restarted,
              ...data.changes.map(c=>c.capacity),w.trial ? Number(w.trial.retained)+1 : 0,...data.changes.flatMap(c=>[c.oldest_ms??0,c.newest_ms??0,c.slot_ms,c.submit_ms,Number(c.limit_changed)]),
              w.data.submissions.max,...data.limits.flat()])
          }
          check()
        '''.replace('POLICY',name))
        if not is_list(result) or not 27<=len(result)<=49 or len(result)%2!=1:
            raise ValueError('Incomplete immediate walk: '+name)
        print('Immediate',name,[round(timing(v,22000,'Invalid immediate timing'),2) for v in result],flush=True)


def offline_crossing(session: BrowserSession) -> None:
    session.get((ROOT / 'build/crossing.html').as_uri())
    session.set_window_size(830, 560)
    result: object = session.execute_async_script('''
      const done = arguments[0], el = id => document.getElementById(id)
      const run = el('run'), save = el('save'), report = el('report')
      const wait = async () => {
        const until = performance.now()+50000
        while (run.disabled) {
          if (performance.now()>until) throw new Error('timeout')
          await new Promise(resolve => setTimeout(resolve,50))
        }
      }
      async function test() {
        if (!save.hidden || report.value) return false
        run.click()
        el('cancel').click()
        await wait()
        if (!save.hidden || report.value || !el('progress').textContent.startsWith('Cancelled')) return false
        run.click()
        await wait()
        if (save.hidden || !save.href.startsWith('blob:') || document.documentElement.scrollHeight>innerHeight ||
            document.documentElement.scrollWidth>innerWidth || performance.getEntriesByType('resource').length) return false
        const data = JSON.parse(report.value)
        const samples = (rows,width) => rows.length===8 && rows.every(row => row.length===width && row.every(v=>Number.isFinite(v) && v>=0))
        return data.study==='frea-crossing-v1' && data.preference==='high-performance' &&
          data.visible_counts.length===2 && data.visible_counts.every(n=>n>0 && n<=1000) &&
          data.upload_bytes.join() === '0,32000,320000,3200000' && samples(data.upload_samples,16) &&
          samples(data.strategy_samples,6) && data.strategy_samples.every(row=>row[0]<=row[1] && row[2]<=row[3] && row[4]<=row[5])
      }
      test().then(done,()=>done(false))
    ''')
    require(result is True, 'Offline GPU comparison failed')
    print('Portable comparison passed: cancellation, recovery, local JSON and no resource requests')


def offline_cavern(session: BrowserSession) -> None:
    session.get((ROOT / 'build/cavern.html').as_uri())
    for path in ('-2.2', '-1.9'):
        if path == '-1.9':
            session.find_element('id', 'forward').click()
        ready: object = session.execute_async_script('''
          const done = arguments[0], limit = performance.now() + 12000
          function check() {
            if (performance.now() > limit) return done(false)
            if (document.getElementById('cave').walkState?.drawn.toFixed(1) === 'POSITION')
              return requestAnimationFrame(() => requestAnimationFrame(() => done(true)))
            requestAnimationFrame(check)
          }
          check()
        '''.replace('POSITION', path))
        require(ready is True, f'Standalone cavern did not reach path {path}')
        # Inspect only the automation canvas, never a desktop or personal window.
        png = session.find_element('id', 'cave').screenshot_as_base64
        require(len(png) < 16000000 and re.fullmatch(r'[A-Za-z0-9+/=]+', png) is not None, 'Invalid canvas capture')
        visible: object = session.execute_async_script('''
          const done = arguments[0], image = new Image()
          image.onerror = () => done(false)
          image.onload = () => {
            const canvas = document.createElement('canvas')
            canvas.width = 128; canvas.height = 80
            const ctx = canvas.getContext('2d')
            ctx.drawImage(image, 0, 0, 128, 80)
            const pixels = ctx.getImageData(0,0,128,80).data
            let ruby = 0, shadow = 0
            for (let i = 0; i < pixels.length; i += 4) {
              if (pixels[i] > 160 && pixels[i] > pixels[i+1] + 90) ruby++
              if (pixels[i] < 100 && pixels[i+1] < 90) shadow++
            }
            done(ruby > 250 && shadow > 500)
          }
          image.src = 'data:image/png;base64,PNG_DATA'
        '''.replace('PNG_DATA', png))
        require(visible is True, 'Standalone cavern canvas missing rubies or shadows')
    print('Standalone cavern canvas visible at entrance and after walking')


def cavern_research(session: BrowserSession) -> None:
    result: object = session.execute_async_script('''
      const done = arguments[0]
      let stage = 'setup'
      const hidden = () => {
        if (document.hidden) finish({failure:'Automation hidden during '+stage})
      }
      const timer = setTimeout(() => finish({failure:'Research stalled at '+stage}),55000)
      function finish(result) {
        clearTimeout(timer)
        document.removeEventListener('visibilitychange',hidden)
        done(result)
      }
      document.addEventListener('visibilitychange',hidden)
      if (document.hidden) return hidden()
      window.cavern_research(name => { stage = name }).then(finish, e => finish({failure:e.message}))
    ''')
    if not is_record(result):
        raise ValueError('Malformed research result')
    reason = result.get('failure')
    if isinstance(reason, str) and re.fullmatch(r'[a-zA-Z0-9 ,:]{1,80}', reason):
        raise ValueError(reason)
    for key, count, widths in [('clocks', 8, (5, 6)), ('rows', 8, (6,)), ('features', 6, (11,)), ('pipeline', 10, (6,)),
                                   ('pressure', 16, (6,11)), ('bursts', 12, (4,)), ('jewels', 8, (2,)), ('crossing', 8, (16,))]:
        rows = result.get(key)
        if not is_list(rows) or len(rows) != count:
            raise ValueError('Missing research samples')
        numbers: list[list[float]] = []
        for index, row in enumerate(rows):
            if key == 'pressure':
                if not is_list(row) or len(row)!=(11 if index%4==3 else 6):
                    raise ValueError('Invalid pressure row')
                numbers.append([-1 if j in (7,8) and v==-1 else timing(v,20000,'Invalid recovery value') for j,v in enumerate(row)])
                continue
            if not is_list(row) or len(row) not in widths or (numbers and len(row) != len(numbers[0])):
                raise ValueError('Invalid research row')
            numbers.append([timing(v, 829440 if key == 'features' else 5000, 'Invalid research value') for v in row])
        if key == 'features':
            print('ID and highlight controls', numbers)
            continue
        if key == 'pipeline':
            for limit, row in zip((1, 2, 3, 4, 8, 8, 4, 3, 2, 1), numbers):
                require(row[0] == limit and 1 <= row[1] <= limit, 'Invalid submission bound')
            print('Limit, peak, mean submit gap, worst input wait, mean callback gap ms, blocked callbacks',
                  [[round(n, 2) for n in row] for row in numbers])
            continue
        if key == 'pressure':
            for i, (groups, draws, blocked, peak, wait, limit, *recovery) in enumerate(numbers):
                if recovery:
                    first, cadence, restored, relapses, changes = recovery
                    require((cadence==-1 or first<=cadence) and (restored==-1 or 0<=cadence<=restored) and
                            relapses<=8 and changes<=96, 'Invalid recovery sequence')
                    print('Recovery',i//4,'groups, blocked, worst, first, cadence, restored, relapses, changes',
                          [round(v,2) for v in [groups,blocked,wait,*recovery]])
                require(groups+blocked == (32,24,72,96)[i%4] and peak<=3 and 1<=limit<=3 and
                        draws == (groups,groups+15,groups*8,groups)[i%4], 'Pressure batch mismatch')
            print('Pressure auto two two auto: groups, draws, blocked, peak, wait ms, limit', numbers)
            continue
        if key == 'bursts':
            for limit, row in zip((1, 2, 3, 4, 8, 16, 16, 8, 4, 3, 2, 1), numbers):
                require(row[0] == limit and abs(row[3]*limit-row[1]-row[2]) < .001, 'Invalid burst accounting')
            print('Burst size, submit, drain, amortized ms', [[round(n, 3) for n in row] for row in numbers])
            continue
        if key == 'clocks' and len(numbers[0]) == 5:
            print('GPU timestamps unavailable')
        print(key, 'median ms', [round(statistics.median(col), 4) for col in zip(*numbers)],
              'zeros', [col.count(0) for col in zip(*numbers)])
        if '--samples' in sys.argv:
            print(numbers)
    require(result.get('replay') == [0, 8, 2, 4], 'Missing temporal replay evidence')
    print('Replay: 0 / 8 / 2 draws with four ordered events')
    differences = result.get('differences')
    if not is_list(differences) or len(differences) != 3 or not all(type(v) is int and 0 <= v <= bound for v, bound in zip(differences, (12441600, 4147200, 255))):
        raise ValueError('Invalid facet differences')
    print('Two reused corners: changed channels, IDs, maximum delta', differences)
    counts = result.get('counts')
    if not is_list(counts) or len(counts) != 2 or not all(type(n) is int and 0 < n <= 1000 for n in counts):
        raise ValueError('Invalid wide coverage')
    print('Visible of 1000', counts)


def verify(session: BrowserSession, name: str, url: str, oracle: list[list[list[int]]]) -> None:
    capabilities = session.capabilities
    if not is_record(capabilities) or not isinstance(version := capabilities.get('browserVersion'), str):
        raise ValueError('Missing browser version')
    print(name, version, flush=True)
    session.set_page_load_timeout(20)
    session.set_script_timeout(60)
    session.get(url)
    if '--cavern' in sys.argv:
        # Measure cadence before the long readback suite. Reloading alone after
        # that suite did not restore the clock trial in Firefox 162.
        session.switch_to.window(session.current_window_handle)
        visible: object = session.execute_async_script('''
          const done = arguments[0]
          if (!document.hidden) return done(true)
          const timer = setTimeout(() => done(false), 4000)
          document.addEventListener('visibilitychange', () => {
            clearTimeout(timer)
            done(!document.hidden)
          }, {once:true})
        ''')
        require(visible is True, 'Cavern automation window hidden, keep it visible for pacing checks')
        cavern_research(session)
        session.get(url)
    handful = '--handful' in sys.argv
    area = '--area' in sys.argv
    measure = area or handful or '--compare' in sys.argv
    result: object = session.execute_async_script('''
      const done = arguments[0]
      window.run_checks(MEASURE).then(done, e => done({failure: e.message}))
    '''.replace('MEASURE', "'area'" if area else "'handful'" if handful else 'true' if measure else 'false'))
    if not is_record(result):
        raise ValueError('Malformed browser result')
    if 'failure' in result:
        # Do not echo arbitrary browser logs, paths or URLs.
        reason = result['failure']
        if isinstance(reason, str) and re.fullmatch(r'[a-zA-Z0-9 ,:]{1,80}', reason):
            raise ValueError(reason)
        raise ValueError('browser check failed')
    require(result.get('rows') == oracle, 'Ferry state or event mismatch')
    elapsed = timing(result.get('focus_ms'), 30000, 'Lens suite exceeded 30 s watchdog')
    print(f'18 tilt-shift readbacks: {elapsed:.1f} ms including setup and disposal')
    crystal_ms = timing(result.get('crystal_ms'), 30000, 'Crystal exceeded 30 s watchdog')
    print(f'Crystal lifecycle and readback: {crystal_ms:.1f} ms')
    gallery_ms = timing(result.get('gallery_ms'), 30000, 'Gallery exceeded 30 s watchdog')
    print(f'Gallery lifecycle and readback: {gallery_ms:.1f} ms')
    cave = result.get('cave')
    if not is_list(cave) or len(cave) != 4 or not all(type(n) is int and 0 <= n <= 300 for n in cave[1:]):
        raise ValueError('Invalid cavern results')
    cave_ms = timing(cave[0], 30000, 'Cavern exceeded 30 s watchdog')
    print(f'Cavern lifecycle {cave_ms:.1f} ms, visible/submitted {cave[1]}/{cave[2]}, skipped over five poses {cave[3]}')
    walk = result.get('walk')
    if not is_list(walk) or len(walk) != 4:
        raise ValueError('Missing measured walk')
    for label, series in zip(('original', 'fine', 'George', 'fine selected'), walk):
        if not is_list(series) or len(series) != 12:
            raise ValueError('Invalid walk length')
        if label == 'fine selected':
            require(all(type(v) is int and v in (0, 1) for v in series), 'Invalid grain choice')
            print(label, series)
        else:
            values = [timing(v, 5000, 'Walk exceeded 5 s') for v in series]
            print(label, 'median completion ms', round(statistics.median(values), 3), 'zeros', values.count(0))
            if '--samples' in sys.argv or label == 'George':
                print([round(v, 3) for v in values])
    control = result.get('control')
    if not is_list(control) or len(control) not in (0, 2):
        raise ValueError('Invalid drained queue check')
    if control:
        idle = timing(control[0], 5000, 'Invalid control latency')
        require(control[1] in (0, 1) and (0 < idle < 20 or control[1] == 1), 'Unsuitable clock accepted')
        print('Drained queue ms, fine retained', round(idle, 3), control[1])
    mismatches = result.get('formula')
    if not is_list(mismatches) or len(mismatches) != 2 or not all(type(v) is int and 0 <= v <= 4147200 for v in mismatches):
        raise ValueError('Invalid reconstruction comparison')
    print('GPU formula changed pixels / IDs:', mismatches)
    transfers = result.get('transfers')
    if not is_list(transfers) or len(transfers) != 5:
        raise ValueError('Missing transfer trials')
    for label, series in zip(('packed', 'resident', 'GPU', 'regenerated', 'GPU formula'), transfers):
        if not is_list(series) or len(series) != 8:
            raise ValueError('Invalid transfer sample count')
        pairs: list[tuple[float, float]] = []
        for pair in series:
            if not is_list(pair) or len(pair) != 2:
                raise ValueError('Invalid transfer sample')
            sent, complete = (timing(v, 5000, 'Transfer exceeded 5 s') for v in pair)
            require(sent <= complete, 'Reversed completion')
            pairs.append((sent, complete))
        print(label, 'median submit / complete ms', round(statistics.median(p[0] for p in pairs), 3),
              round(statistics.median(p[1] for p in pairs), 3))
        if '--samples' in sys.argv:
            print(label, pairs)
    if measure:
        if area:
            coverage = result.get('coverage')
            if not is_list(coverage) or len(coverage) != 5:
                raise ValueError('Missing coverage')
            for row in coverage:
                if not is_list(row) or len(row) != 3 or not all(type(n) is int and 60000 < n < 100000 for n in row):
                    raise ValueError('Invalid coverage')
            print('Covered pixels:', coverage, 'Generation: 8 dispatches per pass, normalized per dispatch')
        gpu = result.get('gpu_us')
        if gpu is None:
            print('GPU pass timestamps unavailable')
        elif not is_list(gpu) or len(gpu) != (6 if area else 7 if handful else 1):
            raise ValueError('Invalid GPU workload count')
        else:
            cases = ['1x12', '10x12', '100x12', '1000x12', '10x48', '10x96', '10x12 repeat'] if handful else ['single']
            if area:
                cases = ['1x400', '4x200', '16x100', '64x50', '256x25', '1x400 repeat']
            for case, passes in zip(cases, gpu):
                if not is_list(passes) or len(passes) != 5:
                    raise ValueError('Invalid GPU pass results')
                summary: list[str] = []
                for label, row in zip(('cut', 'extract', 'analytic', 'extracted', 'direct'), passes):
                    if not is_list(row) or len(row) != 8:
                        raise ValueError('Invalid GPU sample count')
                    us = [timing(value, 5000000, 'Invalid GPU timestamp interval') for value in row]
                    if '--samples' in sys.argv:
                        print(case, label, 'us', us)
                    summary.append(f'{label} {statistics.median(us):.2f} [{min(us):.2f},{max(us):.2f}] zeros={us.count(0)}')
                print(case, 'GPU us median [min,max]:', ', '.join(summary))
    if name == 'Chrome' and ('--crystal' in sys.argv or handful or '--compare' in sys.argv or '--family' in sys.argv or '--cavern' in sys.argv):
        study = 'cavern' if '--cavern' in sys.argv else 'family' if '--family' in sys.argv else 'handful' if handful else 'comparison' if measure else 'crystal'
        image: object = session.execute_script(f'return window.{study}_preview.toDataURL().split(",")[1]')
        if not isinstance(image, str):
            raise ValueError('Missing crystal preview')
        preview = ROOT / 'build' / f'{study}.png'
        preview.parent.mkdir(exist_ok=True)
        _ = preview.write_bytes(base64.b64decode(image, validate=True))
    if name == 'Chrome' and '--preview' in sys.argv:
        data: object = session.execute_script('return window.captain_preview.toDataURL().split(",")[1]')
        if not isinstance(data, str):
            raise ValueError('Invalid preview data')
        path = ROOT / 'build/captain.png'
        path.parent.mkdir(exist_ok=True)
        _ = path.write_bytes(base64.b64decode(data, validate=True))
    raw = result.get('samples')
    if not is_list(raw) or len(raw) != 8:
        raise ValueError('Expected eight timing samples')
    samples = [timing(t, 5000, 'Invalid timing or 5 s per-sample watchdog exceeded') for t in raw]
    session.get(url + 'crystal.html')
    controls: object = session.execute_async_script('''
      const done = arguments[0], el = id => document.getElementById(id)
      let frames = 0
      function ready() {
        if (++frames > 240) return done(false)
        if (!el('report').textContent.startsWith('1 × 162')) return requestAnimationFrame(ready)
        el('ruby').dispatchEvent(new KeyboardEvent('keydown', {key:'ArrowRight'}))
        el('zoom').value = '80'
        el('zoom').dispatchEvent(new Event('input'))
        el('cut').value = '6'
        el('cut').dispatchEvent(new Event('change'))
        el('copies').click()
        requestAnimationFrame(() => {
          if (!el('report').textContent.startsWith('3 × 54 triangles · 2 mesh')) return done(false)
          el('compare').click()
          requestAnimationFrame(() => {
            if (!el('report').textContent.includes('extractions: 1') || el('labels').hidden || !el('copies').disabled) return done(false)
            el('handful').click()
            el('area').value = '256'
            el('area').dispatchEvent(new Event('change'))
            if (el('population').value !== '256' || el('size').value !== '25') return done(false)
            el('population').value = '1000'
            el('population').dispatchEvent(new Event('change'))
            requestAnimationFrame(() => {
              if (!el('report').textContent.startsWith('1000 per method') || el('size').value !== '14') return done(false)
              el('rate').value = '6'
              el('rate').dispatchEvent(new Event('change'))
              el('play').click()
              function finish() {
                if (++frames > 600) return done(false)
                if (el('progress').textContent !== '24 / 24') return requestAnimationFrame(finish)
                if (!el('report').textContent.includes('extractions: 5')) return done(false)
                el('reset').click()
                // Reset waits behind the final queue fence, not a fixed number of browser frames.
                const deadline = performance.now() + 5000
                function restored() {
                  if (performance.now() > deadline) return done(false)
                  if (!el('report').textContent.startsWith('1 × 162 triangles · 7 mesh')) return requestAnimationFrame(restored)
                  done(el('zoom').value === '94' && !el('copies').checked && !el('copies').disabled && el('labels').hidden
                    && !el('handful').checked && el('changes').hidden && !el('zoom').disabled && !el('compare').disabled)
                }
                restored()
              }
              finish()
            })
          })
        })
      }
      ready()
    ''')
    require(controls is True, 'Crystal controls failed')
    session.get(url + 'gallery.html')
    family: object = session.execute_async_script('''
      const done = arguments[0], el = id => document.getElementById(id)
      const until = performance.now() + 12000
      function ready() {
        if (performance.now() > until) return done(false)
        if (!el('stats').textContent.startsWith('4 meshes')) return requestAnimationFrame(ready)
        el('separate').click()
        el('edit').click()
        if (!el('stats').textContent.startsWith('16 meshes · 4 rebuilt')) return done(false)
        el('reset').click()
        done(el('stats').textContent.startsWith('4 meshes') && !el('separate').checked)
      }
      ready()
    ''')
    require(family is True, 'Gallery controls failed')
    session.get(url + 'cavern.html')
    for width, height in [(900, 580), (1100, 760), (830, 560)]:
        session.set_window_size(width, height)
        fit: object = session.execute_async_script('''
          const done = arguments[0]
          requestAnimationFrame(() => requestAnimationFrame(() => {
            const root = document.documentElement, r = document.querySelector('canvas').getBoundingClientRect()
            done(root.scrollHeight <= innerHeight && root.scrollWidth <= innerWidth && r.height >= 100 &&
              Math.abs(r.width/r.height - 1.6) < .01 && document.querySelector('p').getBoundingClientRect().bottom <= innerHeight)
          }))
        ''')
        require(fit is True, 'Cavern does not fit resized viewport')
    walked: object = session.execute_async_script('''
      const done = arguments[0], el = id => document.getElementById(id)
      const canvas = el('cave'), state = () => canvas.walkState
      const wait = async () => {
        const until = performance.now()+12000
        while (!state()?.ready || state().pending) {
          if (performance.now()>until) throw new Error('busy')
          await new Promise(requestAnimationFrame)
        }
      }
      const select = (id,value) => {
        el(id).value = value
        el(id).dispatchEvent(new Event('change'))
      }
      async function run() {
        await wait()
        if (state().drawn !== -2.2 || el('status').textContent || state().grain) return false
        el('forward').click()
        await wait()
        if (state().drawn.toFixed(1)!=='-1.9' || state().rebuilt) return false
        const ids = await canvas.inspectView()
        if (ids.visible.length<2 || ids.visible.length>ids.submitted ||
            !ids.visible.every(({id,cut,pixels},i) => pixels>0 && cut===(id-1)%4+1 && id>(ids.visible[i-1]?.id ?? 0))) return false
        select('detail','6')
        await wait()
        if (state().rebuilt!==4) return false
        const stale = canvas.inspectView()
        el('home').click()
        if (await stale) return false
        await wait()
        if (state().drawn!==-2.2 || el('detail').value!=='18') return false
        select('grain','George')
        await wait()
        if (!state().george || !state().grain || state().queue<0 || !(await canvas.inspectView()).visible.length) return false
        select('grain','Fine')
        await wait()
        if (state().george || !state().grain) return false
        select('grain','George')
        el('forward').click()
        await wait()
        if (state().drawn.toFixed(1)!=='-1.9') return false
        el('home').click()
        await wait()
        return !state().george && !state().grain && state().drawn===-2.2 && !el('status').textContent &&
          document.documentElement.scrollHeight<=innerHeight && document.documentElement.scrollWidth<=innerWidth
      }
      run().then(done,()=>done(false))
    ''')
    require(walked is True, 'Cavern controls, inspection or George failed')
    paced: object = session.execute_async_script('''
      const done = arguments[0], el = id => document.getElementById(id)
      const select = (id,value) => {
        el(id).value = String(value)
        el(id).dispatchEvent(new Event('change'))
      }
      const key = (type,key) => el('cave').dispatchEvent(new KeyboardEvent(type,{key}))
      const state = () => el('cave').walkState, path = () => state().drawn
      const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
      const wait = async test => {
        const until = performance.now()+4000
        while (!test()) {
          if (performance.now()>until) throw new Error('pacing')
          await frame()
        }
      }
      async function run() {
        if (el('limit').value !== 'Auto') return false
        select('grain','George')
        for (const n of [2,3,4,8,1]) {
          select('limit',n)
          key('keydown','w')
          const before = path()
          await wait(() => path()>before+.1)
          key('keyup','w')
          key('keydown','s')
          const far = path()
          await wait(() => path()<far-.1)
          key('keyup','s')
          await wait(() => state().ready && !state().pending)
          if (!state().grain || !state().george || state().capacity!==n || state().peak>n) return false
          const stopped = path()
          for (let i=0;i<4;i++) await frame()
          if (path()!==stopped || document.documentElement.scrollHeight>innerHeight) return false
        }
        select('limit','Auto')
        const changes = [], initial = path()
        key('keydown','w')
        for (let i=0;i<96;i++) {
          await frame()
          if (changes.at(-1)!==state().capacity) changes.push(state().capacity)
        }
        key('keyup','w')
        await wait(() => state().ready && !state().pending)
        if (!state().grain || !state().george || document.documentElement.scrollHeight>innerHeight) return false
        const stopped = path()
        for (let i=0;i<6;i++) await frame()
        if (path()!==stopped || stopped<=initial || !changes.length) return false
        select('limit',8)
        key('keydown','w')
        await frame()
        el('home').click()
        await wait(() => path()===-2.2 && state().ready)
        return el('limit').value==='Auto' && !state().george && !state().grain && changes
      }
      run().then(done,()=>done(false))
    ''')
    if not is_list(paced) or not 1 <= len(paced) <= 6 or not all(type(v) is int and 1 <= v <= 3 for v in paced):
        raise ValueError('Live submission controls failed')
    print('Auto observed limits across 96 motion callbacks:', paced)
    flight: object = session.execute_async_script('''
      const done = arguments[0], el = id => document.getElementById(id)
      el('mode').selectedIndex = 1
      el('mode').dispatchEvent(new Event('change'))
      const keys = ['w','d','e','ArrowUp']
      for (const key of keys) el('cave').dispatchEvent(new KeyboardEvent('keydown',{key}))
      const until = performance.now()+5000
      function moved() {
        if (performance.now() > until) return done(false)
        if (el('cave').walkState.drawn===-2.2) return requestAnimationFrame(moved)
        for (const key of keys) el('cave').dispatchEvent(new KeyboardEvent('keyup',{key}))
        el('home').click()
        done(el('mode').selectedIndex === 0 && document.documentElement.scrollHeight <= innerHeight)
      }
      requestAnimationFrame(moved)
    ''')
    require(flight is True, 'Free camera or keyboard failed')
    session.set_window_size(1200, 860)
    offline_cavern(session)
    if '--rhythm' in sys.argv:
        presentation(session)
        immediate_walk(session)
        live_observers(session, url)
        rhythm(session)
    if '--cavern' in sys.argv:
        offline_crossing(session)
    print(f'PASS: 16 records, 9 compute + draw checks; median {statistics.median(samples):.2f} ms,',
          f'max {max(samples):.2f} ms', flush=True)


def foot(session: BrowserSession, name: str) -> None:
    capabilities = session.capabilities
    if not is_record(capabilities) or not isinstance(version := capabilities.get('browserVersion'), str):
        raise ValueError('Missing browser version')
    session.set_script_timeout(12)
    session.set_page_load_timeout(10)
    session.get((ROOT / 'build/foot.html').as_uri())
    for width, height in [(830,560),(1100,760),(780,510)]:
        session.set_window_size(width,height)
        fit = session.execute_async_script('''
          const done=arguments[0]
          requestAnimationFrame(()=>requestAnimationFrame(()=>{
            const root=document.documentElement, box=document.querySelector('canvas').getBoundingClientRect()
            done(root.scrollHeight<=innerHeight && root.scrollWidth<=innerWidth && box.height>=100 &&
              Math.abs(box.width/box.height-1.6)<.01 && document.querySelector('p').getBoundingClientRect().bottom<=innerHeight)
          }))
        ''')
        require(fit is True,'Foot scene does not fit the resized window')
    session.find_element('id','scene').click()
    result = session.execute_async_script('''
      const done=arguments[0], el=id=>document.getElementById(id), c=el('scene'), ctx=c.getContext('2d')
      const check=(ok,reason)=>{if (!ok) throw new Error(reason)}
      const set=(id,n)=>{el(id).value=String(n); el(id).dispatchEvent(new Event('input'))}
      const next=()=>new Promise(requestAnimationFrame)
      const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
      const pose=()=>{
        const p=c.leg
        check(Math.abs(distance(p.hip,p.knee)-.96)<1e-9 && Math.abs(distance(p.foot,p.knee)-.84)<1e-9,'length')
        return p
      }
      const pixel=(x,y)=>Array.from(ctx.getImageData(x,y,1,1).data)
      const joint=(x,y)=>{const [r,g,b,a]=pixel(x,y);return a===255 && g>205 && b>185 && r<190}
      async function run(){
        check(Math.abs(pose().hip.x)<.03 && pose().hip.y===1,'pointer')
        el('reset').click()
        set('angle',0)
        check(joint(445,535) && pose().foot.x===-.56,'planted pixel')
        const start=performance.now()
        for (let i=0;i<64;i++) {
          set('across',-.6+i/100)
          check(pose().foot.x===-.56 && pose().foot.y===0,'slipped')
        }
        const elapsed=performance.now()-start
        set('across',-.56); set('height',2.28)
        check(!pose().reachable && Math.abs(pose().miss-.48)<1e-9,'unreachable geometry')
        check(el('state').value.includes('Out of reach'),'unreachable message')
        check(joint(445,442) && !joint(445,535),'unreachable pixels')
        el('reset').click(); el('step').click(); await next(); el('reset').click(); await next()
        check(!el('step').disabled && pose().progress===0 && pose().from===-.56,'cancel')
        el('step').click()
        while(pose().progress<.35) await next()
        const before=pose()
        set('rise',.48)
        const after=pose()
        check(after.target.y>before.target.y && after.target.x===before.target.x,'terrain ignored')
        while(el('step').disabled) await next()
        check(pose().reachable && pose().foot.x===.56 && pose().foot.y===.48 && el('state').value.includes('right bank'),'landing')
        el('step').click()
        while(el('step').disabled) await next()
        check(pose().foot.x===-.56 && pose().foot.y===0 && !performance.getEntriesByType('resource').length,'return')
        return elapsed
      }
      run().then(done,e=>done(e.message))
    ''')
    if isinstance(result,str):
        raise ValueError('Foot check failed: '+result)
    print(name,version,'foot only: PASS, 64 updates and pose checks (ms)',timing(result,3000,'Foot update budget'))


def somewhere(session: BrowserSession, name: str) -> None:
    capabilities = session.capabilities
    if not is_record(capabilities) or not isinstance(version := capabilities.get('browserVersion'), str):
        raise ValueError('Missing browser version')
    session.set_page_load_timeout(10)
    session.set_script_timeout(24)
    session.get((ROOT / 'build/somewhere.html').as_uri())
    for width, height in [(830,560),(1100,760),(780,510)]:
        session.set_window_size(width,height)
        fit = session.execute_async_script('''
          const done=arguments[0], mode=document.querySelector('#mode')
          const next=()=>new Promise(requestAnimationFrame)
          async function resized() {
            for (const index of [1,0]) {
              mode.selectedIndex=index
              mode.dispatchEvent(new Event('change'))
              await next(); await next()
              const root=document.documentElement, r=document.querySelector('canvas').getBoundingClientRect()
              if (root.scrollHeight>innerHeight || root.scrollWidth>innerWidth || r.height<100 ||
                  Math.abs(r.width/r.height-2)>.01 || document.querySelector('p').getBoundingClientRect().bottom>innerHeight) return false
            }
            return true
          }
          resized().then(done,()=>done(false))
        ''')
        require(fit is True,'Journey or stance did not fit resized window')
    session.find_element('id','trail').click()
    result = session.execute_async_script('''
      const done=arguments[0], el=id=>document.getElementById(id), c=el('trail'), ctx=c.getContext('2d')
      const check=(ok,reason)=>{if(!ok) throw new Error(reason)}
      const change=(id,value)=>{el(id).value=String(value);el(id).dispatchEvent(new Event('input'))}
      const mode=i=>{el('mode').selectedIndex=i;el('mode').dispatchEvent(new Event('change'))}
      const next=()=>new Promise(requestAnimationFrame), read=()=>c.journey
      const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
      const wait=async expected=>{
        const end=performance.now()+8000
        while(read().status!==expected){
          check(!document.hidden && performance.now()<end,'waiting for '+expected)
          const {body,gap}=read()
          for(const [i,l] of body.legs.entries()) {
            check(l.reachable && Math.abs(distance(l.knee,body.hip)-.96)<1e-8 && Math.abs(distance(l.knee,l.foot)-.84)<1e-8,'bone')
            if(i!==body.swing) check(Math.abs(l.foot.x)>=gap/2,'unsupported')
          }
          await next()
        }
      }
      const eyes=(x,y)=>{
        const pixels=ctx.getImageData(x-42,y-60,84,120).data
        let mint=0
        for(let i=0;i<pixels.length;i+=4) if(pixels[i]>115 && pixels[i]<175 && pixels[i+1]>225 && pixels[i+2]>195) mint++
        return mint>35
      }
      async function run(){
        check(Math.abs(read().goal)<.1,'click target')
        mode(1)
        check(read().body.legs.every(l=>l.reachable),'initial support')
        const start=performance.now()
        for(let i=0;i<60;i++) change('x',-.3+i*.01)
        const elapsed=performance.now()-start
        change('left',-.3);change('right',.3);change('y',2.15)
        check(!read().body.legs[0].reachable && el('state').value.includes('Out of reach'),'stance miss')
        mode(0);change('energy',1);change('gap',1.2)
        check(eyes(260,220) && !eyes(940,200),'initial pixels')
        el('dock').click();await wait('blocked')
        check(read().feet.every(x=>x<=-.6) && el('state').value.includes('Blocked'),'unsafe crossing')
        const count=read().landed
        change('gap',1.6)
        check(read().gap===1.2,'removed support')
        change('gap',.5);await next();change('rise',.3)
        await wait('arrived')
        check(read().feet.every(x=>x===3.2) && read().landed>count && eyes(940,190) && !eyes(260,220),'landing pixels')
        el('home').click();await wait('walking');await next()
        el('dock').click();await wait('arrived')
        check(read().feet.every(x=>x===3.2) && read().facing===1,'reversal')
        c.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft'}))
        check(read().goal<3,'keyboard')
        el('reset').click();await next();await next()
        check(read().status==='resting' && read().landed===0 && !performance.getEntriesByType('resource').length,'reset or resources')
        return elapsed
      }
      run().then(done,e=>done(e.message))
    ''')
    if isinstance(result,str):
        raise ValueError('Journey check failed: '+result)
    print(name,version,'journey only: PASS, 60 stance redraw requests (ms)',timing(result,3000,'Redraw budget'))


def press(session: BrowserSession, name: str) -> None:
    capabilities = session.capabilities
    if not is_record(capabilities) or not isinstance(version := capabilities.get('browserVersion'), str):
        raise ValueError('Missing browser version')
    session.set_page_load_timeout(10)
    session.set_script_timeout(35)
    session.get((ROOT / 'build/press.html').as_uri())
    for width, height in [(1100,760),(780,510)]:
        session.set_window_size(width,height)
        fit = session.execute_async_script('''
          const done=arguments[0]
          requestAnimationFrame(()=>requestAnimationFrame(()=>{
            const r=document.querySelector('canvas').getBoundingClientRect(), root=document.documentElement
            done(root.scrollHeight<=innerHeight && root.scrollWidth<=innerWidth && r.height>=100 &&
              Math.abs(r.width/r.height-2)<.01 && document.querySelector('p').getBoundingClientRect().bottom<=innerHeight)
          }))
        ''')
        require(fit is True, 'Authored page did not fit')
    result = session.execute_async_script('''
      const done=arguments[0], c=document.querySelector('canvas'), el=id=>document.getElementById(id)
      const next=()=>new Promise(requestAnimationFrame), check=(ok,why)=>{if(!ok) throw new Error(why)}
      const wait=async(test)=>{
        const start=performance.now()
        while(!test()){
          if(performance.now()-start>11000) throw new Error(el('proof').value+' / '+el('state').value)
          await next()
        }
      }
      function build(n){ el('limit').value=n; el('print').click() }
      function inspect(limit,arrival){
        const {bytes,accepted}=c.edition
        const module=new WebAssembly.Module(bytes)
        check(accepted===limit && bytes.byteLength<4096 && !WebAssembly.Module.imports(module).length,'selection')
        const world=new WebAssembly.Instance(module).exports
        check(world.reset()===0n && world.advance(1)===-1n,'authority')
        const turns=[]
        for(let t=1;t<=180;t++){
          const word=world.advance(0)
          check(Number((word>>41n)&3n)===Number(t>=40 && t%20===0),'sound')
          if(word>>45n) turns.push(t)
          check(Number((word>>43n)&3n)===(t<40 ? 0 : t<arrival ? 1 : 3),'wrong journey')
        }
        check(turns.length===10 && turns[9]===arrival,'landings')
        return new Uint8Array(bytes).join()
      }
      async function run(){
        await wait(()=>c.edition?.count===1 && c.evening.turn>=2)
        const cold=c.edition.duration, original=inspect(641,170)
        for(const n of [-1,642,1.2,'']) {
          build(n)
          check(el('proof').value.includes('whole number') && c.edition.count===1,'invalid acceptance')
        }
        build(0)
        el('cancel').click()
        await next()
        check(c.edition.count===1 && el('proof').value==='Canceled','cancel')
        build(0)
        await wait(()=>c.edition.count===2)
        check(inspect(0,120)!==original,'selected old world')
        const recovered=c.edition.duration, times=[]
        let gap=0
        for(let i=0;i<12;i++){
          const start=performance.now()
          build(i%2===0?641:250)
          await next()
          gap=Math.max(gap,performance.now()-start)
          await wait(()=>c.edition.count===3+i)
          times.push(c.edition.duration)
        }
        check(c.edition.count===14 && inspect(250,140)!==original,'new behavior')
        await wait(()=>c.evening.current?.status===1)
        check(c.evening.current.duration===13,'first swing')
        el('shutter').click()
        el('detail').selectedIndex=1
        el('detail').dispatchEvent(new Event('change'))
        await wait(()=>c.evening.turn>=96)
        check(c.hidden && c.evening.current.duration===8 && !c.evening.notes,'closed and muted')
        el('shutter').click()
        await wait(()=>c.evening.turn>=141)
        await next()
        check(c.evening.current.feet.join()==='640,640' && c.evening.draws>0,'presented contacts')
        const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
        let blue=0
        for(let i=0;i<pixels.length;i+=4) if(pixels[i]===117 && pixels[i+1]===203 && pixels[i+2]===255) blue++
        check(blue>40,'scarf missing')
        build(641)
        await wait(()=>c.edition.count===15)
        check(inspect(641,170)===original,'undo')
        check(!performance.getEntriesByType('resource').some(e=>!e.name.startsWith('blob:')),'external request')
        return [cold,recovered,gap,...times]
      }
      run().then(done,e=>done(e.message))
    ''')
    if not isinstance(result,list) or len(result)!=15:
        raise ValueError('Offline compilation: '+str(result))
    times = [timing(v,5000,'build or frame wait exceeded 5 s') for v in result]
    print(name,version,'press PASS ms: cold, recovery, max next frame, warm min/median/max',
          times[:3],min(times[3:]),statistics.median(times[3:]),max(times[3:]),flush=True)


def place(session: BrowserSession, name: str) -> None:
    capabilities = session.capabilities
    if not is_record(capabilities) or not isinstance(version := capabilities.get('browserVersion'), str):
        raise ValueError('Missing browser version')
    session.set_page_load_timeout(10)
    session.set_script_timeout(18)
    session.get((ROOT / 'build/place-test.html').as_uri())
    for width, height in [(1100,760),(780,510)]:
        session.set_window_size(width,height)
        fit = session.execute_async_script('''
          const done=arguments[0]
          requestAnimationFrame(()=>requestAnimationFrame(()=>{
            const r=document.querySelector('canvas').getBoundingClientRect(), root=document.documentElement
            done(root.scrollHeight<=innerHeight && root.scrollWidth<=innerWidth && r.height>=100 &&
              Math.abs(r.width/r.height-2)<.01 && document.querySelector('p').getBoundingClientRect().bottom<=innerHeight)
          }))
        ''')
        require(fit is True, 'Authored page did not fit')
    result = session.execute_async_script('''
      const done=arguments[0], c=document.querySelector('canvas'), el=id=>document.getElementById(id)
      if(el('bridge') || !el('story').hidden || el('story').options.length!==1) return done('wrong controls')
      const start=performance.now()
      for(let i=0;i<6;i++) el('again').click()
      let startup=0, walking=false
      function frame(){
        const elapsed=performance.now()-start, s=c.evening
        if(!s || elapsed>14000 || el('state').value.includes('unavailable')) return done('startup or arrival')
        if(s.turn>=2 && !startup) startup=elapsed
        if(s.current?.status===1) walking=true
        if(s.turn<122) return requestAnimationFrame(frame)
        if(!walking || s.current.status!==3 || s.current.feet.join()!=='640,640') return done('wrong journey')
        const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data
        let blue=0
        for(let i=0;i<data.length;i+=4) if(data[i]===117 && data[i+1]===203 && data[i+2]===255) blue++
        done(blue>40 ? startup : 'missing blue scarf')
      }
      requestAnimationFrame(frame)
    ''')
    if isinstance(result,str):
        raise ValueError('Authored page: '+result)
    print(name,version,'place: PASS, six restarts through two turns (ms)',timing(result,5000,'Startup budget'))


def evening(session: BrowserSession, name: str) -> None:
    capabilities = session.capabilities
    if not is_record(capabilities) or not isinstance(version := capabilities.get('browserVersion'), str):
        raise ValueError('Missing browser version')
    session.set_page_load_timeout(10)
    session.set_script_timeout(65)
    session.get((ROOT / 'build/evening.html').as_uri())
    for width, height in [(830,560),(1100,760),(780,510)]:
        session.set_window_size(width,height)
        fit = session.execute_async_script('''
          const done=arguments[0]
          requestAnimationFrame(()=>requestAnimationFrame(()=>{
            const r=document.querySelector('canvas').getBoundingClientRect(), root=document.documentElement
            done(root.scrollHeight<=innerHeight && root.scrollWidth<=innerWidth && r.height>=100 && Math.abs(r.width/r.height-2)<.01 && document.querySelector('p').getBoundingClientRect().bottom<=innerHeight)
          }))
        ''')
        require(fit is True, 'Evening did not fit resized window')
    session.find_element('id','sound').click()
    result = session.execute_async_script('''
      const done=arguments[0], el=id=>document.getElementById(id), c=document.querySelector('canvas'), ctx=c.getContext('2d')
      const read=()=>c.evening, next=()=>new Promise(requestAnimationFrame), check=(v,s)=>{if(!v) throw new Error(s)}
      function select(name){el('story').value=name; el('story').dispatchEvent(new Event('change'))}
      async function wait(t){
        const end=performance.now()+14000
        while(read().turn<t){
          check(document.hidden===false && performance.now()<end && !el('state').value.includes('unavailable'),el('story').value+' at '+read().turn+': '+el('state').value)
          await next()
        }
        await next()
        return read()
      }
      function eyes(x){
        const data=ctx.getImageData(x-42,120,94,170).data
        let mint=0
        for(let i=0;i<data.length;i+=4) if(data[i]>115 && data[i]<175 && data[i+1]>225 && data[i+2]>195) mint++
        return mint>35
      }
      async function run(){
        check(c.evening,'no evening study')
        const WorkerClass=window.Worker
        try {
          window.Worker=class {constructor(){throw new Error('unavailable')}}
          el('again').click();check(el('state').value.includes('unavailable'),'failed startup not reported')
        } finally {window.Worker=WorkerClass}
        const start=performance.now()
        for(let i=0;i<6;i++)el('again').click()
        select('walk'); await wait(2)
        const startup=performance.now()-start
        check(eyes(261),'Nell missing at home')
        await wait(42);check(read().notes>0 && read().current.status===1,'first note or departure')
        el('shutter').click();const frames=read().draws, notes=read().notes
        await wait(121)
        check(c.hidden && read().draws===frames && read().notes===notes && read().current.status===3,'closed view')
        el('shutter').click();await next();await next()
        check(eyes(939) && read().current.feet.join()==='640,640' && read().notes===notes,'return to ledge')
        select('near');await wait(74)
        check(eyes(473) && read().current.feet.join()==='200,200' && read().notes>0,'bird destination')
        select('missed');await wait(43)
        check(read().notes>0 && read().current.status===0,'heard by visitor only')
        el('sound').click();check(el('sound').getAttribute('aria-pressed')==='false','mute')
        select('bank');await wait(82)
        check(!el('bridge').disabled && read().current.feet.join()==='260,260' && !read().notes,'wait on bank')
        el('bridge').click();el('bridge').click();await wait(148)
        check(read().current.status===3 && !read().current.wide && eyes(939),'narrow once and recover')
        el('detail').selectedIndex=1;el('detail').dispatchEvent(new Event('change'))
        select('cautious');await wait(124)
        check(read().current.status===1 && read().current.duration===13,'wary pace')
        await wait(172);check(read().current.status===3 && eyes(939),'simple view arrival')
        select('silent');await wait(44)
        check(read().current.status===0 && read().current.feet.join()==='0,0' && !read().notes,'quiet evening')
        check(!performance.getEntriesByType('resource').some(r=>r.name.startsWith('http')),'network activity')
        return startup
      }
      run().then(done,e=>done(e.message))
    ''')
    if isinstance(result,str):
        raise ValueError('Evening check failed: '+result)
    print(name,version,'evening: PASS, six restarts through two live turns (ms)',timing(result,5000,'Startup budget'))


def harbor(session: BrowserSession, name: str) -> None:
    capabilities = session.capabilities
    if not is_record(capabilities) or not isinstance(version := capabilities.get('browserVersion'), str):
        raise ValueError('Missing browser version')
    session.set_page_load_timeout(10)
    session.set_script_timeout(46)
    # Predict completed public occupations from the authored encounter. One
    # relay, the sky changes, a second bell and kite, then a second relay.
    for mode in ['harbor-test', 'harbor']:
        session.get((ROOT / ('build/'+mode+'.html')).as_uri())
        for width, height in [(1180,800),(540,830),(780,510)]:
            session.set_window_size(width,height)
            fits = session.execute_async_script("""
              const done=arguments[0]
              requestAnimationFrame(()=>requestAnimationFrame(()=>{
                const box=document.querySelector('canvas').getBoundingClientRect(), r=document.documentElement
                done(box.height>100 && Math.abs(box.width/box.height-94/54)<.01 &&
                  r.scrollHeight<=innerHeight && r.scrollWidth<=innerWidth &&
                  document.querySelector('footer').getBoundingClientRect().bottom<=innerHeight+1)
              }))
            """)
            require(fits is True, f'Harbor does not fit {width} × {height}')
        session.find_element('id','sound').click()
        result=session.execute_async_script("""
          const editor=arguments[0],done=arguments[1],el=id=>document.getElementById(id)
          const c=document.querySelector('canvas'),ctx=c.getContext('2d'), data=()=>c.harbor
          const next=()=>new Promise(requestAnimationFrame),check=(ok,msg)=>{if(!ok) throw new Error(msg)}
          const wait=async f=>{
            const start=performance.now()
            while (!f()) {
              if (performance.now()-start>20500) throw new Error('timeout '+el('signal').value)
              await next()
            }
          }
          const morning=[0,8,0,0,4,16,1,0,12,0], signals=[0,0,8,2,0,4,16,1,0,12,2]
          const jobs=['000000000000','000000000000','210101020000','210211020021','210211020021',
            '210221021021','110111111111','222222222222','222222222222','210121221222','210211221221']
          function validate(history,iva=false){
            check(history.length===11,'incomplete day')
            history.forEach(({signals:cue,people},i)=>{
              check(cue===signals[i],'signal '+i)
              let word=BigInt(people)
              const work=i===5 && iva?'110221021021':jobs[i]
              const home=[0,0,0,1,1,2,2,2,3,3,4,4]
              for (let j=0;j<12;j++,word>>=5n){
                const job=Number(work[j]), place=(j===1 && job===1)?1:home[j]
                check(Number(word&31n)===place+8*job,'occupation '+i+' '+j)
              }
              check(word===0n,'extra observation')
            })
          }
          function inspect(id){
            const {bytes,active}=c.edition
            check(active===id && bytes.byteLength<=16384,'wrong reading')
            const m=new WebAssembly.Module(bytes)
            check(!WebAssembly.Module.imports(m).length,'imports')
            check(WebAssembly.Module.exports(m).map(e=>e.name).sort().join()==='memory,reset,signals,snapshot,step,view','exports')
            const w=new WebAssembly.Instance(m).exports
            w.reset()
            const history=[{signals:w.signals(),people:w.snapshot()}]
            for (const cue of morning) history.push({signals:w.step(cue),people:w.snapshot()})
            validate(history,id===2)
            w.reset(); w.step(1); w.step(8)
            check(w.view(2)===(id===1?0:16),'promise not compiled')
            return new Uint8Array(bytes).join()
          }
          const color=(x,y)=>ctx.getImageData(1.5*x,1.5*y,1,1).data.slice(0,3).join()
          function select(i){
            const choice=el('edition')
            choice.selectedIndex=i
            choice.dispatchEvent(new Event('change'))
            el('build').click()
          }
          async function run(){
            await wait(()=>data()?.draws>0)
            const first=editor?c.edition.latency:0, initial=editor?inspect(0):null
            check(editor || !el('editor')&&!el('edit')&&!c.edition,'editor in visitor')
            const entry=data().arrival, draw=data().first_draw
            check(color(294,89)==='255,202,90','saffron awning')
            const before=color(722,58)
            el('vane').click()
            await next(); await next()
            check(data().copper && color(722,58)!==before,'vane did not turn')
            const tabs=el('places').children
            const landmarks=new Set(), cast=new Set()
            for (let i=0;i<5;i++) {
              tabs[i].click()
              await next()
              check(el('where').textContent===tabs[i].textContent,'destination')
              for (const person of el('cast').querySelectorAll('b')) cast.add(person.textContent)
              const marks=el('details').children
              check(marks.length===(i===3?3:4),'detail count')
              for (const mark of marks){
                mark.click()
                check(mark.getAttribute('aria-pressed')==='true','detail selection')
                landmarks.add(mark.textContent)
                await next()
              }
            }
            check(landmarks.size===19 && cast.size===12,'incomplete town')
            tabs[0].click()
            await wait(()=>data().first_event>0)
            const bell=data().first_event
            check(data().notes>0,'no bell scheduled')
            el('sound').click()
            el('detail').click()
            el('shutter').click()
            const start=data().turn
            await wait(()=>data().turn>start)
            check(c.hidden && el('cast').textContent==='' && el('sound').getAttribute('aria-pressed')==='false','closed and muted')
            el('shutter').click()
            await wait(()=>data().turn===10)
            validate(data().history)
            check(data().notes===1,'extra notes after mute')
            check(!performance.getEntriesByType('resource').some(e=>!e.name.startsWith('blob:')),'external request')
            const base=[entry,draw,bell]
            if (!editor) return base
            el('edit').click()
            select(3)
            check(el('proof').value.includes('new Legion build') && data().turn===10 && inspect(0)===initial,'unsupported choice')
            select(1); el('cancel').click()
            await next()
            check(c.edition.count===1 && el('proof').value.includes('Canceled') && data().turn===10,'cancel')
            select(1)
            await wait(()=>c.edition.count===2)
            check(inspect(1)!==initial,'old code')
            const recovery=c.edition.latency,times=[]
            let frame=0
            for (let i=0;i<12;i++){
              const start=performance.now()
              select(i%2?2:0)
              await next()
              frame=Math.max(frame,performance.now()-start)
              await wait(()=>c.edition.count===i+3)
              times.push(c.edition.latency)
            }
            check(inspect(2)!==initial,'second edit')
            el('edit').click()
            await wait(()=>data().edited>0)
            const changed=data().edited
            check(el('cast').textContent.includes('Brace the boxes'),'new work missing')
            el('edit').click()
            el('undo').click()
            await wait(()=>c.edition.count===15 && data().turn===0)
            check(inspect(0)===initial,'undo')
            el('again').click()
            await wait(()=>data().turn===1)
            check(data().history.length===2,'wrong restart')
            check(!performance.getEntriesByType('resource').some(e=>!e.name.startsWith('blob:')),'external build')
            return [...base,first,recovery,frame,changed,...times]
          }
          run().then(done,e=>done(e.message))
        """,mode=='harbor')
        if not isinstance(result,list) or len(result)!=(19 if mode=='harbor' else 3):
            raise ValueError(mode+' failed: '+str(result))
        times=[timing(x,12000 if i==6 else 5000,'Harbor latency budget') for i,x in enumerate(result)]
        print(name,version,mode,'PASS ms: reset, first draw, first event',times[:3],flush=True)
        if len(times)>3:
            print(name,'build ms: cold, recovery, max frame wait, edited work, warm min/median/max',
                  times[3:7],min(times[7:]),statistics.median(times[7:]),max(times[7:]),flush=True)


def matrix(case: Callable[[BrowserSession, str], None], *, safari_only: bool = False) -> None:
    failed: list[str] = []
    for name in (['Safari'] if safari_only else ['Chrome', 'Firefox', 'Safari']):
        try:
            fresh = name == 'Safari' and safari_guard('before') == 'closed'
            owner = ''
            try:
                with launch(name) as session:
                    if fresh:
                        owner = safari_guard('capture')
                        if not re.fullmatch(r'[0-9]+:[0-9]+[.][0-9]+', owner):
                            failed.append('Safari ownership unconfirmed')
                    case(session, name)
            finally:
                if name == 'Safari':
                    if fresh and re.fullmatch(r'[0-9]+:[0-9]+[.][0-9]+', owner):
                        state = safari_guard(owner)
                        print('Safari automation cleanup:', state)
                        if state != 'closed':
                            failed.append('Safari cleanup')
                    else:
                        print('Safari app left alone: prior launch or ownership unconfirmed')
        except (OSError, ValueError, WebDriverException) as error:
            failed.append(name)
            print(name, str(error) if isinstance(error, ValueError) else type(error).__name__)
            if name == 'Safari' and isinstance(error, WebDriverException):
                print('Check remote automation; quit Safari and leave it closed for SafariDriver.')
    if failed:
        raise SystemExit('Browser checks failed: ' + ', '.join(failed))


def main() -> None:
    if sys.argv[1:] in (['--harbor'], ['--harbor','--safari-only']):
        for build in (['bun','run','press'], ['bun','bin/harbor.ts','--test-visit'], ['bun','run','harbor']):
            _ = subprocess.run(build,cwd=ROOT,check=True,timeout=20)
        def port(session: BrowserSession, name: str) -> None:
            press(session,name)
            harbor(session,name)
        matrix(port, safari_only='--safari-only' in sys.argv)
        return
    if sys.argv[1:] in (['--press'],['--press-matrix'],['--press-matrix','--safari-only']):
        _ = subprocess.run(['bun','run','press'],cwd=ROOT,check=True,timeout=20)
        if sys.argv[1:]==['--press']:
            matrix(press)
            return
        _ = subprocess.run(['bun','bin/evening.ts','--test-place'],cwd=ROOT,check=True,timeout=20)
        _ = subprocess.run(['bun','run','evening'],cwd=ROOT,check=True,timeout=20)
        def related(session: BrowserSession, name: str) -> None:
            for case in (press,place,evening):
                case(session,name)
        matrix(related, safari_only='--safari-only' in sys.argv)
        return
    if sys.argv[1:]==['--place']:
        _ = subprocess.run(['bun','bin/evening.ts','--test-place'],cwd=ROOT,check=True,timeout=20)
        matrix(place)
        return
    for study, case in [('foot',foot),('somewhere',somewhere),('evening',evening)]:
        if '--'+study in sys.argv:
            if sys.argv[1:]!=['--'+study]:
                raise SystemExit(f'Run --{study} alone; it does not cover the other studies.')
            _ = subprocess.run(['bun','run',study],cwd=ROOT,check=True,timeout=20)
            matrix(case)
            return
    oracle = expected()
    prefix = '/' + secrets.token_hex(16) + '/'
    paths = {prefix + key: value for key, value in resources().items()}
    _ = subprocess.run(['bun', 'run', 'cavern'], cwd=ROOT, check=True, timeout=20)
    with ThreadingHTTPServer(('127.0.0.1', 0), handler(paths)) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            matrix(lambda session,name: verify(session,name,f'http://127.0.0.1:{server.server_port}{prefix}',oracle))
        finally:
            server.shutdown()
            thread.join()


if __name__ == '__main__':
    main()
