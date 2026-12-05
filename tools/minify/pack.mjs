// Shrinks and scrambles public/ui-extras.js for deploys, so nothing in it can be read or searched for in the
// browser's inspector. The readable file stays in the repo; only the deployed copy is packed.
import fs from "node:fs";import {minify} from "terser";
const [,,src]=process.argv;const raw=fs.readFileSync(src,"utf8");
const r=await minify(raw,{compress:{passes:2},mangle:{toplevel:true},format:{comments:false}});
const key=[...Array(16)].map(()=>1+Math.floor(Math.random()*254));
const bytes=Buffer.from(r.code,"utf8").map((b,i)=>b^key[i%key.length]);
const out=`(()=>{const k=[${key}],d=atob("${Buffer.from(bytes).toString("base64")}"),u=new Uint8Array(d.length);for(let i=0;i<d.length;i++)u[i]=d.charCodeAt(i)^k[i%${key.length}];Function(new TextDecoder().decode(u))()})();`;
fs.writeFileSync(src,out);console.log(src,raw.length,"→",out.length)
