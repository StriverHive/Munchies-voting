// Branded "Winner Report" PDF for the winners history export.
const fs = require("fs");
const path = require("path");
const PDFDocument = require("pdfkit");

const C = {
  pink: "#ED088B",
  pinkDark: "#9C065C",
  pinkTint: "#FFF5F9",
  pinkSoft: "#FFE0EF",
  navy: "#093981",
  ink: "#062C69",
  text: "#0F172A",
  muted: "#667085",
  border: "#E7EAF2",
  surface: "#F7F8FC",
  white: "#FFFFFF",
  gray: "#98A2B3",
};

const LOGO = path.join(__dirname, "../../client/public/munchies-logo.png");
const PAGE = { w: 595.28, h: 841.89, m: 40 };
const CONTENT_W = PAGE.w - PAGE.m * 2;
const BOTTOM = PAGE.h - 56;

const pad = (n) => String(n).padStart(2, "0");
const fmtDate = (d) => {
  if (!d) return "";
  const x = new Date(d);
  return `${pad(x.getDate())}/${pad(x.getMonth() + 1)}/${x.getFullYear()} ${pad(x.getHours())}:${pad(x.getMinutes())}`;
};
const fullName = (n) => (n ? `${n.firstName || ""} ${n.lastName || ""}`.trim() : "");

const branchStatus = (loc) => {
  if (loc.winner) return loc.winner.isAuto ? { text: "AUTO WINNER", kind: "auto" } : { text: "ANNOUNCED", kind: "announced" };
  const top = (loc.nominees || [])[0];
  if (top && top.locationVotes > 0) return { text: "TIE · PENDING", kind: "tie" };
  return { text: "NO VOTES", kind: "none" };
};

function pill(doc, x, y, text, kind) {
  const styles = {
    announced: { bg: C.pink, fg: C.white, stroke: null },
    auto: { bg: C.white, fg: C.navy, stroke: C.navy },
    tie: { bg: "#FFF4E5", fg: "#B54708", stroke: null },
    none: { bg: C.surface, fg: C.muted, stroke: C.border },
  }[kind];
  doc.font("Helvetica-Bold").fontSize(7);
  const w = doc.widthOfString(text, { characterSpacing: 0.6 }) + 14;
  doc.roundedRect(x - w, y, w, 15, 7.5);
  if (styles.stroke) doc.fillAndStroke(styles.bg, styles.stroke);
  else doc.fill(styles.bg);
  doc.fillColor(styles.fg).text(text, x - w, y + 4.5, { width: w, align: "center", characterSpacing: 0.6, lineBreak: false });
}

function bar(doc, x, y, w, h, pct, color, track) {
  doc.roundedRect(x, y, w, h, h / 2).fill(track);
  const fw = Math.max(0, Math.min(1, pct / 100)) * w;
  if (fw > 0) doc.roundedRect(x, y, Math.max(fw, h), h, h / 2).fill(color);
}

function header(doc, label, generatedAt) {
  const top = PAGE.m - 8;
  if (fs.existsSync(LOGO)) {
    // The logo PNG has wide transparent padding: clip to the artwork.
    const scale = 0.33;
    doc.save();
    doc.rect(PAGE.m, top, 135, 68).clip();
    doc.image(LOGO, PAGE.m - 85 * scale, top - 58 * scale, { width: 612 * scale });
    doc.restore();
  } else {
    doc.font("Helvetica-Bold").fontSize(22).fillColor(C.pink).text("munchies", PAGE.m, top + 18);
  }

  const rx = PAGE.m + 150;
  const rw = CONTENT_W - 150;
  doc.font("Helvetica-Bold").fontSize(8).fillColor(C.pink)
    .text("OFFICIAL RESULTS", rx, top + 8, { width: rw, align: "right", characterSpacing: 1.6 });
  doc.font("Helvetica-Bold").fontSize(24).fillColor(C.ink)
    .text("Winner Report", rx, top + 20, { width: rw, align: "right" });
  doc.font("Helvetica").fontSize(9.5).fillColor(C.muted)
    .text(label, rx, top + 49, { width: rw, align: "right", ellipsis: true, lineBreak: false });
  doc.fontSize(8).fillColor(C.gray)
    .text(`Generated ${fmtDate(generatedAt)}`, rx, top + 62, { width: rw, align: "right" });

  const gy = top + 82;
  const grad = doc.linearGradient(PAGE.m, gy, PAGE.m + CONTENT_W, gy);
  grad.stop(0, C.pink).stop(1, C.navy);
  doc.roundedRect(PAGE.m, gy, CONTENT_W, 4, 2).fill(grad);
  return gy + 20;
}

