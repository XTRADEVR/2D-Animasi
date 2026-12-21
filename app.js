const API = "https://aihorde.net/api/v2";
const $ = id => document.getElementById(id);
const tunggu = ms => new Promise(r => setTimeout(r, ms));
let batal = false;

async function api(path, opsi = {}) {
  const res = await fetch(API + path, {
    ...opsi,
    headers: {
      "Content-Type": "application/json",
      "apikey": $("key").value.trim() || "0000000000",
      "Client-Agent": "studio-2d:1.0:github"
    }
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || "Server menolak (" + res.status + ")");
  return data;
}

// Isi daftar model yang sedang aktif
api("/status/models?type=image").then(list => {
  list.sort((a, b) => b.count - a.count).slice(0, 30)
    .forEach(m => $("model").add(new Option(m.name + " (" + m.count + " server)", m.name)));
}).catch(() => {});

$("batal").onclick = () => { batal = true; $("status").textContent = "Membatalkan…"; };

$("buat").onclick = async () => {
  const teks = $("prompt").value.trim();
  if (!teks) { $("status").textContent = "Tulis prompt dulu."; return; }
  const [width, height] = $("ukuran").value.split("x").map(Number);
  batal = false;
  $("buat").disabled = true;
  $("batal").hidden = false;
  $("status").textContent = "Mengirim permintaan…";
  try {
    const body = {
      prompt: teks + ", " + $("gaya").value + " ### photorealistic, 3d render, blurry, bad anatomy, watermark, text",
      params: { width, height, steps: 25, cfg_scale: 7, sampler_name: "k_euler_a", n: 1 },
      nsfw: false, censor_nsfw: true, r2: false
    };
    if ($("model").value) body.models = [$("model").value];
    const { id } = await api("/generate/async", { method: "POST", body: JSON.stringify(body) });

    while (true) {
      await tunggu(4000);
      if (batal) {
        await api("/generate/status/" + id, { method: "DELETE" });
        $("status").textContent = "Dibatalkan.";
        return;
      }
      const c = await api("/generate/check/" + id);
      if (c.faulted) throw new Error("Proses gagal di server. Coba lagi.");
      if (c.is_possible === false) throw new Error("Belum ada server untuk model ini. Pilih Otomatis.");
      if (c.done) break;
      $("status").textContent = "Antrean ke-" + c.queue_position + ", perkiraan " + c.wait_time + " detik…";
    }

    const { generations } = await api("/generate/status/" + id);
    if (!generations.length) throw new Error("Tidak ada gambar. Coba lagi.");
    tampilkan("data:image/webp;base64," + generations[0].img, teks);
    $("status").textContent = "Selesai.";
  } catch (e) {
    $("status").textContent = e.message;
  } finally {
    $("buat").disabled = false;
    $("batal").hidden = true;
  }
};

function tampilkan(src, teks) {
  const fig = document.createElement("figure");
  const img = new Image();
  img.src = src;
  img.alt = teks;
  const cap = document.createElement("figcaption");
  const a = document.createElement("a");
  a.href = src;
  a.download = "gambar-2d-" + Date.now() + ".webp";
  a.textContent = "Unduh gambar";
  cap.append(teks, document.createElement("br"), a);
  fig.append(img, cap);
  $("hasil").prepend(fig);
}
