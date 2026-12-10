import fs from "fs";

async function run() {
  const rawFolder = (process.env.GDRIVE_PORTFOLIO_FOLDER_ID || "").trim();
  const folderMatch = rawFolder.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  const folderId = folderMatch ? folderMatch[1] : rawFolder;
  const apiKey = (process.env.GDRIVE_API_KEY || "").trim();

  if (!folderId || !apiKey) {
    throw new Error("GDRIVE_PORTFOLIO_FOLDER_ID 또는 GDRIVE_API_KEY 시크릿이 비어 있습니다.");
  }

  console.log("Checking Google Drive folder ID:", folderId);

  const q = encodeURIComponent(
    `'${folderId}' in parents and name = 'je3_portfolio_backup.json' and trashed = false`
  );
  const listUrl = `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name,modifiedTime)&orderBy=modifiedTime%20desc&supportsAllDrives=true&includeItemsFromAllDrives=true&key=${apiKey}`;
  const listRes = await fetch(listUrl);
  const listJson = await listRes.json();

  if (listJson.error) {
    throw new Error("Google Drive API 오류: " + JSON.stringify(listJson.error));
  }

  const file = listJson.files && listJson.files[0];
  if (!file) {
    throw new Error(
      `폴더(${folderId}) 안에서 'je3_portfolio_backup.json'을 찾지 못했습니다. 구글 드라이브에서 [포트폴리오] 폴더를 '링크가 있는 모든 사용자(뷰어)'로 공유했는지 확인해 주세요!`
    );
  }

  const fileUrl = `https://www.googleapis.com/drive/v3/files/${file.id}?alt=media&key=${apiKey}`;
  const fileRes = await fetch(fileUrl);
  if (!fileRes.ok) {
    throw new Error(`파일 다운로드 실패 (HTTP ${fileRes.status})`);
  }

  const content = await fileRes.text();
  const parsed = JSON.parse(content);
  fs.writeFileSync("je3_portfolio_backup.json", content, "utf8");
  console.log("Downloaded backup:", file.name, file.modifiedTime);

  const targetHtml = fs.existsSync("index.html") ? "index.html" : "je3_portfolio.html";
  if (!fs.existsSync(targetHtml)) {
    throw new Error("index.html 파일을 찾을 수 없습니다.");
  }

  const html = fs.readFileSync(targetHtml, "utf8");
  const pattern = /(<textarea id="je3-portfolio-data"[^>]*>)([\s\S]*?)(<\/textarea>)/;
  if (!pattern.test(html)) {
    throw new Error("index.html이 옛날 버전이라 데이터 영역(je3-portfolio-data)이 없습니다. 최신 index.html을 한 번 업로드해 주세요!");
  }
  const formattedJson = "\n" + JSON.stringify(parsed, null, 2) + "\n  ";
  const updated = html.replace(
    pattern,
    (_, openTag, _oldBody, closeTag) => `${openTag}${formattedJson}${closeTag}`
  );
  fs.writeFileSync("index.html", updated, "utf8");
  console.log("Updated index.html successfully.");
}

  const formattedJson = "\n" + JSON.stringify(parsed, null, 2) + "\n  ";
  const updated = html.replace(
    dataTagRegex,
    (_, openTag, _oldBody, closeTag) => `${openTag}${formattedJson}${closeTag}`
  );
  fs.writeFileSync("index.html", updated, "utf8");
  console.log("Updated index.html successfully. Works count:", (parsed.selectedWorks || []).length);
}

run().catch((e) => {
  console.error("Sync failed:", e.message);
  process.exit(1);
});
