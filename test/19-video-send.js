const http=require('http');
const m=http.createServer((q,r)=>{let n=0;q.on('data',c=>n+=c.length);q.on('end',()=>{console.log('mock graph got',q.headers['content-type'].split(';')[0],n,'bytes, url',q.url.split('?')[0]);r.end('{"message_id":"1"}')})}).listen(0,async()=>{
process.env.GRAPH_URL='http://localhost:'+m.address().port;process.env.PAGE_ACCESS_TOKEN='t';
const {sendVideo}=require('../src/messenger');console.log(await sendVideo('U1','/tmp/srv/clip.mp4'));process.exit(0)});
