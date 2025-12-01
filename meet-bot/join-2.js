require('dotenv').config();
const puppeteer = require('puppeteer');
const fs = require('fs');

(async () => {

  const browser = await puppeteer.launch({
    headless: false,
    defaultViewport: null,
    args: [
      '--use-fake-ui-for-media-stream',
      '--auto-select-desktop-capture-source=Meet Audio',
      '--no-sandbox'
    ]
  });

  const page = await browser.newPage();

  await page.goto(process.env.MEET_LINK, { waitUntil: "networkidle2" });

  // Turn off mic + camera
  await page.keyboard.down('Control');
  await page.keyboard.press('D');
  await page.keyboard.press('E');
  await page.keyboard.up('Control');

  console.log("Mic & Camera Disabled");

  // Join button
  try {
    const joinBtn = await page.waitForSelector('button[aria-label="Join now"], div[role="button"] span:contains("Join")', { timeout: 15000 });
    await joinBtn.click();
  } catch { console.log("Join manually"); }

  console.log("Joined Meeting");

  // Start CDP session
  const session = await page.target().createCDPSession();
  await session.send('Page.enable');
  await session.send('Page.startScreencast', {
    format: 'jpeg',
    quality: 80,
    everyNthFrame: 1
  });

  const fileStream = fs.createWriteStream(`audio_${Date.now()}.webm`);
  console.log("Recording system audio...");

  session.on('Page.screencastFrame', async (event) => {
    // event.metadata includes audio
    if (event.metadata && event.metadata.audio) {
      fileStream.write(Buffer.from(event.metadata.audio, 'base64'));
    }
    await session.send('Page.screencastFrameAck', { sessionId: event.sessionId });
  });

  // Stop on Ctrl+C
  process.on('SIGINT', async () => {
    console.log('Stopping recording...');
    fileStream.end();
    await session.detach();
    await browser.close();
    process.exit();
  });

})();
