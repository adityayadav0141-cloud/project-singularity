const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    executablePath:
      process.env.BROWSER_PATH ||
      "C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
    p.setDefaultTimeout(15000);
    const errors = [];
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    p.on("console", (m) => {
      if (m.type() === "error") {
        console.log(m.text().slice(0, 1200));
        errors.push(m.text());
      }
    });
    await p.goto(
      process.env.SIM_URL ||
        require("node:url").pathToFileURL(
          require("path").resolve("Singularity.html"),
        ).href,
    );
    const click = (s) => p.click(s),
      key = (k) => p.keyboard.press(k),
      wait = (t) => p.waitForTimeout(t),
      shot = (n) => p.screenshot({ path: "rogue-" + n + ".jpg", quality: 94 });
    await click("#skip");
    await click("[data-page=Experiences]");
    await click('#contents button:text-is("Rogue Black Hole")');
    await wait(1700);
    await shot("approach");
    console.log(await p.innerText("#readings"));
    await key("Space");
    await wait(300);
    const metrics = await p.innerText("#readings");
    await wait(300);
    assert.equal(await p.innerText("#readings"), metrics);
    await key("Space");
    await click("[data-page=Parameters]");
    await p.locator('input[aria-label="Time scale"]').fill("4");
    await click("[data-page=Parameters]");
    await p.waitForFunction(
      () =>
        parseFloat(
          document.querySelector("#readings div:nth-child(4) span").textContent,
        ) > 23,
    );
    await shot("encounter");
    await p.waitForFunction(
      () =>
        parseFloat(
          document.querySelector("#readings div:nth-child(7) span").textContent,
        ) > 1,
    );
    await shot("burst");
    await key("Space");
    console.log(await p.innerText("#readings"));
    await key("g");
    await wait(300);
    assert.match(await p.innerText("#power"), /fictional/);
    await key("g");
    await key("t");
    for (let i = 0; i < 6; i++) {
      await key("v");
      await wait(900);
      console.log(await p.innerText("#view"));
      if (i === 3) await shot("surface");
    }
    await key("Space");
    await p.keyboard.down("w");
    await wait(400);
    await p.keyboard.up("w");
    assert.match(await p.innerText("#pilot"), /Manual/);
    await click("[data-page=Launch]");
    await click("text=Restart demonstration");
    await wait(350);
    assert.match(await p.innerText("#pilot"), /Autopilot/);
    await key("r");
    await wait(600);
    assert.ok(await p.isHidden("#flight"));
    assert.equal(errors.length, 0);
    console.log("Rogue controls and demo passed");
  } finally {
    await b.close();
  }
})();
