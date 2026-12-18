const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
http
  .createServer((req, res) => {
    let f =
      new URL(req.url, "http://localhost").pathname.slice(1) || "index.html";
    if (
      !/^(vendor\/)?[\w.-]+\.(html|js|css|zip)$/.test(f) ||
      !fs.existsSync(f)
    ) {
      res.writeHead(404);
      return res.end();
    }
    res.setHeader(
      "Content-Type",
      {
        js: "text/javascript",
        css: "text/css",
        html: "text/html",
        zip: "application/zip",
      }[path.extname(f).slice(1)],
    );
    fs.createReadStream(f).pipe(res);
  })
  .listen(8743, "127.0.0.1");