function statTiles(doc, y, stats) {
  const gap = 10;
  const w = (CONTENT_W - gap * 3) / 4;
  stats.forEach((s, i) => {
    const x = PAGE.m + i * (w + gap);
    doc.roundedRect(x, y, w, 58, 10).fillAndStroke(i === 0 ? C.ink : C.surface, i === 0 ? C.ink : C.border);
    doc.roundedRect(x + 12, y + 12, 18, 3, 1.5).fill(i === 0 ? C.pink : C.navy);
    doc.font("Helvetica-Bold").fontSize(20).fillColor(i === 0 ? C.white : C.ink)
      .text(String(s.value), x + 12, y + 20, { width: w - 24, lineBreak: false });
    doc.font("Helvetica").fontSize(8).fillColor(i === 0 ? "#C7D2FE" : C.muted)
      .text(s.label.toUpperCase(), x + 12, y + 43, { width: w - 24, characterSpacing: 0.8, lineBreak: false });
  });
  return y + 58 + 22;
}

function voteBanner(doc, y, vote) {
  doc.roundedRect(PAGE.m, y, CONTENT_W, 40, 10).fill(C.navy);
  doc.roundedRect(PAGE.m, y, 6, 40, 3).fill(C.pink);
  doc.font("Helvetica-Bold").fontSize(12.5).fillColor(C.white)
    .text(vote.name || "Untitled vote", PAGE.m + 18, y + 9, { width: CONTENT_W - 190, ellipsis: true, lineBreak: false });
  doc.font("Helvetica").fontSize(8).fillColor("#C7D2FE")
    .text(`${fmtDate(vote.startAt)}  —  ${fmtDate(vote.endAt)}`, PAGE.m + 18, y + 25, { width: CONTENT_W - 190, lineBreak: false });
  doc.font("Helvetica-Bold").fontSize(8).fillColor(C.white)
    .text(`${vote.totalBallots || 0} BALLOTS · ${vote.totalVoters || 0} VOTERS`, PAGE.m, y + 16, { width: CONTENT_W - 16, align: "right", characterSpacing: 0.6, lineBreak: false });
  return y + 40 + 12;
}

const branchHeight = (loc) => {
  const runners = (loc.nominees || []).filter((n) => n.locationVotes > 0).slice(0, 3).length;
  return 34 + 54 + (runners ? 18 + runners * 17 : 0) + 12;
};

function branchCard(doc, y, loc) {
  const h = branchHeight(loc);
  const x = PAGE.m;
  doc.roundedRect(x, y, CONTENT_W, h, 10).fillAndStroke(C.white, C.border);

  doc.font("Helvetica-Bold").fontSize(11).fillColor(C.text)
    .text(loc.name || "Branch", x + 16, y + 13, { width: CONTENT_W - 220, ellipsis: true, lineBreak: false });
  const nameW = Math.min(doc.widthOfString(loc.name || "Branch"), CONTENT_W - 220);
  if (loc.code) {
    doc.font("Helvetica-Bold").fontSize(7);
    const cw = doc.widthOfString(loc.code) + 10;
    doc.roundedRect(x + 22 + nameW, y + 13, cw, 13, 4).fill(C.surface);
    doc.fillColor(C.muted).text(loc.code, x + 22 + nameW, y + 16.5, { width: cw, align: "center", lineBreak: false });
  }
  const status = branchStatus(loc);
  pill(doc, x + CONTENT_W - 16, y + 12, status.text, status.kind);

  const wy = y + 34;
  doc.roundedRect(x + 12, wy, CONTENT_W - 24, 46, 8).fill(loc.winner ? C.pinkTint : C.surface);
  if (loc.winner) {
    const w = loc.winner;
    doc.circle(x + 36, wy + 23, 13).fill(C.pink);
    doc.circle(x + 36, wy + 23, 9).lineWidth(1.2).stroke(C.white);
    doc.font("Helvetica-Bold").fontSize(10).fillColor(C.white).text("1", x + 30, wy + 18, { width: 12, align: "center", lineBreak: false });

    doc.font("Helvetica-Bold").fontSize(7).fillColor(C.pinkDark)
      .text("WINNER", x + 58, wy + 9, { characterSpacing: 1.2, lineBreak: false });
    doc.font("Helvetica-Bold").fontSize(13).fillColor(C.ink)
      .text(fullName(w), x + 58, wy + 19, { width: 200, ellipsis: true, lineBreak: false });
    doc.font("Helvetica").fontSize(8).fillColor(C.muted)
      .text(w.employeeId || "", x + 58, wy + 34, { width: 200, lineBreak: false });

    const sx = x + 280;
    const sw = CONTENT_W - 24 - 280 + 12 - 16;
    doc.font("Helvetica-Bold").fontSize(16).fillColor(C.pink)
      .text(`${w.locationPercentage.toFixed(1)}%`, sx, wy + 8, { width: sw, align: "right", lineBreak: false });
    doc.font("Helvetica").fontSize(8).fillColor(C.muted)
      .text(`${w.locationVotes} of ${loc.totalVotes} votes`, sx, wy + 10, { width: sw - 62, align: "right", lineBreak: false });
    bar(doc, sx, wy + 31, sw, 6, w.locationPercentage, C.pink, C.pinkSoft);
  } else {
    doc.font("Helvetica-Bold").fontSize(10).fillColor(C.muted)
      .text(status.kind === "tie" ? "Tied at the top — winner not announced yet" : "No votes were cast for this branch", x + 28, wy + 13, { lineBreak: false });
    doc.font("Helvetica").fontSize(8).fillColor(C.gray)
      .text(`${loc.totalVotes || 0} votes in total`, x + 28, wy + 27, { lineBreak: false });
  }

  const runners = (loc.nominees || []).filter((n) => n.locationVotes > 0).slice(0, 3);
  if (runners.length) {
    let ry = wy + 46 + 12;
    doc.font("Helvetica-Bold").fontSize(7).fillColor(C.muted)
      .text("TOP NOMINEES", x + 16, ry, { characterSpacing: 1, lineBreak: false });
    ry += 15;
    runners.forEach((n, i) => {
      doc.font("Helvetica-Bold").fontSize(8).fillColor(i === 0 ? C.pink : C.gray)
        .text(`${i + 1}`, x + 16, ry, { width: 10, lineBreak: false });
      doc.font(i === 0 ? "Helvetica-Bold" : "Helvetica").fontSize(9).fillColor(C.text)
        .text(fullName(n), x + 30, ry - 0.5, { width: 170, ellipsis: true, lineBreak: false });
      bar(doc, x + 210, ry + 2, CONTENT_W - 320, 5, n.locationPercentage, i === 0 ? C.navy : C.gray, C.surface);
      doc.font("Helvetica").fontSize(8).fillColor(C.muted)
        .text(`${n.locationVotes} · ${n.locationPercentage.toFixed(0)}%`, x + CONTENT_W - 100, ry, { width: 84, align: "right", lineBreak: false });
      ry += 17;
    });
  }
  return y + h + 10;
}

