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


class BrowserSession(Protocol):
    """Only the WebDriver calls we use; script results need runtime checks."""

    @property
    def capabilities(self) -> object: ...
    def set_page_load_timeout(self, time_to_wait: float, /) -> None: ...
    def set_script_timeout(self, time_to_wait: float, /) -> None: ...
    def get(self, url: str, /) -> None: ...
    def set_window_size(self, width: int, height: int, /) -> None: ...
    def find_element(self, by: str, value: str, /) -> WebElement: ...
    def execute_async_script(self, script: str, /) -> object: ...
    def execute_script(self, script: str, /) -> object: ...


def offline_cavern(session: BrowserSession) -> None:
    session.get((ROOT / 'build/cavern.html').as_uri())
    for path in ('-2.2', '-1.9'):
        if path == '-1.9':
            session.find_element('id', 'forward').click()
        ready: object = session.execute_async_script('''
          const done = arguments[0], limit = performance.now() + 12000
          function check() {
            if (performance.now() > limit) return done(false)
            if (document.getElementById('status').textContent.includes('path POSITION'))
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


def verify(session: BrowserSession, name: str, url: str, oracle: list[list[list[int]]]) -> None:
    capabilities = session.capabilities
    if not is_record(capabilities) or not isinstance(version := capabilities.get('browserVersion'), str):
        raise ValueError('Missing browser version')
    print(name, version, flush=True)
    session.set_page_load_timeout(20)
    session.set_script_timeout(60)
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
      const until = performance.now() + 12000
      function wait(test,next) {
        if (performance.now() > until) return done(false)
        if (!test()) return requestAnimationFrame(() => wait(test,next))
        next()
      }
      const report = () => el('status').textContent
      wait(() => report().includes('path -2.2'), () => {
        el('forward').click()
        wait(() => report().includes('path -1.9'), () => {
          if (!report().includes('0 rebuilt')) return done(false)
          el('inspect').click()
          wait(() => el('counts').textContent.includes('visible of'), () => {
            const old = el('counts').textContent
            el('next').click()
            if (old === el('counts').textContent || document.documentElement.scrollHeight > innerHeight) return done(false)
            el('detail').value = '6'
            el('detail').dispatchEvent(new Event('change'))
            wait(() => report().includes('4 rebuilt'), () => {
              if (el('counts').textContent) return done(false)
              el('inspect').click()
              el('home').click()
              wait(() => report().includes('path -2.2') && !el('inspect').disabled,
                () => done(!el('counts').textContent && el('detail').value === '18'))
            })
          })
        })
      })
    ''')
    require(walked is True, 'Cavern controls failed')
    flight: object = session.execute_async_script('''
      const done = arguments[0], el = id => document.getElementById(id)
      el('mode').selectedIndex = 1
      el('mode').dispatchEvent(new Event('change'))
      const keys = ['w','d','e','ArrowUp']
      for (const key of keys) el('cave').dispatchEvent(new KeyboardEvent('keydown',{key}))
      const until = performance.now()+5000
      function moved() {
        if (performance.now() > until) return done(false)
        if (el('status').textContent.includes('path -2.2')) return requestAnimationFrame(moved)
        for (const key of keys) el('cave').dispatchEvent(new KeyboardEvent('keyup',{key}))
        el('home').click()
        done(el('mode').selectedIndex === 0 && document.documentElement.scrollHeight <= innerHeight)
      }
      requestAnimationFrame(moved)
    ''')
    require(flight is True, 'Free camera or keyboard failed')
    session.set_window_size(1200, 860)
    offline_cavern(session)
    print(f'PASS: 16 records, 9 compute + draw checks; median {statistics.median(samples):.2f} ms,',
          f'max {max(samples):.2f} ms', flush=True)


def main() -> None:
    oracle = expected()
    prefix = '/' + secrets.token_hex(16) + '/'
    paths = {prefix + key: value for key, value in resources().items()}
    _ = subprocess.run(['bun', 'run', 'cavern'], cwd=ROOT, check=True, timeout=20)
    failed: list[str] = []
    with ThreadingHTTPServer(('127.0.0.1', 0), handler(paths)) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            for name in ['Chrome', 'Firefox', 'Safari']:
                try:
                    with launch(name) as session:
                        verify(session, name, f'http://127.0.0.1:{server.server_port}{prefix}', oracle)
                except (OSError, ValueError, WebDriverException) as error:
                    failed.append(name)
                    print(name, str(error) if isinstance(error, ValueError) else type(error).__name__)
                    if name == 'Safari' and isinstance(error, WebDriverException):
                        print('Check remote automation; quit Safari and leave it closed for SafariDriver.')
        finally:
            server.shutdown()
            thread.join()
    if failed:
        raise SystemExit('Browser checks failed: ' + ', '.join(failed))


if __name__ == '__main__':
    main()
