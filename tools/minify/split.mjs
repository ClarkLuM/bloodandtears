// Splits the page's script for deploys, so each page only downloads the part it needs. The source stays one readable
// public/index.html; this works out by itself which functions are used by one page only and moves those into that page's file.
//   js/app.<hash>.js     what every page needs
//   js/<page>.<hash>.js  what only that page needs (see PARTS), fetched with it and, for the rest, once the site is idle
//   js/popups.<hash>.js  pop-ups that open on a tap (see POPUPS)
// The names change only when what's inside does, so a phone keeps its copy for as long as it's good (firebase.json, /js/**).
// Add --list to see the biggest functions in each file. A function used by more than one page stays in app.js.
// Run: node split.mjs <folder with index.html>, after the build is stamped and before minify.mjs.
import fs from "node:fs";import path from "node:path";import {createHash} from "node:crypto";
import * as acorn from "acorn";import {minify} from "terser";
const dir=process.argv[2],file=path.join(dir,"index.html"),out=path.join(dir,"js"),quiet=!process.argv.includes("--list");
// Which file each page's view is in. Small pages share one.
const PARTS={roster:["viewRoster"],raids:["viewRaids","viewRaidFirst"],char:["viewChar","viewCharFirst"],records:["viewRecords"],professions:["viewProfessions"],lfg:["viewLfg"],
  small:["viewStyle","viewScribe","viewDiscord","viewLost","viewActivity"]};
// Functions that open a pop-up and give nothing back, so whoever calls them never notices they arrive a moment later.
const POPUPS=["openPrivacy","openLink","openEdit","openSearch","openAsks","openAutoUpload","openFeedback","openGuild","openWhatsNew"];

const html=fs.readFileSync(file,"utf8"),re=/<script type="module">([\s\S]*?)<\/script>/g,found=[...html.matchAll(re)];
if(found.length!==1)throw new Error("Expected one module script, found "+found.length);
const code=found[0][1],ast=acorn.parse(code,{ecmaVersion:"latest",sourceType:"module"});
const bound=p=>!p?[]:p.type==="Identifier"?[p.name]:p.type==="ObjectPattern"?p.properties.flatMap(x=>bound(x.value||x.argument)):p.type==="ArrayPattern"?p.elements.flatMap(bound):p.type==="AssignmentPattern"?bound(p.left):p.type==="RestElement"?bound(p.argument):[];
// Every name a piece of code mentions, and every name it sets. Names only: a local with the same name just means a little
// more stays in app.js than has to.
function scan(root){const uses=new Set(),sets=new Set();let runs=false;
  (function walk(x,inFn){if(!x||typeof x!=="object")return;if(Array.isArray(x)){for(const y of x)walk(y,inFn);return}if(!x.type)return;
    if(x.type==="Identifier"){uses.add(x.name);return}
    if(x.type==="AssignmentExpression")for(const n of bound(x.left))sets.add(n);
    if(x.type==="UpdateExpression")for(const n of bound(x.argument))sets.add(n);
    if((x.type==="ForInStatement"||x.type==="ForOfStatement")&&x.left.type!=="VariableDeclaration")for(const n of bound(x.left))sets.add(n);
    if(!inFn&&(x.type==="AwaitExpression"||x.type==="AssignmentExpression"||x.type==="CallExpression"&&!pure(x)))runs=true;
    const fn=inFn||/Function/.test(x.type);
    for(const k in x){if(k==="type"||k==="start"||k==="end"||k==="property"&&x.type==="MemberExpression"&&!x.computed||k==="key"&&!x.computed)continue;walk(x[k],fn)}
  })(root,false);return{uses,sets,runs}}
// Calls that only work something out, so it doesn't matter if they happen later.
const PURE=/^(Object|Math|JSON|String|Number|Array|Date)$/,PURE_M=/^(map|flatMap|filter|split|join|concat|slice|sort|reverse|keys|entries|values|fromEntries|replace|toLowerCase|toUpperCase|trim|reduce|flat|find|from|min|max|round|parse|stringify|freeze|repeat|matchMedia|includes|test)$/;
const pure=c=>c.callee.type==="MemberExpression"&&!c.callee.computed&&PURE_M.test(c.callee.property.name);

