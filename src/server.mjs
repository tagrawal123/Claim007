import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {createClaimStore} from './claims.mjs';

export function createServer() {
  const store = createClaimStore();
  const json = (res,data,status=200) => {
    res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
    res.end(JSON.stringify(data));
  };
  const server = http.createServer(async (req,res) => {
    try {
      const path = new URL(req.url,'http://localhost').pathname;
      if (req.method==='GET' && path==='/api/claims') return json(res,store.list());
      if (req.method==='GET' && path==='/api/audit') return json(res,store.audit());
      if (req.method==='POST' && path==='/api/claims') {
        let raw='';
        for await (const chunk of req) {raw+=chunk;if(raw.length>10000)return json(res,{error:'Request too large'},413);}
        let input;
        try {input=JSON.parse(raw);}catch{return json(res,{error:'Invalid JSON'},400);}
        if(!input || typeof input!=='object' || Array.isArray(input))return json(res,{error:'Invalid claim'},400);
        const result=store.submit(input);
        return json(res,result,result.error?400:201);
      }
      const assets={'/':['index.html','text/html'],'/style.css':['style.css','text/css'],'/app.js':['app.js','text/javascript']};
      if(req.method==='GET' && assets[path]) {
        const [file,type]=assets[path];const content=await readFile(new URL('../public/'+file,import.meta.url));
        res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});return res.end(content);
      }
      json(res,{error:'Not found'},404);
    }catch{json(res,{error:'Unexpected server error'},500);}
  });
  server.on('close',()=>store.close());
  return server;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port=Number(process.env.PORT||3001);
  const host = process.env.HOST || '127.0.0.1';

createServer().listen(port, host, () => {
  console.log('Claim007 Healthcare running on port ' + port);
});
}
