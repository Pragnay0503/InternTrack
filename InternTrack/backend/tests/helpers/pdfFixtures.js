function escapePdfText(text) {
    return String(text)
        .replace(/\\/g, "\\\\")
        .replace(/\(/g, "\\(")
        .replace(/\)/g, "\\)");
}

function buildPdfFromObjects(objects) {
    const chunks = ["%PDF-1.4\n"];
    const offsets = [0];

    for (let i = 0; i < objects.length; i++) {
        const currentOffset = Buffer.byteLength(chunks.join(""), "latin1");
        offsets.push(currentOffset);
        chunks.push(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
    }

    const xrefOffset = Buffer.byteLength(chunks.join(""), "latin1");
    chunks.push(`xref\n0 ${objects.length + 1}\n`);
    chunks.push("0000000000 65535 f \n");

    for (let i = 1; i < offsets.length; i++) {
        chunks.push(
            `${String(offsets[i]).padStart(10, "0")} 00000 n \n`
        );
    }

    chunks.push(
        `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n` +
        `startxref\n${xrefOffset}\n%%EOF\n`
    );

    return Buffer.from(chunks.join(""), "latin1");
}

/**
 * Create a minimal valid PDF buffer containing extractable text.
 */
function createTextPdfBuffer(text) {
    const streamContent = `BT\n/F1 12 Tf\n72 720 Td\n(${escapePdfText(text)}) Tj\nET`;
    const streamLength = Buffer.byteLength(streamContent, "latin1");

    return buildPdfFromObjects([
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
        `<< /Length ${streamLength} >>\nstream\n${streamContent}\nendstream`,
        "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"
    ]);
}

/**
 * Create a valid PDF buffer representing a scanned/blank page with no text stream.
 */
function createScannedPdfBuffer() {
    return buildPdfFromObjects([
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>"
    ]);
}

/**
 * Create a minimal encrypted/password-protected PDF buffer.
 */
function createEncryptedPdfBuffer() {
    const objects = [
        "<< /Type /Catalog /Pages 2 0 R >>",
        "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>",
        "<< /Filter /Standard /V 1 /R 2 /O (01234567890123456789012345678901) /U (01234567890123456789012345678901) /P -4 >>"
    ];

    const chunks = ["%PDF-1.4\n"];
    const offsets = [0];

    for (let i = 0; i < objects.length; i++) {
        offsets.push(Buffer.byteLength(chunks.join(""), "latin1"));
        chunks.push(`${i + 1} 0 obj\n${objects[i]}\nendobj\n`);
    }

    const xrefOffset = Buffer.byteLength(chunks.join(""), "latin1");
    chunks.push(`xref\n0 ${objects.length + 1}\n`);
    chunks.push("0000000000 65535 f \n");

    for (let i = 1; i < offsets.length; i++) {
        chunks.push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
    }

    chunks.push(
        `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Encrypt 4 0 R /ID [<0123> <0123>] >>\n` +
        `startxref\n${xrefOffset}\n%%EOF\n`
    );

    return Buffer.from(chunks.join(""), "latin1");
}

module.exports = {
    createTextPdfBuffer,
    createScannedPdfBuffer,
    createEncryptedPdfBuffer
};
