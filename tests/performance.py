"""Measure repeatable positions in a local, temporary inspector.

Default mode counts static geometry and checks budgets without painting.
--webgl measures the real renderer, including animated NPCs, after one warmup
per view. A synchronous read serializes the pipeline and must not be reported
as actual play FPS. For that use 画面 → 本机流畅度实测 inside the release.
"""
import argparse
import hashlib
import json
from pathlib import Path
import statistics
import sys
from tempfile import TemporaryDirectory

import geometry
from playwright.sync_api import sync_playwright

view = geometry.view
root = geometry.ROOT


def instrument(path, gl, reference_trees=False):
    geometry.instrument(path, not gl)
    html = path.read_text(encoding='utf-8')
    needle = 'window.onload=()=>initWorld'
    assert html.count(needle) == 1 and html.count('staticItem(mesh,o.lod);') == 1
    hook = (root / 'tests' / 'performance.js').read_text(encoding='utf-8')
    hook += '\n' + (root / 'tests' / 'visibility.js').read_text(encoding='utf-8')
    html = html.replace(needle, hook + '\n' + needle)
    html = html.replace('staticItem(mesh,o.lod);',
                        'mesh.userData.probeKind=o.kind;staticItem(mesh,o.lod);')
    if reference_trees:
        start = 'function grovePoint(bucket,i,x,y,z){'
        end = 'const mesh=new T.Mesh(geo,canopyMaterial);'
        assert html.count(start) == html.count(end) == 1
        html = html.replace(start, start + """
            const raw=bucket.reference??=new Float32Array(bucket.p.length);
            raw[i]=x;raw[i+1]=y;raw[i+2]=z;""")
        html = html.replace(end, end + """
            mesh.userData.reference=new T.BufferAttribute(b.reference,3);""")
    path.write_bytes(html.encode('utf-8'))
    return hashlib.sha256(path.read_bytes()).hexdigest()


