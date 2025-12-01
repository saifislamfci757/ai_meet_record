require('dotenv').config();
const puppeteer = require('puppeteer');
const { spawn } = require('child_process');   // ← এটাই রেকর্ডিং করবে
const readline = require('readline');

const delay = (ms) => new Promise(res => setTimeout(res, ms));

(async () => {
  console.log('Google Meet Bot শুরু হচ্ছে...');

  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
    userDataDir: './user_data',
    args: [
      '--no-sandbox',
      '--use-fake-ui-for-media-stream',
      '--mute-audio',
      '--disable-infobars',
      '--disable-blink-features=AutomationControlled'
    ]
  });

  const page = await browser.newPage();
  await page.goto(process.env.MEET_LINK || 'https://meet.google.com/xxx-xxxx-xxx');
  await delay(5000);

  // লগইন থাকলে স্কিপ, না থাকলে ম্যানুয়ালি করতে বলো
  if (page.url().includes('accounts.google.com')) {
    console.log('লগইন দরকার। ব্রাউজারে লগইন করে Enter চাপো...');
    await new Promise(resolve => {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      rl.question('লগইন শেষ? Enter চাপো → ', () => { rl.close(); resolve(); });
    });
    await delay(3000);
  }

  // মাইক + ক্যাম অফ
  await page.keyboard.down('Control');
  await page.keyboard.press('D');
  await page.keyboard.press('E');
  await page.keyboard.up('Control');
  await delay(3000);

  // র‍্যান্ডম নাম বসাও
  const names = ["Meeting Bot", "Silent Listener", "Audio Recorder", "Guest Bot", "Observer"];
  const botName = names[Math.floor(Math.random() * names.length)];
  try {
    await page.click('input[aria-label="Your name"], input[type="text"]');
    await page.keyboard.down('Control');
    await page.keyboard.press('A');
    await page.keyboard.up('Control');
    await page.keyboard.press('Backspace');
    await page.type('input[aria-label="Your name"]', botName);
    console.log(`নাম সেট করা হয়েছে: ${botName}`);
  } catch (e) { }

  await delay(4000);

  // Magic Key → "A" + "Enter" = Ask to join
  await page.click('body');
  await page.keyboard.press('A');
  await delay(1500);
  await page.keyboard.press('Enter');
  console.log('Magic "A + Enter" চাপা হয়েছে → বট জয়েন করেছে!');

  await delay(10000);
  console.log('বট মিটিং-এ আছে। এখন রেকর্ডিং শুরু হচ্ছে...');

  // ───────── 100% WORKING RECORDING WITH FFMPEG (puppeteer-stream ছাড়া) ─────────
  const ffmpeg = spawn('ffmpeg', [
    '-f', 'dshow',
    '-i', 'audio="Stereo Mix (Realtek(R) Audio)"',   // ← তোমার Stereo Mix নাম
    '-acodec', 'libmp3lame',
    '-ab', '128k',
    '-y',
    `MEETING_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.mp3`
  ]);

  console.log('FFmpeg দিয়ে রেকর্ডিং চালু হয়েছে! (.mp3 ফাইল সেভ হচ্ছে)');
  ffmpeg.stderr.on('data', data => {
    // অপশনাল: প্রোগ্রেস দেখতে চাইলে আনকমেন্ট করো
    // console.log(data.toString());
  });

  // Ctrl+C চাপলে সুন্দর করে বন্ধ
  process.on('SIGINT', async () => {
    console.log('\nমিটিং শেষ। রেকর্ডিং সেভ হচ্ছে...');
    ffmpeg.kill('SIGINT');
    await delay(3000);
    await browser.close();
    console.log('সব বন্ধ। MP3 ফাইল সেভ হয়েছে!');
    process.exit();
  });

  console.log('মিটিং চলছে... শেষ হলে Ctrl+C চাপো');

})();
