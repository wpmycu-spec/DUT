"""Generate the editable v015 project with Asakitan's two sibling skills.

Set ATELIER_HOME to the unpacked source. The original files are never edited.
Run from the DUT root with Python, NumPy and the Atelier drawing requirements.
"""
import argparse
import json
import os
from pathlib import Path
import re
import shutil
import struct
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[2]
CREDIT = 'Midolan Atelier · Copyright (c) 2026 Asakitan · SPDX-License-Identifier: LicenseRef-MITNC-1.1'


def prepare(src, dest, legacy):
    """Adapt the action API on a working copy, preserving every authored key."""
    dest.mkdir(exist_ok=True, parents=True)
    for item in ('anime-character-drawing', 'lowpoly-character'):
        shutil.copytree(src / item, dest / item, dirs_exist_ok=True,
                        ignore=shutil.ignore_patterns('__pycache__', '*.pyc'))
    shutil.copyfile(src / 'LICENSE', dest / 'LICENSE')
    m = dest / 'lowpoly-character/scripts/atelier'

    def change(file, edits):
        path = m / (file + '.py')
        content = path.read_text(encoding='utf8')
        for a, b in edits:
            if content.count(a) != 1:
                raise ValueError(f'Check the pinned Atelier version in {file} near {a}')
            content = content.replace(a, b)
        path.write_text(content, encoding='utf8')

    # The studio shots are rendered separately. Omit only the intermediate
    # stills after saving the base scene, never the palette or eye calibration.
    change('pigments', [('    lens.shot(folder,\'front\'', "    return\n    lens.shot(folder,'front'")])
    change('perform', [('    prepare_editors(scene,rig)', """    prepare_editors(scene,rig)
    bpy.data.texts.new('Midolan Atelier · LICENSE.txt').write(
        (Path(__file__).resolve().parents[3]/'LICENSE').read_text(encoding='utf8'))""")])
    if legacy:
        change('lens', [("'BLENDER_EEVEE'", "'BLENDER_EEVEE_NEXT'")])
        change('perform', [
            ("slot=action.slots.new(id_type='OBJECT',name=rig.name)", 'slot=None'),
            ("bag=action.layers.new('Performance').strips.new(type='KEYFRAME').channelbags.new(slot)", 'bag=action'),
            ('group_name=name', 'action_group=name'),
            ('strip.action_slot=slot', '# Legacy action belongs to the strip.'),
            ("export_sampling_interpolation_fallback='LINEAR',", ''),
        ])
        change('stance15', [('strip.action.layers[0].strips[0].channelbags[0]', 'strip.action')])
        change('cloth_rebake', [('slot=action.slots[0]', 'slot=None'),
                               ('action.layers[0].strips[0].channelbags[0]', 'action'),
                               ('strip.action_slot=slot', '# Legacy NLA strip.')])
    return m


def credit(path, license_text):
    raw = path.read_bytes()
    size, = struct.unpack_from('<I', raw, 12)
    doc = json.loads(raw[20:20 + size])
    doc['asset'].update(copyright=CREDIT, extras={'license': license_text})
    data = json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode()
    data += b' ' * (-len(data) % 4)
    body = struct.pack('<I4s', len(data), b'JSON') + data + raw[20 + size:]
    path.write_bytes(struct.pack('<4sII', b'glTF', 2, len(body) + 12) + body)


def run(out, home, blender):
    version = subprocess.check_output([blender, '--version'], text=True).splitlines()[0]
    print(version, flush=True)
    legacy = version.startswith('Blender 4.3.')
    if not legacy and not re.match(r'Blender 5\.1\.', version):
        raise RuntimeError('Use Blender 4.3.2 or the upstream Blender 5.1.2')
    m = prepare(home, out / 'atelier', legacy)
    sys.path.insert(0, str(out / 'atelier/anime-character-drawing/scripts/atelier'))
    from ruler_book15 import Costume
    doc = Costume().ticket()
    assert doc['cut15']['schema'] == 'midolan.motion/15'
    (out / 'board').mkdir(exist_ok=True)
    plan = out / 'board/midolan_plan.json'
    plan.write_text(json.dumps(doc, ensure_ascii=False, allow_nan=False, separators=(',', ':')) + '\n', encoding='utf8')
    dest = out / 'model'
    dest.mkdir(exist_ok=True)
    rest, rig = out / 'rest/atelier.blend', dest / 'midolan_v012.blend'
    scene, model = dest / 'midolan_v015.blend', dest / 'midolan_v015.glb'
    env = os.environ.copy()
    env.pop('PYTHONPATH', None)
    env['OPENBLAS_NUM_THREADS'] = '1'

    def execute(script, source, *args):
        subprocess.run([blender, '--factory-startup', '-b', *([source] if source else []),
                        '--python-exit-code', '1', '-P', m / (script + '.py'), '--', *args],
                       check=True, env=env)

    if not rest.exists():
        execute('sculpt', None, 'paint', rest.parent, '--size', '4096', '--plan', plan)
    if not rig.exists():
        execute('release', rest, 'deliver', dest, 'v012')
    if not scene.exists():
        execute('perform', rig, 'kinetic', plan, scene)
    if not model.exists():
        execute('perform', scene, 'export', model)
    credit(model, (home / 'LICENSE').read_text(encoding='utf8'))
    subprocess.run([sys.executable, '-B', m / 'motion_glb.py', model, '--out', dest / 'check.json'], check=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT / 'review/cg/midolan')
    parser.add_argument('--atelier', type=Path, default=os.environ.get('ATELIER_HOME'))
    parser.add_argument('--blender', default='blender')
    args = parser.parse_args()
    if args.atelier is None:
        parser.error('Supply --atelier or set ATELIER_HOME')
    run(args.out.resolve(), args.atelier.resolve(), args.blender)
