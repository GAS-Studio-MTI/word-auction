// Pages advanced mode. One request to the local ASSETS binding per audio
// lookup. Browser range requests always refer to the individual MP3.
const failure=(status,headers={})=>new Response(null,{status,headers:{...headers,'Cache-Control':'no-store'}});

function serve(bytes,hash,request) {
  const n=bytes.byteLength;
  const headers={
    'Accept-Ranges':'bytes',
    'Content-Type':'audio/mpeg',
    'Cache-Control':'public, max-age=31536000, immutable, no-transform',
    'ETag':'"'+hash+'"'
  };
  const validator=request.headers.get('If-None-Match');
  if(validator==='*'||validator===headers.ETag)return new Response(null,{status:304,headers});
  let status=200,start=0,end=n-1;
  const range=request.headers.get('Range');
  const ifRange=request.headers.get('If-Range');
  if(range&&(!ifRange||ifRange===headers.ETag)){
    // A single byte range covers Safari's initial 0-1 probe, open-ended
    // playback and suffix reads. Ignore unknown or multipart range units.
    const match=/^bytes=(\d*)-(\d*)$/i.exec(range);
    if(match){
      if(match[1]){
        start=Number(match[1]);
        if(match[2])end=Math.min(end,Number(match[2]));
      }else start=Math.max(0,n-Number(match[2]));
      if(start>end)return failure(416,{'Content-Range':'bytes */'+n,'Accept-Ranges':'bytes'});
      headers['Content-Range']='bytes '+start+'-'+end+'/'+n;
      status=206;
    }
  }
  headers['Content-Length']=String(end-start+1);
  return new Response(request.method==='HEAD'?null:bytes.subarray(start,end+1),{status,headers});
}

export default {
  async fetch(request,env) {
    const url=new URL(request.url);
    if(!url.pathname.startsWith('/audio/'))return env.ASSETS.fetch(request);
    if(!['GET','HEAD'].includes(request.method))return failure(405,{Allow:'GET, HEAD'});
    const match=/^\/audio\/([\da-f]{2})\/([\da-f]{24})\.mp3$/.exec(url.pathname);
    if(!match||!match[2].startsWith(match[1]))return failure(404);
    const [,group,hash]=match;
    // Do not forward cookies, validators, query strings or byte ranges to
    // ASSETS. Each small binary shard starts with a JSON table of offsets.
    const asset=await env.ASSETS.fetch(new Request(new URL('/recordings/'+group+'.bin',url)));
    if(!asset.ok||asset.headers.get('Content-Type')?.startsWith('text/html'))return failure(502);
    const data=await asset.arrayBuffer();
    if(data.byteLength<4)return failure(502);
    const size=new DataView(data).getUint32(0);
    if(size>data.byteLength-4)return failure(502);
    let entry;
    try{entry=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,size)))[hash]}
    catch{return failure(502)}
    if(!entry)return failure(404);
    const [offset,length]=entry;
    const start=4+size+offset;
    if(start<4+size||length<=0||start+length>data.byteLength)return failure(502);
    return serve(new Uint8Array(data,start,length),hash,request);
  }
};
