"""Run a checked, fixed-world update from a trusted computer with OpenSSH.

Keep site.json and the deployment key outside the Git checkout. The key stays
on this computer. Only the release tool and, for a publish, the HTML travel.
"""
import argparse
from base64 import b64decode, b64encode
from hashlib import sha256
from io import BytesIO
from ipaddress import ip_address
import json
import os
from pathlib import Path
import re
import shlex
import subprocess
import sys
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZIP_DEFLATED


HERE = Path(__file__).resolve().parent
PAGE = '云游大工.html'
TOOL = 'hot_update.py'
MAX_FILE = 96 * 1024**2
ACTIONS = ('verify', 'check', 'publish', 'rollback')


def insist(ok, message):
    if not ok:
        raise ValueError(message)


def load_site(root):
    site = json.loads((root/'site.json').read_text(encoding='utf-8'))
    insist(ip_address(site['host']).version == 4, '服务器地址格式不正确')
    insist(re.fullmatch(r'[a-z][a-z0-9_-]{0,30}',site['user']), '部署用户名格式不正确')
    insist(re.fullmatch(r'SHA256:[a-zA-Z0-9/+]{43}', site['fingerprint']), '主机指纹格式不正确')
    for k in ('invite_sha256','tool_sha256','old_sha256','new_sha256'):
        insist(re.fullmatch('[0-9a-f]{64}',site[k]),'发布清单中的摘要不完整')
    return site


def make_payload(root, site, action):
    """Exclude credentials, SSH settings, the site file and unrelated files."""
    bundle = BytesIO()
    with ZipFile(bundle,'w',compression=ZIP_DEFLATED,compresslevel=3) as z:
        for name, field, limit in ((TOOL,'tool_sha256',192*1024),(PAGE,'new_sha256',MAX_FILE)):
            path = root/name
            insist(path.is_file() and not path.is_symlink() and 0<path.stat().st_size<=limit,
                   '请先完整解压发布包')
            data = path.read_bytes()
            insist(sha256(data).hexdigest()==site[field], '发布包校验失败，未连接服务器')
            if name==TOOL or action=='publish':
                z.writestr(name,data)
    return bundle.getvalue()


def host_record(address, expected, records):
    for record in records.splitlines():
        fields = record.split()
        if len(fields)!=3 or fields[:2]!=[address, 'ssh-ed25519']:
            continue
        raw = b64decode(fields[2],validate=True)
        actual = 'SHA256:'+b64encode(sha256(raw).digest()).decode('ascii').rstrip('=')
        if actual==expected:
            return record+'\n'
    raise ValueError('无法验证指定的 ED25519 主机指纹，未尝试登录')


def remote_command(site, action, payload):
    insist(action in ('check','publish','rollback'), '未选择发布操作')
    stamp = sha256(payload).hexdigest()
    # Use only the reviewed, bundled tool. No executable, import path,
    # configuration script or shell fragment is taken from the game server.
    command = ['sudo','-n','python3','-I','-B','-c',RECEIVE,stamp,action,
               'https://'+site['host'],site['invite_sha256'],site['old_sha256'],site['new_sha256']]
    return shlex.join(command)


# This short receiver runs in an isolated interpreter on the authorized host.
# Identify the one active fixed gateway for this origin, never a temporary
# tunnel or a second deployment. Resolve flags relative to the service cwd.
RECEIVE = r'''
import argparse
from hashlib import sha256
from io import BytesIO
import os
from pathlib import Path
import subprocess, sys, tempfile, zipfile
os.umask(0o077)
stamp,action,origin,invite,old,new=sys.argv[1:]
def require(ok,why):
    if not ok: sys.exit(why)
def gateway():
    parser = argparse.ArgumentParser(add_help=False,allow_abbrev=False)
    parser.add_argument('--origin')
    parser.add_argument('--data')
    parser.add_argument('--port',type=int,default=19490)
    parser.add_argument('--temporary',action='store_true')
    matches=set()
    for proc in Path('/proc').iterdir():
        if not proc.name.isdigit(): continue
        try:
            if not proc.joinpath('comm').read_text().startswith(('python','one_world')): continue
            args = [os.fsdecode(v) for v in proc.joinpath('cmdline').read_bytes().split(b'\0') if v]
            indices = [i for i,v in enumerate(args) if Path(v).name=='one_world.py']
            if len(indices)!=1: continue
            i=indices[0]
            options=parser.parse_args(args[i+1:])
            canonical={origin,origin+'/',origin+':443',origin+':443/'}
            if not options.data or options.temporary or (options.origin or '').lower() not in canonical: continue
            cwd=proc.joinpath('cwd').resolve(strict=True)
            app=(cwd/args[i]).resolve(strict=True).parent
            data=(cwd/options.data).resolve(strict=True)
            matches.add((app,data,options.port))
        except (OSError,UnicodeError,ValueError,SystemExit):
            continue
    require(len(matches)==1,'未找到唯一匹配的运行中网关，未改动任何页面。请按部署说明核实实际目录和端口。')
    return matches.pop()
def main():
    require(action in ('check','publish','rollback'),'请求无效')
    packet=sys.stdin.buffer.read(98*1024**2)
    require(sha256(packet).hexdigest()==stamp,'传输校验失败')
    app,data,port=gateway()
    with tempfile.TemporaryDirectory(prefix='dut-') as td, zipfile.ZipFile(BytesIO(packet)) as z:
        page='云游大工.html'
        files=['hot_update.py']+([page] if action=='publish' else [])
        require(z.namelist()==files,'发布包内容不符')
        for name in files:
            require(z.getinfo(name).file_size<=96*1024**2,'文件过大')
            Path(td,name).write_bytes(z.read(name))
        base=[sys.executable,'-I','-B',str(Path(td,files[0])),'--app',str(app),'--data',str(data),
              '--port',str(port),'--invite-sha256',invite]
        params=[action]
        if action=='publish': params += [str(Path(td,page)),'--from-sha256',old,'--sha256',new]
        if action=='rollback': params += ['--from-sha256',new,'--to-sha256',old]
        raise SystemExit(subprocess.run(base+params,cwd=td).returncode)
try:
    main()
except Exception as exc:
    sys.exit('发布接收失败 ('+type(exc).__name__+')，请重新核对网关。')
'''


