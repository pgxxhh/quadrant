const express = require('express');
const path = require('path');
const fs = require('fs');
const app = express();
const port = process.env.PORT || 8080;

// Helper to resolve and verify static files
const getAssetPath = (fileName) => {
  const publicPath = path.resolve(process.cwd(), 'public', fileName);
  const rootPath = path.resolve(process.cwd(), fileName);
  
  if (fs.existsSync(publicPath)) {
    console.log(`[SEO Debug] Found ${fileName} in public/: ${publicPath}`);
    return publicPath;
  }
  if (fs.existsSync(rootPath)) {
    console.log(`[SEO Debug] Found ${fileName} in root: ${rootPath}`);
    return rootPath;
  }
  console.log(`[SEO Debug] ${fileName} not found in expected locations.`);
  return null;
};

/**
 * SEO & Search Engine Optimization
 * Explicitly serve sitemap and robots files with priority.
 */

app.get('/sitemap.xml', (req, res) => {
  const filePath = getAssetPath('sitemap.xml');
  if (filePath) {
    res.header('Content-Type', 'application/xml; charset=utf-8');
    return res.sendFile(filePath);
  }
  res.status(404).send('sitemap.xml not found');
});

app.get('/robots.txt', (req, res) => {
  const filePath = getAssetPath('robots.txt');
  if (filePath) {
    res.header('Content-Type', 'text/plain; charset=utf-8');
    return res.sendFile(filePath);
  }
  res.status(404).send('robots.txt not found');
});

// Serve static assets (Vite dist or public)
app.use(express.static(path.resolve(process.cwd(), 'public')));
app.use(express.static(process.cwd()));

/**
 * SPA Support
 * Catch-all route to serve index.html for any request that doesn't match a static file.
 */
app.get('*', (req, res) => {
  const indexPath = path.resolve(process.cwd(), 'index.html');
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.status(404).send('Application index not found');
  }
});

app.listen(port, () => {
  console.log(`Quadrant production server running on port ${port}`);
  console.log(`CWD: ${process.cwd()}`);
});
