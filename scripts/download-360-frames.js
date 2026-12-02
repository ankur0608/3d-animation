const fs = require("fs");
const path = require("path");
const https = require("https");

const targetDir = path.resolve(__dirname, "../public/ring-360-frames");
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

const totalFrames = 192;
const concurrency = 10;
let completed = 0;
let failed = 0;

function downloadFrame(index) {
  return new Promise((resolve) => {
    const padded = String(index).padStart(3, "0");
    const filePath = path.join(targetDir, `frame-${padded}.jpg`);

    if (fs.existsSync(filePath) && fs.statSync(filePath).size > 1000) {
      completed++;
      resolve(true);
      return;
    }

    const url = `https://media.spinshot.io/4522818/frames/402845319/0;1;${padded}.jpg/resize;w_720;h_720;bg_ffffff;f_inside/optimize;bg_ffffff/image`;

    const file = fs.createWriteStream(filePath);
    https
      .get(url, (res) => {
        if (res.statusCode !== 200) {
          failed++;
          file.close();
          fs.unlinkSync(filePath);
          resolve(false);
          return;
        }
        res.pipe(file);
        file.on("finish", () => {
          file.close(() => {
            completed++;
            if (completed % 20 === 0 || completed === totalFrames) {
              console.log(`Downloaded ${completed}/${totalFrames} frames...`);
            }
            resolve(true);
          });
        });
      })
      .on("error", (err) => {
        failed++;
        file.close();
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
        resolve(false);
      });
  });
}

async function run() {
  console.log(`Starting download of ${totalFrames} frames for Secret Garden Diamond Ring...`);
  const queue = Array.from({ length: totalFrames }, (_, i) => i + 1);

  const workers = Array.from({ length: concurrency }, async () => {
    while (queue.length > 0) {
      const idx = queue.shift();
      await downloadFrame(idx);
    }
  });

  await Promise.all(workers);
  console.log(`All done! Successfully downloaded ${completed} frames. Failed: ${failed}`);
}

run();
