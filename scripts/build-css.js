const { compile } = require("@tailwindcss/node");
const fs = require("fs");
const path = require("path");

(async () => {
  try {
    const css = "@import \"tailwindcss\";";
    const compiler = await compile(css, { base: process.cwd(), onDependency: () => {} });

    function getFiles(dir) {
      let results = [];
      const list = fs.readdirSync(dir);
      for (const file of list) {
        const full = path.join(dir, file);
        const stat = fs.statSync(full);
        if (stat && stat.isDirectory()) results = results.concat(getFiles(full));
        else results.push(full);
      }
      return results;
    }

    const files = getFiles(path.resolve(__dirname, "../src"));
    const candidates = new Set();
    for (const f of files) {
      if (f.endsWith(".css")) continue;
      const content = fs.readFileSync(f, "utf8");
      const words = content.match(/[\w\-/:.[\]%#(),]+/g) || [];
      words.forEach((w) => candidates.add(w));
    }

    const compiled = compiler.build(Array.from(candidates));

    const customStyles = `
:root {
  --bg-color: #fcfbf9;
  --text-color: #1c1917;
}

body {
  background-color: var(--bg-color);
  color: var(--text-color);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
}

@keyframes dragPulse {
  0%, 100% {
    transform: translateX(0);
    opacity: 0.8;
  }
  50% {
    transform: translateX(6px);
    opacity: 1;
  }
}

.animate-drag-pulse {
  animation: dragPulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
}

.no-scrollbar::-webkit-scrollbar {
  display: none;
}
.no-scrollbar {
  -ms-overflow-style: none;
  scrollbar-width: none;
}
`;

    const outputPath = path.resolve(__dirname, "../src/app/globals.css");
    fs.writeFileSync(outputPath, compiled + "\n" + customStyles);
    console.log(`Successfully compiled Tailwind CSS + Custom Styles (${compiled.length} bytes) to ${outputPath}`);
  } catch (err) {
    console.error("Error compiling Tailwind CSS:", err);
    process.exit(1);
  }
})();
