const { chromium } = require("playwright-core"),
  assert = require("node:assert");
(async () => {
  let b = await chromium.launch({
    executablePath:
      process.env.BROWSER_PATH ||
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    let p = await b.newPage({ viewport: { width: 1280, height: 800 } }),
      errors = [];
    p.setDefaultTimeout(12000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 500));
    });
    await p.goto(
      require("node:url").pathToFileURL(
        require("path").resolve("Singularity.html"),
      ).href,
    );
    const click = (s) => p.click(s),
      key = (s) => p.keyboard.press(s),
      open = (s) => click("[data-page=" + s + "]");
    await click("#skip");
    await p.waitForTimeout(1200);
    await p.screenshot({ path: "preview.jpg", quality: 94 });
    await key("Space");
    await key("Space");
    await click("#audio");
    await click("#audio");
    await open("Launch");
    await click("#contents .gold");
    await open("Parameters");
    await p.selectOption("select", "M87*");
    await p.locator("input").nth(3).fill("1.5");
    await open("Science");
    await p.waitForSelector("#science span");
    console.log(await p.innerText("#science"));
    await key("Escape");
    await p.mouse.move(400, 300);
    await p.mouse.down();
    await p.mouse.move(510, 390);
    await p.mouse.up();
    await p.mouse.wheel(0, 100);
    await key("r");
    await key("c");
    await key("c");
    for (let m of [
      "Light rays",
      "Time dilation",
      "Planet destruction",
      "Free exploration",
      "Flyby",
      "Fall into black hole",
    ]) {
      await open("Experiences");
      await click("#contents button:text-is(" + JSON.stringify(m) + ")");
      await p.waitForTimeout(180);
    }
    await key("r");
    await open("Capture");
    let dl = p.waitForEvent("download", { timeout: 30000 });
    await click("text=Save PNG");
    const fs = require("node:fs");
    const still = fs.readFileSync(await (await dl).path());
    assert.equal(still.readUInt32BE(16), 3840);
    assert.ok(still.length > 100000);
    for (const sound of [false, true]) {
      if (sound) await click("#audio");
      await click("text=Record video");
      await p.waitForSelector("#recording");
      await p.waitForTimeout(sound ? 1100 : 150);
      dl = p.waitForEvent("download", { timeout: 20000 });
      await click("text=Stop & download");
      const video = await dl,
        bytes = fs.readFileSync(await video.path());
      console.log(
        video.suggestedFilename(),
        bytes.length,
        "bytes, sound",
        sound,
      );
      assert.ok(bytes.length > 1024);
      if (video.suggestedFilename().endsWith(".webm")) {
        assert.ok(bytes.includes("V_VP") || bytes.includes("V_AV1"));
        assert.equal(bytes.includes("A_OPUS"), sound);
      }
    }
    await key("Escape");
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(750);
    await p.screenshot({ path: "mobile.jpg" });
    console.log(errors);
    assert.equal(errors.length, 0);
  } finally {
    await b.close();
  }
})();
