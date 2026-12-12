const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), ui = fs.readFileSync(__dirname + "/../js/phone-ui.js", "utf8");
test("查手机相册：聊天里发过的照片编号交给模型对号，对上就用原图；也能手动换图", () => {
  assert.ok(/const _chatPh = key === "album" \? phoneChatPhotos\(char\.id\)/.test(app));
  assert.ok(/return m \? \{ \.\.\.rest, imageRef: m\.ref \} : rest;/.test(app));
  assert.ok(/onSetPhotoImage: _v\(setKeptPhotoImage\)/.test(app) && /chatPhotosFor: phoneChatPhotos/.test(app));
  assert.ok(/"data-wk": "palbumswap"/.test(ui) && /onSetPhotoImage\(photo, sig\(photo\), c\.ref\)/.test(ui));
});
