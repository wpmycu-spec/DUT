// Only used in the tunnel build. Preserve the game's existing framing and reconnect logic.
// The matching gateway serves authenticated icons and a credential-free
// launch URL. It never exposes an offline worker for a private invitation.
const campusGatewayInstall=true;
function openCampusFeed(tail, headers, signal) {
  return new Promise((resolve, reject) => {
    const addr = new URL('/world-feed' + tail, location.origin);
    addr.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const socket = new WebSocket(addr);
    socket.binaryType = 'arraybuffer';
    let ctl, stopped = false;
    const finish = () => {
      if (stopped) return;
      stopped = true;
      signal.removeEventListener('abort',finish);
      if (socket.readyState < 2) socket.close();
      if (ctl) { try { ctl.close(); } catch {} }
      else reject(new Error('Campus feed closed'));
    };
    signal.addEventListener('abort',finish,{once:true});
    if (signal.aborted) return finish();
    socket.onopen = () => socket.send(JSON.stringify(headers));
    socket.onclose = socket.onerror = finish;
    socket.onmessage = event => {
      if (stopped) return;
      try {
        if (!ctl) {
          const info = JSON.parse(event.data);
          if (info.status !== 200) {
            resolve(new Response(null,{status:info.status,
              headers: info.full ? {'X-Campus-Error':'full'} : {}}));
            finish(); return;
          }
          const stream = new ReadableStream({
            start(c) { ctl = c; }, cancel:finish
          },{highWaterMark:1048576,size:b=>b.byteLength});
          resolve(new Response(stream,{headers:{'Content-Type':'text/event-stream'}}));
        } else if (event.data instanceof ArrayBuffer && ctl.desiredSize > 0) {
          ctl.enqueue(new Uint8Array(event.data));
        } else finish();
      } catch { finish(); }
    };
  });
}
