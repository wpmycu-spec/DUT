"""Create an owner-only update kit for a tested fixed-address game release.

The original invitation is read from a private file. Neither that file nor
the key is ever added to the package. Keep this archive out of public releases.
"""
import argparse
from hashlib import sha256
from ipaddress import IPv4Address
import json
import os
from pathlib import Path
import re
import sys
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'deploy'))
import hot_update


def package(base, page, invitation, fingerprint, output, user='dutdeploy'):
    old=base.read_bytes()
    new=page.read_bytes()
    hot_update.validate(old)
    hot_update.validate(new)
    if old==new:
        raise ValueError('旧版和新版相同')
    link=invitation.strip()
    match=re.fullmatch(rb'https://([0-9.]+)/go/[0-9a-f]{32}',link)
    if not match or not IPv4Address(match[1].decode()).is_global:
        raise ValueError('需要原始 IPv4 分享链接')
    if not re.fullmatch(r'[a-z][a-z0-9_-]{0,30}',user):
        raise ValueError('部署用户名格式不正确')
    if not re.fullmatch('SHA256:[a-zA-Z0-9/+]{43}',fingerprint):
        raise ValueError('ED25519 主机指纹格式不正确')
    tool=(ROOT/'deploy/hot_update.py').read_bytes()
    files={hot_update.PAGE:new, 'hot_update.py':tool,
           'ssh_update.py':(ROOT/'deploy/ssh_update.py').read_bytes(),
           '热更新.md':(ROOT/'docs/热更新.md').read_bytes(),
           'LICENSE':(ROOT/'LICENSE').read_bytes(),
           'THIRD_PARTY_NOTICES.md':(ROOT/'THIRD_PARTY_NOTICES.md').read_bytes()}
    meta={'host':match[1].decode(),'user':user,'fingerprint':fingerprint,
          'invite_sha256':sha256(link).hexdigest(),'old_sha256':sha256(old).hexdigest(),
          'new_sha256':sha256(new).hexdigest(),'tool_sha256':sha256(tool).hexdigest()}
    files['site.json']=json.dumps(meta,indent=2).encode()+b'\n'
    files['SHA256SUMS.txt']=''.join(sha256(v).hexdigest()+'  '+k+'\n'
                                      for k,v in sorted(files.items())).encode()
    if any(link.rsplit(b'/',1)[1] in v or b'BEGIN OPENSSH PRIVATE KEY' in v for v in files.values()):
        raise ValueError('含有不应打包的访问凭据')
    output.parent.mkdir(exist_ok=True,parents=True)
    with ZipFile(output,'x') as z:
        for name,raw in sorted(files.items()):
            item=ZipInfo('DUT-update/'+name,(2026,1,1,0,0,0))
            item.create_system=3
            item.external_attr=0o100600<<16
            z.writestr(item,raw,compress_type=ZIP_DEFLATED,compresslevel=9)
    with ZipFile(output) as z:
        if z.testzip() or any(z.read('DUT-update/'+name)!=v for name,v in files.items()):
            raise ValueError('压缩包校验失败')
    return sha256(output.read_bytes()).hexdigest()


if __name__=='__main__':
    os.umask(0o077)
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',type=Path,required=True)
    parser.add_argument('--candidate',type=Path,required=True)
    parser.add_argument('--invite-file',type=Path,required=True)
    parser.add_argument('--fingerprint',required=True)
    parser.add_argument('--user',default='dutdeploy')
    parser.add_argument('--out',type=Path,required=True)
    args=parser.parse_args()
    print(package(args.base,args.candidate,args.invite_file.read_bytes(),args.fingerprint,args.out,args.user))
