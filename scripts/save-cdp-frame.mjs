import fs from "fs";
import path from "path";

const [,, jsonPath, outPath] = process.argv;
const j = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
const b64 = j.data || j.result?.data;
if (!b64) {
  console.error("No image data in", jsonPath, Object.keys(j));
  process.exit(1);
}
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, Buffer.from(b64, "base64"));
console.log("saved", outPath, fs.statSync(outPath).size);
