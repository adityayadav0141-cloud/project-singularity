const fs = require("node:fs"),
  read = (f) => fs.readFileSync(f, "utf8");
const mods = [
  "vendor/three.core.js",
  "vendor/three.module.js",
  "space.js",
  "objects.js",
  "rogue.js",
  "main.js",
];
let codes = mods.map((f) => Buffer.from(read(f)).toString("base64"));
let script = `<script type="module">
let urls=[]
for(let code of ${JSON.stringify(codes)}){
let source=new TextDecoder().decode(Uint8Array.from(atob(code),x=>x.charCodeAt(0)))
for(let [i,path] of ['./three.core.js','./vendor/three.module.js','./space.js','./objects.js','./rogue.js'].entries())if(urls[i])source=source.replaceAll(path,urls[i])
urls.push(URL.createObjectURL(new Blob([source],{type:'text/javascript'})))
}
await import(urls.at(-1))
</script>`;
fs.writeFileSync(
  "Singularity.html",
  read("index.html")
    .replace(
      /<link rel="stylesheet"[^>]+>/,
      () => "<style>" + read("style.css") + "</style>",
    )
    .replace(/<script.*?<\/script>/, () => script),
);
