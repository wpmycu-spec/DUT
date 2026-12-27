#requires -Version 5.1
<#
    .\tools\build_lan.ps1 -OutputDir .\release
    .\tools\build_lan.ps1 -Test
    .\tools\build_lan.ps1 -Test -BrowserTest

    Release compilation never starts the program. -Test compiles the normal executable
    and a loopback-only harness in a fresh temporary directory, runs the latter, then
    deletes those temporary files. -BrowserTest uses existing Python/Playwright and
    installed Chrome with page requests restricted to this test's own 127.0.0.1 URL.
#>
[CmdletBinding(DefaultParameterSetName = 'Release')]
param(
    [Parameter(ParameterSetName = 'Release')]
    [string] $OutputDir,
    [Parameter(Mandatory = $true, ParameterSetName = 'Test')]
    [switch] $Test,
    [Parameter(ParameterSetName = 'Test')]
    [switch] $BrowserTest
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$compilerDir = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $compilerDir 'csc.exe'
$source = Join-Path $PSScriptRoot 'LanRoom.cs'
if (-not (Test-Path -LiteralPath $compiler -PathType Leaf)) {
    throw "未找到系统自带的 .NET Framework 4 编译器 $compiler"
}
$compileArgs = @(
    '/nologo', '/optimize+', '/langversion:5', '/codepage:65001', '/platform:anycpu',
    '/reference:System.dll', '/reference:System.Core.dll', '/reference:System.Drawing.dll',
    '/reference:System.Windows.Forms.dll', '/reference:System.IO.Compression.dll'
)
function Build-DutLanHost([string] $Destination, [switch] $CheckOnly) {
    $options = @($compileArgs)
    if ($CheckOnly) { $options += @('/define:LAN_TEST', '/target:exe') }
    else { $options += '/target:winexe' }
    $options += @("/out:$Destination", $source)
    & $compiler @options
    if (($LASTEXITCODE -ne 0) -or (-not (Test-Path -LiteralPath $Destination -PathType Leaf))) {
        throw '房主程序编译失败。'
    }
}

if (-not $Test) {
    if ([String]::IsNullOrWhiteSpace($OutputDir)) { $OutputDir = Split-Path -Parent $PSScriptRoot }
    $folder = (Resolve-Path -LiteralPath $OutputDir).ProviderPath
    if (-not (Test-Path -LiteralPath $folder -PathType Container)) { throw '请输入已有的输出目录。' }
    $destination = Join-Path $folder '云游大工·联机房主.exe'
    Build-DutLanHost -Destination $destination
    Write-Output $destination
    return
}

$testRoot = [System.IO.Path]::Combine([System.IO.Path]::GetTempPath(), ('DutLan_' + [Guid]::NewGuid().ToString('N')))
[void] [System.IO.Directory]::CreateDirectory($testRoot)
$testRun = Join-Path $testRoot 'LanTest.exe'
$testGui = Join-Path $testRoot 'HostGui.exe'
$testPage = Join-Path $testRoot '云游大工.html'
try {
    Build-DutLanHost -Destination $testGui
    Build-DutLanHost -Destination $testRun -CheckOnly
    [IO.File]::WriteAllText($testPage, '<!doctype html><meta charset="utf-8"><title>DUT-LAN-TEST</title><h1>DUT-LAN-TEST</h1>', [Text.Encoding]::UTF8)
    & $testRun
    if ($LASTEXITCODE -ne 0) { throw '本机回环联机测试失败。' }
    if ($BrowserTest) {
        $browserScript = @'
import subprocess
import sys
from playwright.sync_api import sync_playwright

server = subprocess.Popen([sys.argv[1], "--browser"], creationflags=subprocess.CREATE_NO_WINDOW,
                          text=True, stdin=subprocess.PIPE, stdout=subprocess.PIPE)
try:
    url=server.stdout.readline().strip()
    assert url.startswith('http://127.0.0.1:')
    origin=url.split('/?')[0]
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome', headless=True,
            args=['--disable-background-networking','--disable-sync','--no-first-run'])
        ctx=browser.new_context()
        ctx.route("**/*",lambda route: route.continue_() if route.request.url.startswith(origin+'/') else route.abort())
        first,second=ctx.new_page(),ctx.new_page()
        for index,tab in enumerate([first,second]):
            res=tab.goto(url)
            assert res.status==200 and tab.title()=="DUT-LAN-TEST"
            assert res.headers.get("content-encoding")=="gzip"
            tab.evaluate("""id=>{
              window.tail=location.search+"&id="+id;
              window.events=new EventSource("/events"+tail);
              window.latest=[];
              events.onmessage=e=>window.latest=JSON.parse(e.data).players;
              window.post=(x)=>fetch("/sync"+tail,{method:"POST", headers:{"Content-Type":"application/json"},
                body:JSON.stringify({name:id,color:1,room:"",x,y:1.68,z:22,yaw:0,action:"walk",title:""})}).then(r=>r.status);
            }""","Player00"+str(index))
            tab.wait_for_function("events.readyState===1",timeout=5000)
            assert tab.evaluate("()=>post(33)")==204
        first.wait_for_function("latest.length===2",timeout=4000)
        second.wait_for_function("latest.length===2",timeout=4000)
        codes=first.evaluate("""async ()=>{
          const codes=[];
          for(let i=0;i<9;i++){
            await new Promise(resolve=>setTimeout(resolve,125));codes.push(await post(100+i));
          }
          return codes;
        }""")
        assert all(code==204 for code in codes)
        second.wait_for_function("latest.some(p=>p.id==='Player000' && p.x===108)",timeout=4000)
        first.evaluate("events.close()")
        second.wait_for_function("latest.length===1",timeout=4000)
        second.evaluate("events.close()")
        browser.close()
        print("PASS  browser: gzip page, two EventSource clients, 8 Hz POST and leaving")
finally:
    server.communicate('\n',timeout=5)
'@
        $browserScript | python - $testRun
        if ($LASTEXITCODE -ne 0) { throw '浏览器联机测试未通过。' }
        $project = Split-Path -Parent $PSScriptRoot
        $clientTest = Join-Path $project 'tests\network.py'
        if (Test-Path -LiteralPath $clientTest -PathType Leaf) {
            & python -B $clientTest --browser --roster --csharp $testRun
            if ($LASTEXITCODE -ne 0) { throw '游戏联机客户端测试未通过。' }
        }
    }
}
finally {
    foreach ($created in @($testRun,$testGui,$testPage)) {
        if (Test-Path -LiteralPath $created -PathType Leaf) { Remove-Item -LiteralPath $created -Force }
    }
    if ((Test-Path -LiteralPath $testRoot -PathType Container) -and
            -not (Get-ChildItem -LiteralPath $testRoot -Force)) {
        Remove-Item -LiteralPath $testRoot -Force
    }
}

