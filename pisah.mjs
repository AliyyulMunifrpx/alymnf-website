// cara pakai: node pisah.mjs path/ke/file-komponen.jsx
import fs from "node:fs";
import path from "node:path";

const file = process.argv[2];
if (!file) {
  console.log("Pakai: node pisah.mjs path/ke/file-komponen.jsx");
  process.exit(1);
}
const asli = fs.readFileSync(file, "utf8");
const baris = asli.replace(/\r\n/g, "\n").split("\n");
const mulai = baris.findIndex((b) => b.startsWith("export function mulaiBg"));
const folder = path.join(path.dirname(file), "bg");
if (mulai < 0 || fs.existsSync(folder)) {
  console.log("Dibatalkan: mulaiBg tidak ketemu, atau folder bg/ sudah ada.");
  process.exit(1);
}

// potong bagian atas file jadi blok-blok (lewati isi shader)
const kepala = [];
const blok = [];
let kini = null;
let komentar = [];
let diShader = false;
for (const b of baris.slice(0, mulai)) {
  if (!diShader && /^(const|function) /.test(b)) {
    kini = {
      isi: [...komentar, b],
      shader: /^const \w+ = `/.test(b),
      fungsi: b.startsWith("function"),
    };
    blok.push(kini);
    komentar = [];
  } else if (
    !diShader &&
    (b.startsWith("//") || (komentar.length && b === ""))
  ) {
    komentar.push(b);
  } else if (kini) {
    kini.isi.push(...komentar, b);
    komentar = [];
  } else {
    kepala.push(...komentar, b);
    komentar = [];
  }
  if ((b.split("`").length - 1) % 2) diShader = !diShader;
}

const nama = (x) => x.isi.join("\n").match(/^(?:const|function) (\w+)/m)[1];
const teks = (daftar) =>
  daftar.map((x) => x.isi.join("\n").trimEnd()).join("\n\n");
const ekspor = (daftar) =>
  teks(daftar).replace(/^const /gm, (m, i, semua) =>
    daftar.some((x) => semua.startsWith("const " + nama(x) + " ", i))
      ? "export const "
      : m,
  );
const impor = (daftar, isi, dari) => {
  const tanpaKomentar = isi.replace(/\/\/.*$/gm, "");
  const dipakai = daftar
    .map(nama)
    .filter((n) => new RegExp("\\b" + n + "\\b").test(tanpaKomentar));
  return dipakai.length
    ? `import {\n  ${dipakai.join(",\n  ")},\n} from "${dari}";\n`
    : "";
};

const konstanta = blok.filter((x) => !x.shader && !x.fungsi);
const shader = blok.filter((x) => x.shader);
const fungsi = blok.filter((x) => x.fungsi);

const isiShader = ekspor(shader);
const badan = [...komentar, teks(fungsi), "", ...baris.slice(mulai)].join("\n");
const utama = [
  kepala.join("\n").trimEnd(),
  impor(konstanta, badan, "./bg/konstanta.js") +
    impor(shader, badan, "./bg/shader.js"),
  badan,
].join("\n");

fs.mkdirSync(folder);
fs.writeFileSync(path.join(folder, "konstanta.js"), ekspor(konstanta) + "\n");
fs.writeFileSync(
  path.join(folder, "shader.js"),
  impor(konstanta, isiShader, "./konstanta.js") + "\n" + isiShader + "\n",
);
fs.writeFileSync(file + ".bak3", asli);
fs.writeFileSync(file, utama);
console.log("Selesai: " + file + ", bg/konstanta.js, bg/shader.js");
