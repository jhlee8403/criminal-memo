import {fitDetentionTokens} from './detention-layout.js';
import {chargeCheckNotes,fitChargeCheckNotes} from './charge-check-notes.js';
import {formatMemoDate} from './date-display.js';
import { PDFDocument, rgb, pushGraphicsState, popGraphicsState, scale } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import Tesseract from "tesseract.js";
import { fitOverlayMarks, fitDisqualificationMarks, markFontMetrics, markTextRects, markFitRects } from "./mark-layout.js";
import { assessFirstHearing } from "./first-hearing.js";
import {
  counselText,
  numbered,
  detentionGlyphs,
  ageMarks,
  juvenileGlyphs,
  juryGlyph,
  complaintMarks,
  mandatoryGlyphs, juryGlyphs, memoChargeLines,
  redactResidentNumbers, criminalRecordText, disqualificationGlyphs,
} from "./core.js";
export const bytes = (b64) =>
  Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
export const boxes = {
  // Measured case cell x=69.203..176.665, y=43.872..100.570 pt.
  caseNumber: [74, 47.7, 97, 27],
  defendants: [33, 128, 140, 111],
  charges: [180, 78, 151, 161],
  prosecutor: [385, 48, 112, 22],
  counsel: [385, 78, 112, 20],
  filingDate: [231, 247, 230, 20],
  // New first-row cell x=29.744..106.263, y=562.305..681.455 pt.
  firstHearing: [34, 573, 67, 44],
  detention: [537, 48, 25, 22],
  juvenile: markFitRects.juvenile,
  jury: markFitRects.jury,
  mandatory: markFitRects.mandatory,
  disqualification: markFitRects.disqualification,
  records: [340, 130, 171, 106],
  // Measured printed labels/cell rules in the unchanged 595 x 841 pt original.
  // Top-origin ellipse bounds; stay within x=516.442..565.496 and each row.
  opposition: [517.1, 149, 47.4, 21.4],
  complaint: [517.2, 126.2, 31.5, 20.6],
};
class LocalCMapReaderFactory {
  async fetch({ name }) {
    const data = window.CM_DOCUMENTS.cmaps[name + ".bcmap"];
    if (!data) throw Error("내장 CMap이 없습니다: " + name);
    return { cMapData: bytes(data), compressionType: 1 };
  }
}
class LocalStandardFontDataFactory {
  async fetch({ filename }) {
    const data = window.CM_DOCUMENTS.standardFonts[filename];
    if (!data) throw Error("내장 PDF 기본 글꼴이 없습니다: " + filename);
    return bytes(data);
  }
}
export class PDFInputService {
  static async open(file) {
    if (file.size > 50 * 1024 * 1024)
      throw Error("50MB 이하 PDF를 선택하세요.");
    const buffer = await file.arrayBuffer();
    return this.fromBytes(new Uint8Array(buffer));
  }
  static async fromBytes(data) {
    const pdf = await window.pdfjsLib.getDocument({
      data: data.slice(),
      isEvalSupported: false,
      useSystemFonts: false,
      disableAutoFetch: true,
      useWorkerFetch: false,
      CMapReaderFactory: LocalCMapReaderFactory,
      StandardFontDataFactory: LocalStandardFontDataFactory,
    }).promise;
    if (pdf.numPages < 1 || pdf.numPages > 100) {
      await pdf.destroy();
      throw Error("1~100페이지 PDF만 지원합니다.");
    }
    return pdf;
  }
}
export class PDFTextExtractor {
  static async page(page) {
    const content = await page.getTextContent();
    const view = page.getViewport({ scale: 1 });
    const items = content.items
      .filter((i) => i.str?.trim())
      .map((i) => {
        const [x, y] = view.convertToViewportPoint(
          i.transform[4],
          i.transform[5],
        );
        return { str: i.str, x, y, w: i.width, h: i.height };
      });
    const rows = [];
    for (const i of items.sort((a, b) => a.y - b.y || a.x - b.x)) {
      let row = rows.find(
        (r) => Math.abs(r.y - i.y) < Math.max(2, Math.min(i.h, 10) * 0.3),
      );
      if (!row) {
        row = { y: i.y, items: [] };
        rows.push(row);
      }
      row.items.push(i);
    }
    const lines = rows
      .sort((a, b) => a.y - b.y)
      .map((r) => ({
        y: r.y,
        text: redactResidentNumbers(r.items
          .sort((a, b) => a.x - b.x)
          .map((i) => i.str)
          .join(" ")),
      }));
    const safeText=redactResidentNumbers(lines.map(l=>l.text).join("\n"));
    const safeLines=safeText.split("\n");
    return {
      text: safeText,
      lines: lines.map((line,i)=>({...line,text:safeLines[i]})),
      width: view.width,
      height: view.height,
    };
  }
  static async render(page, scale = 2) {
    const view = page.getViewport({
      scale: Math.min(
        scale,
        2800 /
          Math.max(page.view[2] - page.view[0], page.view[3] - page.view[1]),
      ),
    });
    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(view.width);
    canvas.height = Math.ceil(view.height);
    await page.render({
      canvasContext: canvas.getContext("2d"),
      viewport: view,
    }).promise;
    return canvas;
  }
}
export class OCRService {
  constructor(progress = () => {}) {
    this.progress = progress;
    this.worker = null;
    this.url = null;
  }
  async init() {
    if (this.worker) return;
    this.url = URL.createObjectURL(
      new Blob([window.CM_OCR_WORKER], { type: "application/javascript" }),
    );
    this.worker = await Tesseract.createWorker("kor+eng", 1, {
      workerPath: this.url,
      workerBlobURL: false,
      corePath: "cm-local://unused.js",
      langPath: "cm-local://lang",
      cacheMethod: "none",
      gzip: true,
      logger: (m) => this.progress(m.status, m.progress),
      errorHandler: (e) => this.progress(String(e), 0),
    });
  }
  async recognize(canvas) {
    await this.init();
    const { data } = await this.worker.recognize(canvas);
    if (!data.text.trim()) throw Error("OCR에서 텍스트를 읽지 못했습니다.");
    return data;
  }
  async close() {
    if (this.worker) await this.worker.terminate();
    if (this.url) URL.revokeObjectURL(this.url);
    this.worker = null;
    this.url = null;
  }
}
export async function analyze(
  pdf,
  { forceOCR = false, progress = () => {} } = {},
) {
  const pages = [], warnings = [],
    ocr = new OCRService(progress);
  let usedOCR = false;
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      progress(`페이지 ${n}/${pdf.numPages}`, 0);
      const page = await pdf.getPage(n);
      let result;
      try { result = await PDFTextExtractor.page(page); }
      catch (error) { result = {text:"",lines:[],height:page.getViewport({scale:1}).height}; warnings.push(`페이지 ${n}: 텍스트 추출 실패 · ${error.message}`); }
      if (forceOCR || result.text.replace(/[^\p{L}\p{N}]/gu, "").length < 20) {
        try {
        const data = await ocr.recognize(
          await PDFTextExtractor.render(page, 3),
        );
        result = {
          ...result,
          text: redactResidentNumbers(data.text),
          lines: redactResidentNumbers(data.text).split("\n").map((text, i) => ({ text, y: i * 12 })),
          ocr: true,
          confidence: data.confidence,
        };
        usedOCR = true;
        } catch (error) { warnings.push(`페이지 ${n}: OCR 추출 실패 · ${error.message}`); }
      }
      pages.push(result);
    }
  } finally {
    await ocr.close();
  }
  return { pages, usedOCR, warnings, text: pages.map((p) => p.text).join("\n") };
}
export class MemoPDFRenderer {
  static async render(draft, { templateBytes, firstHearing, caseNumber } = {}) {
    const hearing = assessFirstHearing(firstHearing);
    if (hearing.error) throw Error(hearing.error);
    const glyphs = detentionGlyphs(draft.defendants, {partial:true});
    const doc = await PDFDocument.load(
      templateBytes ?? bytes(window.CM_DOCUMENTS.template),
    );
    if (doc.getPageCount() !== 2) throw Error("내장 원본 양식은 정확히 2페이지여야 합니다.");
    const fontData = bytes(window.CM_DOCUMENTS.font);
    doc.registerFontkit(fontkit);
    const font = await doc.embedFont(fontData, { subset: false });
    const mono = await doc.embedFont("Courier");
    const page = doc.getPage(0),
      { width, height } = page.getSize();
    if (
      Math.abs(width - 595) > 1 ||
      Math.abs(height - 841) > 1 ||
      page.getRotation().angle !== 0
    )
      throw Error("양식 크기/회전이 분석한 좌표와 다릅니다.");
    const draw = (value, key) => {
      if (!value) return;
      const [x, y, w, h] = boxes[key];
      // Only the counsel cell may shrink further to preserve all listed lawyers.
      for (let size = 11; size >= (["counsel","records"].includes(key) ? 4 : 8); size -= 0.5) {
        // A hearing must stay exactly two lines; shrink instead of wrapping its date.
        if (key === "firstHearing" && value.split("\n").some(l => font.widthOfTextAtSize(l, size) > w)) continue;
        const lines = [];
        for (const raw of value.split("\n")) {
          let line = "";
          for (const c of raw) {
            if (font.widthOfTextAtSize(line + c, size) > w) {
              if (!line) throw Error(`${key}: 칸을 넘는 글자입니다.`);
              lines.push(line);
              line = c;
            } else line += c;
          }
          lines.push(line);
        }
        const lineHeight = size * 1.25;
        if (lines.length * lineHeight <= h) {
          lines.forEach((l, i) =>
            page.drawText(l, {
              x,
              y: height - y - size - i * lineHeight,
              size,
              font,
              color: key === "records" ? rgb(1,0,0) : rgb(0, 0, 0),
            }),
          );
          return;
        }
      }
      throw Error(`${key}: 내용이 칸을 넘습니다. 줄여 주세요.`);
    };
    draw(caseNumber, "caseNumber");
    draw(criminalRecordText(draft), "records");
    draw(numbered(draft.defendants.map((p) => p.name)), "defendants");
    draw(
      numbered(memoChargeLines(draft)),
      "charges",
    );
    draw(draft.prosecutor, "prosecutor");
    draw(counselText(draft), "counsel");
    draw(formatMemoDate(draft.filingDate), "filingDate");
    draw(hearing.text, "firstHearing");
    const [x, y, w, h] = boxes.detention;
    if(glyphs.some(g=>g.text.length>1)){
      const layout=fitDetentionTokens(glyphs,(text,size)=>font.widthOfTextAtSize(text,size),boxes.detention);
      for(const run of layout.runs)page.drawText(run.text,{x:run.x,y:height-run.baseline,size:layout.fontSize,font,color:run.color==='red'?rgb(1,0,0):rgb(0,0,0)});
    }else{
    let fitted = false;
    for (let size = 14; size >= 8; size -= 0.5) {
      const text = glyphs.map((g) => g.text).join("");
      const width = mono.widthOfTextAtSize(text, size);
      if (width <= w && size * 1.249 <= h) {
        let dx = x + (w - width) / 2;
        for (const g of glyphs) {
          page.drawText(g.text, {
            x: dx,
            y: height - (y + (h - size * 1.249) / 2 + size * 0.932),
            size,
            font: mono,
            color: g.color === "red" ? rgb(1, 0, 0) : rgb(0, 0, 0),
          });
          dx += mono.widthOfTextAtSize(g.text, size);
        }
        fitted = true;
        break;
      }
    }
    if (!fitted) throw Error("구속 표시가 한 줄에 들어가지 않습니다.");
    }
    const marks = complaintMarks(draft);
    for (const key of ["opposition", "complaint"]) {
      if (marks[key]) {
        const [cx, cy, cw, ch] = boxes[key];
        page.drawEllipse({
          x: cx + cw / 2,
          y: height - cy - ch / 2,
          xScale: cw / 2,
          yScale: ch / 2,
          borderColor: rgb(1, 0, 0),
          borderWidth: 1,
        });
      }
    }
    const markMetrics=markFontMetrics(fontkit.create(fontData));
    const drawOverlay=(items,key)=>{
      const layout=(key==='disqualification'?fitDisqualificationMarks:fitOverlayMarks)(items,markTextRects[key],boxes[key],markMetrics);
      for(const run of layout.runs){
        if(run.text==='△'){
          const [x,y,w,h]=run.inkRect,points=[[x+w/2,height-y],[x+w,height-y-h],[x,height-y-h]];
          for(let i=0;i<3;i++)page.drawLine({start:{x:points[i][0],y:points[i][1]},end:{x:points[(i+1)%3][0],y:points[(i+1)%3][1]},thickness:.9,color:rgb(1,0,0)});
          continue;
        }
        // Scale only this mark horizontally; retain the surrounding page state.
        page.pushOperators(pushGraphicsState(),scale(layout.xScale,1));
        page.drawText(run.text,{
          x:run.x/layout.xScale,y:height-run.baseline,
          size:layout.fontSize,font,
          color:run.color==='red'?rgb(1,0,0):rgb(0,0,0),
        });
        page.pushOperators(popGraphicsState());
      }
    };
    drawOverlay(juvenileGlyphs(draft),'juvenile');
    drawOverlay(juryGlyphs(draft),'jury');
    drawOverlay(mandatoryGlyphs(draft),'mandatory');
    drawOverlay(disqualificationGlyphs(draft),'disqualification');
    const checkNotes=fitChargeCheckNotes(chargeCheckNotes(draft),(text,size)=>font.widthOfTextAtSize(text,size));
    for(const line of checkNotes.lines)page.drawText(line.text,{
      x:line.x,y:height-line.baseline,size:checkNotes.fontSize,font,color:rgb(1,0,0),
    });
    return await doc.save();
  }
}
export class PDFExportService {
  static download(data, name) {
    const url = URL.createObjectURL(
      new Blob([data], { type: "application/pdf" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download =
      (name.trim() || "형사신건메모").replace(/[<>:"/\\|?*\x00-\x1f]/g, "_") +
      ".pdf";
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
}
