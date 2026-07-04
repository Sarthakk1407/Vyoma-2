const express = require('express');
const path = require('path');

const app = express();
const PORT = 5500;

app.use(express.static(path.join(__dirname)));

app.get('*', (req, res) => {
  const ext = path.extname(req.path);
  if (!ext) {

    const htmlPath = path.join(__dirname, req.path + '.html');
    res.sendFile(htmlPath, (err) => {
      if (err) res.sendFile(path.join(__dirname, 'index.html'));
    });
  } else {
    res.status(404).send('Not found');
  }
});

app.listen(PORT, () => {
  console.log(`\n  ⬡ Vyoma Frontend Server`);
  console.log(`  ──────────────────────`);
  console.log(`  → http://localhost:${PORT}`);
  console.log(`  → http://localhost:${PORT}/login`);
  console.log(`  → http://localhost:${PORT}/dashboard\n`);
});
