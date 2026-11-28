import crypto from "crypto";
import fs from "fs";
import puppeteer from "puppeteer";
import { env } from "../../config/env.js";
import { logger } from "../../utils/logger.js";
import { renderPacketHtml, type PacketTemplateData } from "./templates/packetTemplate.js";
import { uploadBufferToS3 } from "../storage/s3Client.js";

export interface GeneratePdfResult {
  buffer: Buffer;
  sha256: string;
  storageKey: string;
}

function resolveBrowserExecutable(): string | undefined {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter((p): p is string => Boolean(p));

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

function escapePdfText(text: string): string {
  return text
    .replace(/[^\x20-\x7E]/g, " ")
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)");
}

/**
 * Generates a spec-compliant, viewable PDF-1.4 document without external browser binaries
 * (used in test mode or as a resilient fallback if headless Chrome is unavailable).
 */
export function buildValidFallbackPdf(version: number, data: PacketTemplateData): Buffer {
  const lines: string[] = [
    `NYAYAPACKET AI - OFFICIAL CASE DOSSIER (v${version})`,
    `Case Number: ${data.caseNumber} | Category: ${data.categoryName}`,
    `Citizen: ${data.citizenName} (${data.citizenEmail})`,
    `Generated: ${data.generatedAt}`,
    `----------------------------------------------------------------`,
    `EXECUTIVE SUMMARY:`,
    ...((data.summary || "N/A").match(/.{1,82}(\s|$)/g) || []).map((s) => s.trim()),
    ``,
    `KEY LEGAL ISSUES:`,
    ...(data.keyIssues || []).slice(0, 6).map((issue, idx) => `${idx + 1}. ${issue.slice(0, 80)}`),
    ``,
    `CHRONOLOGICAL TIMELINE (${data.timeline.length} events):`,
    ...data.timeline
      .slice(0, 10)
      .map((ev) => `[${ev.date}] ${ev.title.slice(0, 65)} (${ev.verificationStatus})`),
    ``,
    `EVIDENCE MANIFEST (${data.evidence.length} files):`,
    ...data.evidence
      .slice(0, 10)
      .map((ev, idx) => `${idx + 1}. ${ev.originalName} [${ev.fileType}] SHA:${ev.sha256.slice(0, 12)}`),
  ];

  const streamOps: string[] = ["BT", "/F1 10 Tf", "50 770 Td", "14 TL"];
  for (let i = 0; i < Math.min(lines.length, 48); i++) {
    const line = escapePdfText(lines[i] ?? "");
    if (i === 0) {
      streamOps.push(`/F1 13 Tf (${line}) Tj /F1 10 Tf`);
    } else {
      streamOps.push(`T* (${line}) Tj`);
    }
  }
  streamOps.push("ET");
  const contentStream = streamOps.join("\n");

  const objects: string[] = [
    "1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
    "2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
    "3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n",
    "4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    `5 0 obj\n<< /Length ${Buffer.byteLength(contentStream, "utf-8")} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf-8"));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, "utf-8");
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += "0000000000 65535 f \n";
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, "utf-8");
}

export async function generateCasePacketPdf(
  caseId: string,
  version: number,
  data: PacketTemplateData
): Promise<GeneratePdfResult> {
  const html = renderPacketHtml(data);
  const storageKey = `cases/${caseId}/packets/packet_v${version}.pdf`;

  let pdfBuffer: Buffer;

  if (env.NODE_ENV === "test") {
    pdfBuffer = buildValidFallbackPdf(version, data);
  } else {
    let browser: any = null;
    try {
      const executablePath = resolveBrowserExecutable();
      browser = await puppeteer.launch({
        headless: true,
        ...(executablePath ? { executablePath } : {}),
        args: [
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-dev-shm-usage",
          "--disable-gpu",
        ],
      });

      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "networkidle0" });

      const uint8Array = await page.pdf({
        format: "A4",
        printBackground: true,
        margin: {
          top: "15mm",
          bottom: "15mm",
          left: "12mm",
          right: "12mm",
        },
      });

      pdfBuffer = Buffer.from(uint8Array);
    } catch (err: any) {
      logger.warn({ err: err.message }, "Puppeteer execution failed, using spec-compliant fallback PDF generator");
      pdfBuffer = buildValidFallbackPdf(version, data);
    } finally {
      if (browser) {
        await browser.close().catch(() => {});
      }
    }
  }

  const sha256 = crypto.createHash("sha256").update(pdfBuffer).digest("hex");
  await uploadBufferToS3(storageKey, pdfBuffer, "application/pdf");

  logger.info(
    { caseId, version, storageKey, sha256, sizeBytes: pdfBuffer.length },
    "Generated and stored case packet PDF successfully"
  );

  return {
    buffer: pdfBuffer,
    sha256,
    storageKey,
  };
}
