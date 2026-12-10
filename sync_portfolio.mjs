import fs from "fs";

async function run() {
  const folderId = (process.env.GDRIVE_PORTFOLIO_FOLDER_ID || "").trim();
  const apiKey = (process.env.GDRIVE_API_KEY || "").trim();

  if (!folderId || !apiKey) {
    console.log("GDrive secrets not set yet; skipping remote fetch.");
    return;
  }

  const q = encodeURIComponent(
    `'${folderId}' in parents and name = 'je3_portfolio_backup.json' and trashed = false`
  );
  const listUrl = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime%20desc&key=${apiKey}`;
  const listRes = await fetch(listUrl);
  const listJson = await listRes.json();

  if (listJson.error) {
    console.log("Google Drive API message:", JSON.stringify(listJson.error));
    return;
  }

  const file = listJson.files && listJson.files[0];
  if (!file) {
    console.log("No je3_portfolio_backup.json found in folder.");
    return;
  }

  const fileUrl = `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media&key=${apiKey}`;
  const fileRes = await fetch(fileUrl);
  if (!fileRes.ok) {
    console.log("Failed to download file status:", fileRes.status);
    return;
  }

  const content = await fileRes.text();
  const parsed = JSON.parse(content);
  fs.writeFileSync("je3_portfolio_backup.json", content, "utf8");
  console.log("Downloaded backup:", file.name, file.modifiedTime);

  const targetHtml = fs.existsSync("index.html") ? "index.html" : "je3_portfolio.html";
  if (!fs.existsSync(targetHtml)) {
    console.log("No HTML file found to update.");
    return;
  }

  const html = fs.readFileSync(targetHtml, "utf8");
  const formattedJson = "\n" + JSON.stringify(parsed, null, 2) + "\n  ";
  const updated = html.replace(
    /(<textarea id="je3-portfolio-data"[^>]*>)([\s\S]*?)(<\/textarea>)/,
    (_, openTag, _oldBody, closeTag) => `${openTag}${formattedJson}${closeTag}`
  );
  fs.writeFileSync("index.html", updated, "utf8");
  console.log("Updated index.html successfully.");
}

run().catch((e) => {
  console.log("Sync notice:", e.message);
});