// 1. The script in pieces: one per function or variable, and "app" for everything that runs as the page starts.
const pieces=[],of=new Map(),start=[];
for(const n of ast.body){
  if(n.type==="ImportDeclaration"){start.push({n,uses:new Set(),sets:new Set(),keep:true});continue}
  if(n.type==="FunctionDeclaration"){const p={names:[n.id.name],n,src:code.slice(n.start,n.end),...scan(n)};p.uses.delete(n.id.name);pieces.push(p);of.set(n.id.name,p)}
  else if(n.type==="VariableDeclaration")for(const d of n.declarations){const p={names:bound(d.id),n:d,decl:n,kind:n.kind,src:n.kind+" "+code.slice(d.start,d.end)+";",...scan(d)};
    p.fixed=p.runs;pieces.push(p);for(const x of p.names)of.set(x,p)}
  else start.push({n,...scan(n)})}
// 2. Who needs what. The page views and pop-ups are where the pages part ways.
const doors=new Map();for(const[k,l]of Object.entries(PARTS))for(const f of l)doors.set(f,k);for(const f of POPUPS)doors.set(f,"popups");
for(const f of doors.keys())if(!of.has(f)||!/Function/.test((of.get(f).n.init||of.get(f).n).type))throw new Error("No function called "+f);
const reach=(from)=>{const seen=new Set(),q=[...from];while(q.length){const p=q.pop();if(seen.has(p))continue;seen.add(p);
  for(const u of[...p.uses,...p.sets]){const t=of.get(u);if(t&&!doors.has(u)&&!seen.has(t))q.push(t)}}return seen};
const home=new Map(),main=new Set();
const pull=l=>{for(const p of reach(l))if(!main.has(p)){main.add(p)}};
pull([...pieces.filter(p=>p.fixed),...start.map(s=>s)]);for(const s of start)main.delete(s);
const parts=[...new Set(doors.values())],need=new Map();
for(const part of parts)for(const p of reach([...doors].filter(d=>d[1]===part).map(d=>of.get(d[0]))))if(!main.has(p)||doors.has(p.names[0]))(need.get(p)||need.set(p,[]).get(p)).push(part);
for(const[p,l]of need){const door=doors.get(p.names[0]),pages=l.filter(x=>x!=="popups");home.set(p,door||(l.length===1?l[0]:pages.length===1?pages[0]:"app"))}
for(const p of pieces)if(!home.has(p))home.set(p,"app");
// A variable that can be set has to live with everything that sets it. If they'd end up apart, they stay in app.js, with all they set.
for(let again=true;again;){again=false;const back=p=>{if(home.get(p)==="app")return;if(doors.has(p.names[0]))throw new Error(p.names[0]+" sets something the rest of the site uses: move that into its own function");home.set(p,"app");again=true};
  // What stays in app.js keeps everything it uses with it.
  for(const p of pieces)if(home.get(p)==="app"&&need.has(p))for(const u of p.uses){const t=of.get(u);if(t&&!doors.has(u))back(t)}
  for(const p of pieces)for(const x of p.sets){const t=of.get(x);if(t&&t!==p&&home.get(t)!==home.get(p)){if(home.get(t)==="app")back(p);else back(t)}}}
for(const p of[...start,...pieces.filter(p=>home.get(p)==="app"&&(main.has(p)||need.has(p)))])for(const u of p.uses)if(of.has(u)&&!doors.has(u)&&home.get(of.get(u))!=="app")throw new Error((p.names||["start"])[0]+" needs "+u+", which moved");
// 3. Put it back together.
const cut=[];for(const p of pieces)if(p.decl===undefined&&home.get(p)!=="app")cut.push([p.n.start,p.n.end,""]);
const byDecl=new Map();for(const p of pieces)if(p.decl)(byDecl.get(p.decl)||byDecl.set(p.decl,[]).get(p.decl)).push(p);
for(const[n,l]of byDecl)if(l.some(p=>home.get(p)!=="app"))cut.push([n.start,n.end,l.filter(p=>home.get(p)==="app").map(p=>p.src).join("")]);
let app=code;for(const[a,b,t]of cut.sort((x,y)=>y[0]-x[0]))app=app.slice(0,a)+t+app.slice(b);
const bodies=Object.fromEntries(parts.map(k=>[k,pieces.filter(p=>home.get(p)===k)]));
// Everything another file mentions is handed out by the file it lives in. app.js reaches the others only through the doors.
const wants=(k,from)=>{const s=new Set();for(const p of bodies[k])for(const u of p.uses)if(of.has(u)&&home.get(of.get(u))===from&&!(doors.has(u)&&doors.get(u)!==k))s.add(u);return s};
const stubs=new Set(doors.keys()),handOut=new Set();for(const k of parts){for(const u of wants(k,"app"))handOut.add(u);
  for(const p of bodies[k])for(const u of p.uses)if(stubs.has(u)&&doors.get(u)!==k)handOut.add(u)}
