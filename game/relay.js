// Offline server: node relay.js   (serves the game and passes messages between phones)
const http=require('http'),fs=require('fs'),path=require('path'),crypto=require('crypto'),os=require('os');
const types={'.html':'text/html','.js':'text/javascript','.glb':'model/gltf-binary'};
const socks=new Set();
const srv=http.createServer((q,s)=>{
  const f=path.join(__dirname,path.normalize(q.url.split('?')[0].replace(/\/$/,'/index.html')));
  if(!f.startsWith(__dirname+path.sep))return s.writeHead(403).end();
  fs.readFile(f,(e,d)=>{if(e)return s.writeHead(404).end();s.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});s.end(d)});
});
function frame(t){const d=Buffer.from(t),n=d.length;return Buffer.concat([n<126?Buffer.from([129,n]):Buffer.from([129,126,n>>8,n&255]),d])}
srv.on('upgrade',(q,s)=>{
  const a=crypto.createHash('sha1').update(q.headers['sec-websocket-key']+'258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+a+'\r\n\r\n');
  s.setNoDelay(true);socks.add(s);let buf=Buffer.alloc(0),room='';
  s.on('error',()=>{});s.on('close',()=>socks.delete(s));
  s.on('data',c=>{
    buf=Buffer.concat([buf,c]);
    while(buf.length>=6){
      let n=buf[1]&127,o=2;
      if(n===126){if(buf.length<8)return;n=buf.readUInt16BE(2);o=4}else if(n===127)return s.destroy();
      if(buf.length<o+4+n)return;
      const op=buf[0]&15,k=buf.subarray(o,o+4),d=Buffer.from(buf.subarray(o+4,o+4+n));
      for(let i=0;i<n;i++)d[i]^=k[i%4];
      buf=buf.subarray(o+4+n);
      if(op===8)return s.end();
      if(op!==1)continue;
      let m;try{m=JSON.parse(d)}catch{continue}
      if(m.event==='phx_join'){room=s.room=m.topic;s.write(frame(JSON.stringify({topic:room,event:'phx_reply',payload:{status:'ok'}})))}
      else if(m.event==='broadcast')for(const p of socks)if(p!==s&&p.room===room&&p.writableLength<20000)p.write(frame(d.toString()));
    }
  });
});
srv.listen(8787,'0.0.0.0',()=>{
  console.log('This phone: http://localhost:8787');
  for(const l of Object.values(os.networkInterfaces()))for(const i of l)if(i.family==='IPv4'&&!i.internal)console.log('Friends:    http://'+i.address+':8787');
});
