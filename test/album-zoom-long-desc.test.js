const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
assert(/"data-wk": "albumzoom", onClick: \(\) => setZoom\(null\), style: \{ [^}]*overflowY: "auto"/.test(s), "大图那层能滑");
assert(/maxHeight: "60vh", display: "flex", justifyContent: "center" \} \}, h\(AlbumPhoto, \{ photo: zoom, full: true \}\)/.test(s), "图最多六成屏高");
assert(/function AlbumZoomDesc/.test(s) && /WebkitLineClamp: 3/.test(s), "说明默认三行");
console.log("ok");
