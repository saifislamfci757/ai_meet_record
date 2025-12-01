// slow-test.js - শুধু শিক্ষার জন্য এবং নিজের সাইটে টেস্ট করার জন্য
const https = require('https');
const http = require('http');

const target = process.argv[2] || 'https://arafshopbd.com/product/kalojira-fuler-modhu';

if (!target) {
  console.log("Usage: node slow-test.js https://arafshopbd.com/product/kalojira-fuler-modhu");
  process.exit();
}

console.log(`টেস্ট শুরু হলো: ${target}`);
console.log("প্রতি ৩ সেকেন্ডে একবার হিট করবে। Ctrl+C চেপে বন্ধ করো।\n");

function hit() {
  const client = target.startsWith('https') ? https : http;

  const start = Date.now();
  client.get(target, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
    console.log(`[${new Date().toLocaleTimeString()}] ✓ ${res.statusCode} | ${Date.now() - start}ms`);
  }).on('error', (err) => {
    console.log(`[${new Date().toLocaleTimeString()}] ✗ Error: ${err.message}`);
  });
}

// প্রতি ৩ সেকেন্ডে একবার
setInterval(hit, 1);

// প্রথমবার তৎক্ষণাৎ হিট
hit();
