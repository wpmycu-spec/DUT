"""Run the local quality gates, in series, with isolated test processes.

python -B tools/check.py
python -B tools/check.py --browser
python -B tools/check.py --only render
python -B tools/check.py --only load
python -B tools/check.py --only deploy
"""
from __future__ import annotations
import argparse
import os
from pathlib import Path
import shlex
import shutil
import subprocess
import sys
import time

ROOT = Path(__file__).resolve().parent.parent
JOBS = {
    "unit": [
        "node detail.js", "node assembly.cjs", "node geometry_buffers.cjs", "node tree_well.cjs",
        "node axis_survey.cjs", "node academic_survey.cjs", "node library_survey.cjs", "node lake_survey.cjs",
        "node sports_survey.cjs", "node gate_survey.cjs", "node westhill_survey.cjs", "node east_survey.cjs",
        "node mingde_shops.cjs",
        "node library_facades.cjs", "node pitch_details.cjs", "node touch_pan.cjs", "node walk_programs.cjs", "node firstframe_clock.cjs",
        "node court_walks.cjs", "node main_hall.cjs", "node pavilion.cjs", "node library_walks.cjs", "node teaching_walks.cjs", "node gym_walks.cjs", "node stadium_walks.cjs", "node field_geometry.cjs", "node air_geometry.cjs", "node bridge_walk.cjs", "node sight.cjs", "node pacing.cjs", "node pointer.cjs", "node walk_music.cjs", "node cycling.cjs", "node jump.cjs", "node footprints.cjs", "node save_tabs.cjs", "node network_identity.cjs", "node network_recovery.cjs", "node weather_clock.cjs", "node rainbow.js", "node xishan.cjs",
        "node gate_passages.cjs", "node wayfinding.cjs", "node sign_packing.cjs", "node west_garden.cjs",
        "node bochuan_atrium.cjs", "node terrace.cjs", "node room_seating.cjs", "node lake_terraces.cjs", "node west_track.cjs",
        "node mingde_fronts.cjs", "node college_fronts.cjs", "node haiyu_depth.cjs",
        "node gate_detail.cjs", "node hd10_lake.cjs", "node lily_detail.cjs", "node hd10_plaza.cjs", "node fountain.cjs", "node hd10_secrets.cjs",
        "node research_walks.cjs", "node academic_curbs.cjs", "node road_paint.cjs", "node streets.cjs", "node terrain.cjs", "node building_types.cjs", "node block_relief.cjs", "node district_skyline.cjs", "node terraced_windows.cjs", "node vehicle_details.cjs", "node tube_traffic.cjs",
        "node gait.cjs", "node people.cjs", "node life_budget.cjs", "node crowd_pose.cjs", "node songbirds.cjs", "node student_details.cjs",
        "node people_perf.cjs --quick", "node hedges.cjs", "node hydrangeas.cjs",
        "node gentian.cjs", "node avatar_fit.cjs", "node avatar_motion.cjs", "node avatar_neck.cjs", "node avatar_arms.cjs", "node avatar_passes.cjs", "node peer_animation.cjs", "node cat_model.cjs", "node cat_shelters.cjs", "node cat_camera.cjs",
        "node campus_archive.cjs", "node campus_cache.cjs", "node campus_pose.cjs",
        "node campus_handlebar.cjs", "node graduation.cjs", "node midolan.cjs", "node midolan_peers.cjs",
        "node campus_life_motion.cjs", "node campus_rig_quality.cjs", "node avatar_locomotion_quality.cjs",
        "node avatar_hand_clearance.cjs", "node avatar_guest_visibility.cjs", "node guest_expression.cjs",
        "node glm_resource.cjs", "node glm_motion.cjs", "node gesture_lids.cjs",
        "node mobile_profiles.cjs", "node phone_clarity.cjs",
        "node season_canopy.cjs", "node district_planting.cjs", "node drive_apron.cjs", "node sprigs.cjs", "node streetlights.cjs", "node street_furniture.cjs", "node season_ground.cjs", "node season_hedges.cjs",
        "node field_residences.cjs", "node dorm_facades.cjs", "node entry_support.cjs", "node field_future.cjs",
        "bridgegame.py", "community_dorm.py", "community_study.py", "community_events.py",
        "network.py --roster", "network_privacy.py", "weather_admin.py", "network_blocks.py", "network_lines.py", "network_delivery.py", "network_world.py --extensions", "network_deploy.py",
        "network_guide.py", "network_sync.py", "network_transfer.py", "distribution.py",
    ],
    "browser": [
        "geometry.py --cpu --all --strict", "performance.py --strict --visibility", "resources_browser.py --touch --compare",
        "hd10_hud.py", "mobile_settings.py", "mobile_fullscreen.py", "character_camera.py", "campus_map_browser.py", "flight_keys_browser.py", "street_flight_browser.py",
        "hd10_bikes.py", "render_stability.py", "render_stability.py --desktop",
        "startup_browser.py", "launch_browser.py", "gate_story_browser.py", "winter_browser.py", "shader_batches.py", "sound_browser.py", "voice_browser.py", "tours_browser.py", "stability_browser.py", "landscape_browser.py", "phone_touch.py 320 568", "phone_touch.py 390 844 --safe 47 0 34 0",
        "phone_touch.py 740 360 --safe 0 44 21 44", "touch_update.py", "tabs_browser.py", "routes_browser.py --all --day", "endurance_browser.py --touch",
        "session_browser.py", "day_browser.py --touch", "letter_browser.py", "arrival_browser.py", "arrival_browser.py --full", "arrival_browser.py --interface",
        "semester_browser.py", "events_browser.py", "focus_browser.py", "room_variants.py --mobile",
        "bridge_web.py --campus", "dorm_browser.py", "dorm_reunion.py", "camera_browser.py", "framing_browser.py",
        "scenic_browser.py", "album_browser.py", "presence_tags.py",
        "network.py --browser", "network_saver.py --browser", "network_world.py --browser --extensions",
        "network_sync.py --browser", "network_transfer.py --game --browser",
        "network_https.py", "showcase_browser.py", "social_browser.py", "weather_admin.py --browser", "offline_browser.py",
    ],
    "render": [
        "coat_programs.py",
        "lighting_browser.py", "sky_light.py", "porch_light.py", "window_light.py", "lake_light.py", "lake_flock.py",
        "lens_browser.py", "road_material.py", "haiyu_browser.py", "hd10_west.py",
        "render_stability.py --webgl", "render_stability.py --webgl --desktop", "walk_stability.py",
        "shelter_weather.py", "dorm_stability.py", "winter_browser.py --webgl", "stability_browser.py --webgl", "session_browser.py --webgl", "day_browser.py --webgl", "arrival_browser.py --full --captures review/follow",
        "endurance_browser.py --webgl --touch --cycles 3",
        "performance.py --webgl --compare-boxes --compare-sight --compare-groves --quality 0 --width 768 --height 432 --views west,rainbow,lake,main,read",
        "performance.py --webgl --compare-sight --quality 1 --width 456 --height 258 --views gate --frames 1",
        "entry_hd.py 云游大工/云游大工.html --fine --view 1 --recover --width 1024 --height 624",
        "entry_hd.py 云游大工/云游大工.html --touch --quick --width 844 --height 390 --dpr 2",
        "release_browser.py --recover --touch", "release_browser.py --offline",
        "portrait_browser.py", "gentian_browser.py",
        "social_browser.py --webgl", "dorm_reunion.py --webgl", "camera_browser.py --webgl", "framing_browser.py --webgl",
    ],
    "deploy": ["hot_update.py", "ssh_release.py"],
    "load": [
        "network_world.py --load 120 --extensions --seconds 5",
        "network_traffic.py --clients 120 --html 云游大工/云游大工.html",
        "network_soak.py --clients 120 --cycles 3 --seconds 12 --compact --timings",
        "network_perf.py --clients 120",
    ],
}