app=app.replace("const partIn=async()=>{};","").replace("const partReady=()=>true;",`const PARTS=${JSON.stringify(Object.fromEntries(Object.entries(PARTS).flatMap(([k,l])=>l.map(f=>[f.slice(4).toLowerCase(),k]))))},PART={};
const loadPart=k=>PART[k]||(PART[k]=import(new URL(window.btJs[k],document.baseURI)).then(m=>PART[k].ready=m,e=>{PART[k]=null;throw e}));
const partOf=page=>PARTS[page]||"roster";
const partReady=page=>{const k=partOf(page);if(PART[k]&&PART[k].ready){if(S.loaded&&!restAsked){restAsked=true;fbReady.then(()=>setTimeout(()=>(window.requestIdleCallback||setTimeout)(restOfSite),3000),()=>{})}return true}partWait(loadPart(k));return false};
const partIn=page=>loadPart(partOf(page));
let restAsked=false;const restOfSite=async()=>{for(const k in window.btJs)try{await loadPart(k)}catch(e){}};loadPart(partOf(route().page)).catch(()=>{});\n`);
if(!app.includes("loadPart"))throw new Error("partReady isn't in the page any more");
app+="\n"+[...doors].map(([f,k])=>k==="popups"?`function ${f}(...a){partGo(loadPart("popups").then(m=>m.${f}(...a)))}`:`function ${f}(...a){return PART.${k}.ready.${f}(...a)}`).join("\n")+`\nexport{${[...handOut].sort().join(",")}};`;
app=app.replace('from "./firebase-config.js"','from "../firebase-config.js"');
const small=async c=>(await minify(c,{module:true,compress:{passes:1},mangle:true,format:{comments:false}})).code,hash=c=>createHash("sha256").update(c).digest("hex").slice(0,10);
fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out);
const save=(k,c)=>{const n=k+"."+hash(c)+".js";fs.writeFileSync(path.join(out,n),c);console.log("js/"+n,c.length);return n};
const appName=save("app",await small(app)),names={};
// Files that lean on another page's file come after it.
const order=[...parts].sort((a,b)=>(a==="popups")-(b==="popups"));
for(const k of order){const from=order.filter(o=>o!==k).map(o=>[o,wants(k,o)]).filter(x=>x[1].size);
  for(const[o]of from)if(!names[o])throw new Error(k+" needs "+o+", which isn't made yet");
  const mine=[...wants(k,"app"),...new Set(bodies[k].flatMap(p=>[...p.uses]).filter(u=>stubs.has(u)&&doors.get(u)!==k))];
  // What a later file borrows from this one is handed out here too.
  const lend=new Set([...doors].filter(d=>d[1]===k).map(d=>d[0]));for(const o of order)if(o!==k)for(const u of wants(o,k))lend.add(u);
  names[k]=save(k,await small(`import{${[...new Set(mine)].sort().join(",")}}from"./${appName}";\n`+from.map(([o,s])=>`import{${[...s].join(",")}}from"./${names[o]}";\n`).join("")+bodies[k].map(p=>p.src).join("\n")+`\nexport{${[...lend].join(",")}};`))}
if(!quiet)for(const k of["app",...parts])console.log("\n"+k,pieces.filter(p=>home.get(p)===k).sort((a,b)=>b.src.length-a.src.length).slice(0,k==="app"?70:12).map(p=>p.names[0]+":"+p.src.length).join(" "));
const js=Object.fromEntries(Object.entries(names).map(([k,n])=>[k,"js/"+n]));
// The page asks for app.js and its own part straight away, side by side.
const head=`<link rel="modulepreload" href="js/${appName}"><script>window.btJs=${JSON.stringify(js)};{const k=(location.hash.slice(1)||"roster").split("/")[0].split("?")[0],l=document.createElement("link");l.rel="modulepreload";l.href=btJs[k]||btJs[{events:"raids",history:"small",activity:"small",scribe:"small",style:"small",discord:"small"}[k]]||btJs.roster;document.head.append(l)}</script>`;
let page=html.replace(found[0][0],()=>`<script type="module" src="js/${appName}"></script>`);
page=page.replace("<!--js-->",()=>head);if(!page.includes("window.btJs="))throw new Error("The page has lost its <!--js--> mark");
fs.writeFileSync(file,page);
