"""Exercise the update receiver locally, without a real key or outbound connection.

The simulated origin is only a Host header. The subprocess listens on 127.0.0.1.
Run in Linux with Python 3.10+, OpenSSH tools and aiohttp installed.
"""
import argparse
import base64
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import shlex
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from zipfile import ZipFile

ROOT=Path(__file__).resolve().parents[1]
sys.path[:0]=[str(ROOT/'deploy'),str(ROOT/'tools')]
import build
import ssh_update as client


def run(folder,old,new,source):
    # Same public-address syntax as the production gateway, no requests to it.
    authority='8.8.4.4'
    example='https://'+authority
    app,data,stage=(folder/d for d in ('game files','private data','deploy'))
    for path in (app,data,stage):
        path.mkdir(mode=0o700)
    for name in ('room.py','offline.py','social.py'):
        shutil.copyfile(source/'tools'/name,app/name)
    shutil.copytree(source/'assets/offline',app/'assets/offline')
    for name in ('one_world.py','world-feed.js'):
        shutil.copyfile(source/'deploy'/name,app/name)
    live=app/client.PAGE
    shutil.copyfile(old,live)
    shutil.copyfile(new,stage/client.PAGE)
    shutil.copyfile(ROOT/'deploy/ssh_update.py',stage/'ssh_update.py')
    (stage/'private-key-not-for-payload').write_text('not uploaded')
    shutil.copyfile(ROOT/'deploy'/client.TOOL,stage/client.TOOL)
    raw=b'test-public-ed25519-record'
    line=authority+' ssh-ed25519 '+base64.b64encode(raw).decode()
    fingerprint='SHA256:'+base64.b64encode(sha256(raw).digest()).decode().rstrip('=')
    assert client.host_record(authority,fingerprint,line)==line+'\n'
    try:
        client.host_record(authority,'SHA256:'+'b'*43,line)
        raise AssertionError('unexpected server key accepted')
    except ValueError:
        pass
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0))
        port=sock.getsockname()[1]
    # The gateway normalizes HTTPS, its default port, and a trailing slash.
    cmd=[sys.executable,'-B','one_world.py','--origin',example.upper()+':443/','--port',str(port),'--data','../private data']
    process=subprocess.Popen(cmd,cwd=app,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
    try:
        link=data/'link.txt'
        deadline=time.monotonic()+65
        while not link.is_file():
            assert process.poll() is None, 'loopback gateway failed to start'
            assert time.monotonic()<deadline,'loopback gateway did not start'
            time.sleep(.05)
        raw_link=link.read_bytes().strip()
        digest=lambda path:sha256(path.read_bytes()).hexdigest()
        meta={'host':authority,'user':'testacct','fingerprint':fingerprint,
              'invite_sha256':sha256(raw_link).hexdigest(),'old_sha256':digest(old),'new_sha256':digest(new),
              'tool_sha256':digest(stage/client.TOOL)}
        (stage/'site.json').write_text(json.dumps(meta))
        assert client.load_site(stage)==meta
        assert meta['new_sha256']!=meta['old_sha256']
        try:
            client.make_payload(stage,{**meta,'new_sha256':'0'*64},'publish')
            raise AssertionError('corrupt local candidate accepted')
        except ValueError:
            pass
        pin=data/'pinned-invite.txt'
        def request(action,extra=None,ok=True,truncate=False):
            spec={**meta,**(extra or {})}
            packet=client.make_payload(stage,meta,action)
            with ZipFile(BytesIO(packet)) as files:
                assert files.namelist()==[client.TOOL]+([client.PAGE] if action=='publish' else [])
            cmd=shlex.split(client.remote_command(spec,action,packet))
            assert cmd[:5]==['sudo','-n','python3','-I','-B']
            assert raw_link not in packet and raw_link.decode() not in str(cmd)
            # Invoke exactly the receiver that runs following SSH identity
            # checks. The controlled test server needs neither SSH nor sudo.
            result=subprocess.run([sys.executable,*cmd[3:]],input=packet[:-1] if truncate else packet,
                                  capture_output=True,timeout=80)
            assert raw_link not in result.stdout+result.stderr
            assert raw_link.rsplit(b'/',1)[1] not in result.stdout+result.stderr
            assert (result.returncode==0)==ok,(action,result.returncode,result.stderr[:280])
            if ok:
                return json.loads(result.stdout)
        for action in ('verify','check'):
            test=subprocess.run([sys.executable,'-B',str(stage/'ssh_update.py'),'--on-server',action],
                                 timeout=80,capture_output=True)
            assert test.returncode==0 and raw_link not in test.stdout+test.stderr, test.returncode
        before=request('check')
        assert before['sha256']==meta['old_sha256'] and not pin.exists()
        request('publish',{'invite_sha256':'0'*64},False)
        request('publish',{'old_sha256':'0'*64},False)
        request('publish',ok=False,truncate=True)
        assert digest(live)==meta['old_sha256'] and not pin.exists()
        print('PASS key mismatch, check only, packet allowlist, wrong invite, stale baseline, truncated upload',flush=True)
        assert request('publish')['sha256']==meta['new_sha256']
        assert request('check')['pinned'] and link.read_bytes().strip()==pin.read_bytes().strip()==raw_link
        request('rollback',{'new_sha256':'0'*64},False)
        request('rollback',{'old_sha256':'0'*64},False)
        assert digest(live)==meta['new_sha256']
        assert request('rollback')['sha256']==meta['old_sha256']
        assert digest(live)==meta['old_sha256'] and pin.read_bytes().strip()==raw_link
        assert process.poll() is None
        print('PASS loopback running gateway, checked native publish, pinned invite, exact version rollback, same process')
    finally:
        process.terminate()
        try:
            process.wait(12)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
        process.stderr.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',type=Path)
    parser.add_argument('--candidate',type=Path)
    parser.add_argument('--gateway',type=Path,default=ROOT)
    args=parser.parse_args()
    with tempfile.TemporaryDirectory() as tmp:
        folder=Path(tmp)
        base=args.base or build.build(dest=folder/'baseline.html')
        candidate=args.candidate or folder/'candidate.html'
        if not args.candidate:
            candidate.write_bytes(base.read_bytes().replace(b'</title>',b' (test)</title>',1))
        run(folder,base,candidate,args.gateway)