function footers(doc) {
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    // Footer sits inside the bottom margin; without this pdfkit adds a blank page
    doc.page.margins.bottom = 0;
    const y = PAGE.h - 36;
    doc.moveTo(PAGE.m, y - 8).lineTo(PAGE.w - PAGE.m, y - 8).lineWidth(0.6).stroke(C.border);
    doc.font("Helvetica-Bold").fontSize(7.5).fillColor(C.pink)
      .text("MUNCHIES VOTING", PAGE.m, y, { characterSpacing: 1, lineBreak: false, continued: true })
      .font("Helvetica").fillColor(C.gray).text("  ·  Winner Report  ·  Confidential", { characterSpacing: 0, lineBreak: false });
    doc.font("Helvetica").fontSize(7.5).fillColor(C.gray)
      .text(`Page ${i + 1} of ${range.count}`, PAGE.m, y, { width: CONTENT_W, align: "right", lineBreak: false });
  }
}

// Streams the PDF into `out` (an HTTP response or any writable stream).
function writeWinnersPdf(out, history, label) {
  const doc = new PDFDocument({ size: "A4", margin: PAGE.m, bufferPages: true, info: { Title: "Winner Report", Author: "Munchies Voting" } });
  doc.pipe(out);

  let y = header(doc, label || "All months · All branches", new Date());

  const branches = history.flatMap((h) => h.locations);
  y = statTiles(doc, y, [
    { label: "Polls", value: history.length },
    { label: "Branches", value: branches.length },
    { label: "Winners", value: branches.filter((l) => l.winner).length },
    { label: "Votes cast", value: branches.reduce((s, l) => s + (l.totalVotes || 0), 0) },
  ]);

  if (!history.length) {
    doc.roundedRect(PAGE.m, y, CONTENT_W, 90, 12).fillAndStroke(C.surface, C.border);
    doc.font("Helvetica-Bold").fontSize(13).fillColor(C.ink)
      .text("No completed votes match these filters", PAGE.m, y + 30, { width: CONTENT_W, align: "center" });
    doc.font("Helvetica").fontSize(9).fillColor(C.muted)
      .text("Try another month or choose All branches.", PAGE.m, y + 50, { width: CONTENT_W, align: "center" });
  }

  history.forEach(({ vote, locations }) => {
    const first = locations[0];
    if (y + 52 + (first ? branchHeight(first) : 0) > BOTTOM) {
      doc.addPage();
      y = PAGE.m;
    }
    y = voteBanner(doc, y, vote);
    locations.forEach((loc) => {
      if (y + branchHeight(loc) > BOTTOM) {
        doc.addPage();
        y = PAGE.m;
      }
      y = branchCard(doc, y, loc);
    });
    y += 8;
  });

  footers(doc);
  doc.end();
}

module.exports = { writeWinnersPdf };