def check(args):
    suites = args.only or (["unit", "browser"] if args.browser else ["unit"])
    if not shutil.which("node"):
        raise SystemExit("The test suite needs Node.js 18 or newer")
    if args.logs:
        args.logs.mkdir(exist_ok=True, parents=True)
    if not args.list:
        subprocess.run([sys.executable, "-B", "tools/build.py"], cwd=ROOT, check=True)
    failures = []
    n, start = 0, time.monotonic()
    for suite in suites:
        for entry in JOBS[suite]:
            parts = shlex.split(entry)
            if parts[0] == 'node':
                command = ['node', 'tests/' + parts[1], *parts[2:]]
            else:
                command = [sys.executable, '-B', '-X', 'utf8', '-u', 'tests/' + parts[0], *parts[1:]]
            if args.soft and parts[0] in ('gentian_browser.py', 'release_browser.py', 'performance.py', 'entry_hd.py', 'walk_stability.py'):
                command += ['--soft']
            if args.soft and parts[0] == 'coat_programs.py':
                command += ['--channel', 'soft']
            n += 1
            print(f'[{n:02}] {suite}   {entry}', flush=True)
            if args.list:
                continue
            log = args.logs / f'{n:02}-{parts[int(parts[0]=="node")]}.log' if args.logs else None
            began = time.monotonic()
            opts = dict(cwd=ROOT, stderr=subprocess.STDOUT, env={**os.environ, 'PYTHONUTF8': '1'})
            if log:
                with log.open('wb') as f:
                    proc = subprocess.run(command, stdout=f, **opts)
            else:
                proc = subprocess.run(command, **opts)
            result = 'PASS' if not proc.returncode else 'FAIL'
            print(f'     {result}  {time.monotonic()-began:.2f} s', flush=True)
            if proc.returncode:
                failures.append(entry)
                if log:
                    print(log.read_text(encoding='utf-8',errors='replace')[-1700:], flush=True)
                if args.fail_fast:
                    raise SystemExit(1)
    if failures:
        print('Failed checks', failures)
        raise SystemExit(1)
    if not args.list:
        print(f'All {n} commands completed in {time.monotonic()-start:.1f} s')


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    choice = parser.add_mutually_exclusive_group()
    choice.add_argument("--browser", action="store_true", help="unit and browser suites")
    choice.add_argument("--only", action="append", choices=JOBS, help="specific suites, in order")
    parser.add_argument("--list", action="store_true")
    parser.add_argument("--fail-fast", action="store_true")
    parser.add_argument("--soft", action="store_true", help="force software GL for readback and release tests")
    parser.add_argument("--logs", type=Path, help="optional directory for one log per command")
    check(parser.parse_args())