def run(config, file):
    digest = instrument(file, config.webgl, config.compare_groves)
    data = {'build': digest, 'width': config.width, 'height': config.height,
            'mode': 'WebGL readback' if config.webgl else 'static only',
            'time': config.period, 'season': config.season, 'sampling': []}
    with sync_playwright() as pw:
        browser = view.launch(pw, 'soft' if config.soft or not config.webgl else 'native', config.show)
        server, url = view.local_preview(file)
        errors = []
        try:
            page = browser.new_page(viewport={'width': config.width, 'height': config.height})
            page.on('console', lambda m: errors.append(m.text[:1450]) if m.type == 'error' else None)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.route('**/*', lambda r: r.continue_() if r.request.url == url else r.abort())
            if config.no_msaa:
                # Exercise the application's own AA preference in this isolated
                # profile, leaving the visibility and image assertions unchanged.
                page.add_init_script('''try{
                    localStorage.setItem("dut.lingshui.device.1",JSON.stringify({aa:false}))
                }catch(e){}''')
            page.goto(url, timeout=120000)
            page.wait_for_function("window.ready || window.error", timeout=240000)
            if page.evaluate("window.error"):
                raise RuntimeError(page.evaluate("window.error"))
            data['scene'] = page.evaluate('campusProfile.stats()')
            data['chromium'] = browser.version
            print('Scene', data['scene'], flush=True)
            if config.visibility:
                data['visibility'] = page.evaluate('inspectVisibility()')
                print('PASS independent culling checks', data['visibility'], flush=True)
                data['mirrors'] = page.evaluate('inspectMirrors()')
                print('PASS mirror visibility', data['mirrors'], flush=True)
                data['light'] = page.evaluate('inspectDaylight()')
                print('PASS sun and cloud lighting', data['light'], flush=True)
                data['lamps'] = page.evaluate('inspectLamps()')
                print('PASS nearby lamp selection', data['lamps'], flush=True)
                data["glows"] = page.evaluate("inspectGlows()")
                print("PASS glow bounds", data["glows"], flush=True)
                data['shore'] = page.evaluate('inspectShore()')
                print('PASS shore reflections', data['shore'], flush=True)
                data['ground'] = page.evaluate('inspectGroundCache()')
                print('PASS local ground updates', data['ground'], flush=True)
            if config.webgl:
                data['driver'] = page.evaluate('campusProfile.initGL()')
                data['driver']['antialias'] = page.evaluate("view.getContext('webgl2').getContextAttributes().antialias")
                if config.no_msaa:
                    assert not data['driver']['antialias']
                print(data['driver'], flush=True)
            for tier in config.quality.split(','):
                assert tier in ('0', '1', '2', 'eco')
                for key in config.views.split(','):
                    args = [key, 0 if tier == 'eco' else int(tier), config.period, config.season, tier == 'eco']
                    page.evaluate('a=>campusProfile.place(...a)', args)
                    budget = page.evaluate('campusProfile.measureCPU()')
                    row = {'view': key, 'tier': tier, 'static': budget}
                    data['sampling'].append(row)
                    print(f"{tier:<3} {key:10} static  {budget['tri']:8} triangles"
                          f"  {budget['calls']:5} calls, distance {budget['fitMs']:5.2f} ms still"
                          f" / {budget['moveMs']:4.2f} ms moving, sight {budget['sightMs']:4.2f} ms still"
                          f" / {budget['turnMs']:4.2f} ms turning"
                          f", before {budget['uncut']}", flush=True)
                    assert budget['tri'] > 150 and budget['calls'] > 2
                    if config.strict and tier in ('0', 'eco') and config.width / config.height <= 1.78:
                        # Regression ceilings only for the default cameras. No device FPS promises.
                        assert budget['uncut']['tri'] < (1150000 if key == 'bird' else 890000), row
                        assert budget['uncut']['calls'] < (870 if key == 'bird' else 620), row
                    if config.webgl:
                        row['first'] = page.evaluate('campusProfile.draw(true)')
                        if errors:
                            raise RuntimeError(errors)
                        frames = [page.evaluate('campusProfile.draw()') for _ in range(config.frames)]
                        row['frames'] = frames
                        row['medianMs'] = statistics.median(f['completeMs'] for f in frames)
                        row['maxMain'] = {k: max(f['passes'][-1][k] for f in frames) for k in ('tri', 'calls')}
                        if config.compare_sight:
                            diff = row['sightCheck'] = page.evaluate('campusProfile.compareSight()')
                            print('    Screen culling vs full view', diff, flush=True)
                            assert diff['optimized'] <= diff['reference'] and diff['savedCalls'] >= 0, diff
                            assert not diff['diff'] and not diff['peak'], diff
                        if config.compare_groves:
                            diff = row['foliageCheck'] = page.evaluate('campusProfile.compareGroves()')
                            print('    Grove patches vs uncompressed', diff, flush=True)
                            assert diff['coordinates'] > 4000000 and diff['peakWorldMM'] < 1.1
                            assert diff['noticeable'] < .003 * diff['pixels'] and diff['mae'] < .26, diff
                        if config.compare_boxes:
                            diff = row['boxCheck'] = page.evaluate('campusProfile.compareBoxes()')
                            print('    Paired faces vs full solids', diff, flush=True)
                            assert diff['optimized'] < diff['reference']
                            assert diff['noticeable'] <= .002 * diff['pixels'] and diff['mae'] < .2, diff
                        assert row['maxMain']['tri'] >= budget['tri'] * .92, row
                        print(f"    All main geometry {row['maxMain']}, "
                              f"median synchronized readback {row['medianMs']:.2f} ms", flush=True)
                    if errors:
                        raise RuntimeError(errors)
                    if config.json:
                        config.json.parent.mkdir(exist_ok=True, parents=True)
                        config.json.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding='utf-8')
            assert not errors, errors
        finally:
            browser.close()
            server.shutdown()
            server.server_close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--width', type=int, default=960)
    parser.add_argument('--height', type=int, default=540)
    parser.add_argument('--views', default='west,main,lake,road,rainbow,hill,gym,bird,bc,five,lab,read')
    parser.add_argument('--quality', default='0,1,2,eco')
    parser.add_argument('--period', type=int, choices=range(4), default=0)
    parser.add_argument('--season', type=int, choices=range(4), default=1)
    parser.add_argument('--webgl', action='store_true')
    parser.add_argument('--no-msaa',action='store_true',help='Use the real non-MSAA device preference in the isolated page')
    parser.add_argument('--visibility', action='store_true', help='Validate static visibility across camera, quality, season and mirror changes')
    parser.add_argument('--strict', action='store_true')
    parser.add_argument('--compare-sight', action='store_true', help='Check exact RGBA against unfiltered static batches')
    parser.add_argument('--compare-groves', action='store_true', help='Compare leaf positions and rendered pixels with Float32')
    parser.add_argument('--compare-boxes', action='store_true', help='Compare camera-facing and closed boxes under --webgl')
    parser.add_argument('--show', action='store_true')
    parser.add_argument('--soft', action='store_true')
    parser.add_argument('--frames', type=int, default=3)
    parser.add_argument('--json', type=Path)
    opts = parser.parse_args()
    if (opts.compare_boxes or opts.compare_sight or opts.compare_groves) and not opts.webgl:
        parser.error('Frame comparisons require --webgl')
    if opts.frames < 1 or min(opts.width, opts.height) < 64:
        parser.error('Need at least one measured frame and 64 pixels per side')
    with TemporaryDirectory(prefix='dut-perf-') as tmp:
        run(opts, Path(tmp) / 'profile.html')
