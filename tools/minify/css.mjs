// Leaves out styling nobody can see, for deploys (the source keeps it all). Two kinds, both certain:
//   - rules for a class or id that isn't mentioned anywhere in the page, its script or ui-extras.js
//   - a setting that the very same selector sets again further down
// Run: node css.mjs <folder with index.html>, before split.mjs (which moves the script out) and pack.mjs. Add --list to see what goes.
import fs from "node:fs";import path from "node:path";import postcss from "postcss";import parser from "postcss-selector-parser";
const dir=process.argv[2],list=process.argv.includes("--list"),file=path.join(dir,"index.html");let html=fs.readFileSync(file,"utf8");
const styles=/<style>([\s\S]*?)<\/style>/g,rest=html.replace(styles,"")+fs.readFileSync(path.join(dir,"ui-extras.js"),"utf8");
const words=new Set(rest.match(/[A-Za-z_][\w-]*/g));
// A name the script puts together ("pg-"+page, `q${n}`) counts as used when its beginning is there, right before the join.
const starts=new Set();for(const m of rest.matchAll(/([A-Za-z_][\w-]*)(?=["'`]\s*\+|\$\{|["'`]\s*[,)\]]?\s*\.concat)/g))starts.add(m[1]);
const ends=new Set();for(const m of rest.matchAll(/(?:\}|\+\s*["'`])([\w-]+)/g))ends.add(m[1]);
const used=n=>{if(words.has(n))return true;for(let i=1;i<n.length;i++){const a=n.slice(0,i),b=n.slice(i);if(starts.has(a)&&(/-$/.test(a)||/^\d+$/.test(b)))return true;if(/^-/.test(b)&&ends.has(b))return true}return false};
// Dead when it needs a name that's never used. What's inside :not(), :is() and :where() doesn't count.
const dead=sel=>sel.some(function look(n){return(n.type==="class"||n.type==="id")&&!used(n.value)||n.type==="pseudo"&&n.value===":has"&&n.nodes.length===1&&n.nodes[0].some?.(look)});
let gone=0,twice=0;const names=new Set();
html=html.replace(styles,(all,css)=>{const root=postcss.parse(css);
  root.walkRules(r=>{if(r.parent.type==="atrule"&&/keyframes/.test(r.parent.name))return;
    const keep=[];parser(ast=>ast.each(s=>{if(dead(s)){gone++;s.walk(n=>{if((n.type==="class"||n.type==="id")&&!used(n.value))names.add(n.value)})}else keep.push(String(s))})).processSync(r.selector);
    if(!keep.length)r.remove();else if(keep.length<r.selectors.length)r.selector=keep.join(",")});
  // Same selector, same conditions, same setting: only the last one ever counts. Fallbacks written together in one rule stay.
  const seen=new Map(),where=n=>{const w=[];for(let p=n.parent;p&&p.type!=="root";p=p.parent)w.push(p.name?p.name+" "+p.params:p.selector);return w.join("|")};
  const rules=[];root.walkRules(r=>{if(!/keyframes/.test(r.parent.name||""))rules.push(r)});
  for(const r of rules.reverse()){const k=where(r)+"|"+r.selector.replace(/\s+/g," "),had=seen.get(k)||new Map();const mine=new Map();
    r.each(d=>{if(d.type==="decl"){const l=had.get(d.prop);if(l&&(l.important||!d.important)&&!/dvh|svh|color-mix|light-dark|-webkit-|image-set/.test(l.value)){twice++;d.remove()}else mine.set(d.prop,d)}});
    for(const[p,d]of mine)had.set(p,d);seen.set(k,had);if(!r.nodes.length)r.remove()}
  root.walkAtRules(/^(media|supports|container|layer)$/,a=>{if(a.nodes&&!a.nodes.length)a.remove()});
  return"<style>"+root.toString()+"</style>"});
fs.writeFileSync(file,html);console.log("css: left out",gone,"unused selectors and",twice,"repeated settings");if(list)console.log([...names].sort().join(" "));
