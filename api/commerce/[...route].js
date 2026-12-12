// Preview gateway: live data stays in the persistent Node commerce server.
export default async function handler(req,res){
 const raw=process.env.TL_BACKEND_URL;
 const fail=(status,error)=>res.status(status).json({error});
 if(!raw)return fail(503,'Live backend is not configured. Set TL_BACKEND_URL in Vercel.');
 let base;try{base=new URL(raw);if(base.protocol!=='https:'||base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw Error()}catch{return fail(503,'Invalid backend configuration')}
 const incoming=new URL(req.url,'https://preview.invalid'),path=incoming.pathname.replace(/\/$/,'');
 if(!/^\/api\/commerce\/(?:config|offers|track|hotmart\/webhook|admin\/(?:login|logout|session|live|realtime|orders|offers))$/.test(path))return fail(404,'Not found');
 const method=req.method,webhook=path.endsWith('/hotmart/webhook');
 if(!['GET','POST'].includes(method))return fail(405,'Method not allowed');
 if(!webhook&&method==='POST'){
  let o;try{o=new URL(req.headers.origin)}catch{return fail(403,'Origin not allowed')}
  if(o.protocol!=='https:'||o.host!==req.headers.host)return fail(403,'Origin not allowed');
 }
 if(base.host===req.headers.host)return fail(503,'Backend must be a separate persistent server');
 const headers={'Content-Type':'application/json',Accept:'application/json'};
 if(webhook){if(req.headers['x-hotmart-hottok'])headers['X-HOTMART-HOTTOK']=String(req.headers['x-hotmart-hottok'])}
 else{if(method==='POST')headers.Origin=base.origin;if(req.headers.cookie)headers.Cookie=req.headers.cookie}
 let body;if(method==='POST'){if(typeof req.body==='string')body=req.body;else if(Buffer.isBuffer(req.body))body=req.body;else body=JSON.stringify(req.body??{});if(Buffer.byteLength(body)>262144)return fail(413,'Request too large')}
 try{const r=await fetch(new URL(path+incoming.search,base),{method,headers,body,redirect:'error',signal:AbortSignal.timeout(20000)});const cookie=r.headers.get('set-cookie');if(cookie&&!webhook)res.setHeader('Set-Cookie',cookie);res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('X-Robots-Tag','noindex, nofollow');return res.status(r.status).send(await r.text())}catch{return fail(502,'Live backend unavailable')}
}
