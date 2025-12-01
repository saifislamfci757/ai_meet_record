require('dotenv').config();
const puppeteer = require('puppeteer');
const { spawn } = require('child_process');   // ← এটাই রেকর্ডিং করবে
const readline = require('readline');
const fs = require('fs');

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


    // // Start CDP session
    // const session = await page.target().createCDPSession();
    // await session.send('Page.enable');
    // await session.send('Page.startScreencast', {
    //   format: 'jpeg',
    //   quality: 80,
    //   everyNthFrame: 1
    // });
  
    // const fileStream = fs.createWriteStream(`audio_${Date.now()}.webm`);
    // console.log("Recording system audio...");
    // session.on('Page.screencastFrame', async (event) => {
    //   // event.metadata includes audio
    //   if (event.metadata && event.metadata.audio) {
    //     fileStream.write(Buffer.from(event.metadata.audio, 'base64'));
    //   }
    //   await session.send('Page.screencastFrameAck', { sessionId: event.sessionId });
    // });
  
    // // Stop on Ctrl+C
    // process.on('SIGINT', async () => {
    //   console.log('Stopping recording...');
    //   fileStream.end();
    //   await session.detach();
    //   await browser.close();
    //   process.exit();
    // });

    

})();
