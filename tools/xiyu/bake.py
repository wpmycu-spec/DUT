"""Regenerate Xiyu using a local checkout of Asakitan's Midolan Atelier skills."""
import argparse
import os
from pathlib import Path
import shutil
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]


def bake(args):
    out = args.out.resolve()
    home = args.atelier.resolve()
    kit = home/'lowpoly-character'/'scripts'
    if not (kit/'lowpoly.py').is_file() or not (home/'anime-character-drawing'/'scripts'/'anatomy.py').is_file():
        raise SystemExit('Pass the directory containing both Midolan Atelier skills to --atelier.')
    out.mkdir(parents=True, exist_ok=True)
    env = dict(os.environ, ATELIER_HOME=str(home), OPENBLAS_NUM_THREADS='1')
    python = [sys.executable, '-B']
    subprocess.run([*python, HERE/'plan.py', out], env=env, check=True)
    # Blender must use its own Python ABI, including its copy of NumPy.
    blender_env = env.copy()
    blender_env.pop('PYTHONPATH', None)
    blender = [args.blender, '-b', '--factory-startup', '--disable-autoexec', '--python-exit-code', '1']
    subprocess.run([*blender, '-P', HERE/'model.py', '--', out, 'render' if args.render else 'export'],
                   env=blender_env, check=True)
    subprocess.run([*blender, out/'Xiyu.blend', '-P', kit/'verify.py', '--', '70000'],
                   env=blender_env, check=True)
    subprocess.run([*python, kit/'atelier'/'inspect_glb.py', out/'Xiyu.glb', '--out', out/'geometry.json'],
                   env=env, check=True)
    if args.install_model:
        shutil.copyfile(out/'Xiyu.glb', ROOT/'assets'/'xiyu.glb')


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--atelier', type=Path, default=os.getenv('ATELIER_HOME'), required=not os.getenv('ATELIER_HOME'))
    p.add_argument('--out', type=Path, default=ROOT/'review'/'xiyu')
    p.add_argument('--blender', default='blender')
    p.add_argument('--render', action='store_true', help='Also render the four landscape model views.')
    p.add_argument('--install-model', action='store_true', help='Replace the game asset after verification.')
    bake(p.parse_args())
