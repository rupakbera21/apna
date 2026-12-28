import fs from "node:fs";
import {buildSync} from "esbuild";
import {createRequire} from "node:module";
const require=createRequire(import.meta.url);
const files=fs.readdirSync("src/app/api",{recursive:true}).filter(x=>x.endsWith("/route.ts"));
const contents="module.exports={"+files.map(x=>JSON.stringify("/api/"+x.slice(0,-9))+":require('./src/app/api/"+x+"')").join(",")+"}";
buildSync({stdin:{contents,resolveDir:process.cwd()},platform:"node",format:"cjs",target:"node22",bundle:true,outfile:process.argv[2],alias:{"next/server":require.resolve("next/dist/server/web/spec-extension/response")},define:{"process.env.NODE_ENV":'"production"'}});
console.log(files.length,"routes");
