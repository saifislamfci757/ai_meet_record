require('dotenv').config();
const puppeteer = require('puppeteer');

const fs = require('fs');
const readline = require('readline');
const { getStream } = require('puppeteer-stream');

const delay = (ms) => new Promise(res => setTimeout(res, ms));

console.log(require('puppeteer-stream'));

(async () => {
  console.log('Google Meet Silent Recording Bot শুরু হচ্ছে...');

  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
    userDataDir: './user_data',
    args: [
      '--no-sandbox',
      '--use-fake-ui-for-media-stream',
      '--mute-audio',                           // নিজের মাইক মিউট
      '--disable-infobars',
      '--disable-blink-features=AutomationControlled',
      '--start-maximized',
      '--auto-select-desktop-capture-source=Entire screen', // গুরুত্বপূর্ণ!
      '--allow-unchecked-unsafe-redirects'
    ]
  });

  const page = await browser.newPage();

  // লগইন স্কিপ করার জন্য
  await page.goto(process.env.MEET_LINK || 'https://meet.google.com/xxx-xxxx-xxx');
  await delay(8000);

  // লগইন লাগলে ম্যানুয়ালি করতে বলো
  if (page.url().includes('accounts.google.com')) {
    console.log('Google অ্যাকাউন্টে লগইন করো। শেষ হলে Enter চাপো...');
    await new Promise(resolve => {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      rl.question('লগইন হয়েছে? Enter চাপো → ', () => { rl.close(); resolve(); });
    });
  }

  await delay(3000);

  // মাইক + ক্যাম অফ (Ctrl+D, Ctrl+E)
  await page.keyboard.down('Control');
  await page.keyboard.press('D');
  await page.keyboard.press('E');
  await page.keyboard.up('Control');
  await delay(3000);

  // র‍্যান্ডম নাম
  const names = ["Silent Listener", "Meeting Recorder", "Guest Observer", "Audio Bot"];
  const botName = names[Math.floor(Math.random() * names.length)];
  try {
    const nameInput = await page.$('input[aria-label="Your name"]');
    if (nameInput) {
      await nameInput.click();
      await page.keyboard.down('Control');
      await page.keyboard.press('A');
      await page.keyboard.press('Backspace');
      await page.keyboard.up('Control');
      await page.type('input[aria-label="Your name"]', botName);
      await page.keyboard.press('Enter');
      console.log(`নাম সেট করা হয়েছে: ${botName}`);
    }
  } catch (e) { 
    console.log("নাম সেট করা যায়নি, স্কিপ করা হলো");
   }

  await delay(2000);

  // Join button click
  try {
  
    await page.click('span >> text="Ask to join"');
    console.log("মিটিং-এ জয়েন করা হচ্ছে...");
  } catch (e) {
    console.log("Join বাটন পাওয়া যায়নি। ম্যানুয়ালি Join করো...");
  }

  await delay(1000); // মিটিং-এ ঢোকার জন্য ওয়েট

  // এখান থেকে রেকর্ডিং শুরু হবে (সবার অডিও + ভিডিও)
  const stream = await getStream(page, {
    audio: true,
    video: true,
    mimeType: 'video/webm;codecs=vp9,opus' // Google Meet-এর জন্য সেরা
  });


  const fileName = `meet_recording_${new Date().toISOString().replace(/[:.]/g, '-')}.webm`;
  const file = fs.createWriteStream(fileName);
  stream.pipe(file);

  console.log(`রেকর্ডিং শুরু হয়েছে! ফাইল: ${fileName}`);
  console.log("বন্ধ করতে Ctrl+C চাপো...");

  // Ctrl+C দিলে সুন্দরভাবে বন্ধ হবে
  process.on('SIGINT', async () => {
    console.log('\nরেকর্ডিং বন্ধ করা হচ্ছে...');
    stream.destroy();
    file.end();
    await delay(2000);
    await browser.close();
    console.log(`রেকর্ডিং সেভ হয়েছে: ${fileName}`);
    process.exit(0);
  });

})();