def send(site, action, payload, key):
    # Use a temporary per-run host file to leave shared OpenSSH settings alone.
    insist(key.is_file(), '找不到部署私钥，请用 --key 指定本机文件')
    if os.name=='posix':
        insist(not key.stat().st_mode&0o077, '请先将本机部署私钥权限设为 600')
    ip=site['host']
    scan=subprocess.run(['ssh-keyscan','-T','10','-4','-p','22','-t','ed25519',ip],
                        capture_output=True,text=True,timeout=20)
    line=host_record(ip,site['fingerprint'],scan.stdout)
    with TemporaryDirectory(prefix='dut-host-') as td:
        known=Path(td)/'known_hosts'
        known.write_text(line,encoding='ascii')
        if os.name=='posix':
            known.chmod(0o600)
        ssh=['ssh','-T','-F','none','-p','22','-i',str(key.resolve()),
             '-o','StrictHostKeyChecking=yes','-o','HostKeyAlgorithms=ssh-ed25519',
             '-o','ForwardAgent=no','-o','ClearAllForwardings=yes',
             '-o','IdentitiesOnly=yes','-o','BatchMode=yes','-o','ConnectTimeout=12',
             '-o','UpdateHostKeys=no','-o','GlobalKnownHostsFile=none',
             '-o','UserKnownHostsFile="'+known.as_posix()+'"',site['user']+'@'+ip]
        for cmd,want in [('whoami',site['user']),('sudo -n whoami','root')]:
            res=subprocess.run(ssh+[cmd],capture_output=True,timeout=25)
            insist(res.returncode==0 and res.stdout.strip()==want.encode(),'登录或 sudo 身份核验未通过')
            print(want,flush=True)
        res=subprocess.run(ssh+[remote_command(site,action,payload)],input=payload,
                           stdout=subprocess.PIPE,timeout=300)
        report(res,site,action)


def report(res,site,action):
    insist(res.returncode==0, '操作未通过完整验收。请先运行 check 确认当前版本。')
    result=json.loads(res.stdout)
    if action!='check':
        want=site['old_sha256' if action=='rollback' else 'new_sha256']
        insist(result['sha256']==want and result['pinned'], '未确认预期页面与固定邀请，请复核。')
    print('邀请和页面校验通过。当前 HTML SHA-256',result['sha256'])
    print('固定邀请已启用。' if result['pinned'] else '此次检查没有修改固定邀请。')


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('action',choices=ACTIONS,nargs='?',default='verify')
    parser.add_argument('--key',type=Path,default=Path.home()/'.ssh'/'dut_deploy_ed25519')
    parser.add_argument('--on-server',action='store_true',
                        help='Run directly in the existing Linux server console, without SSH')
    args=parser.parse_args()
    site=load_site(HERE)
    payload=make_payload(HERE,site,args.action)
    if args.action=='verify':
        print('本地发布包完整，未联网。新版 HTML SHA-256',site['new_sha256'])
        return
    if args.on_server:
        insist(sys.platform.startswith('linux'),'请仅在运行该网关的 Linux 主机使用 --on-server')
        cmd=shlex.split(remote_command(site,args.action,payload))
        # Keep the same isolated receiver and byte-for-byte checks in
        # the server console. It can run as the service owner.
        res=subprocess.run([sys.executable,*cmd[3:]],input=payload,
                           stdout=subprocess.PIPE,timeout=300)
        report(res,site,args.action)
    else:
        send(site,args.action,payload,args.key.expanduser())


if __name__=='__main__':
    try:
        main()
    except (OSError, KeyError, ValueError, TypeError, subprocess.TimeoutExpired) as e:
        sys.exit(str(e) if type(e) is ValueError else '操作中断，请核对本机文件、网络和 OpenSSH 环境，随后用 check 确认服务器状态。')
