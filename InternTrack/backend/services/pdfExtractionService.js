const {
    PDFParse,
    VerbosityLevel,
    PasswordException,
    InvalidPDFException,
    FormatError
} = require("pdf-parse");

const MAX_PDF_BYTES = 5 * 1024 * 1024;
const MIN_TEXT_CHARS = 10;
const MAX_RESUME_TEXT_CHARS = 50000;
const MAX_JOB_DESCRIPTION_CHARS = 20000;

function createHttpError(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
}

function normalizeExtractedText(text) {
    return String(text || "")
        .replace(/\r\n/g, "\n")
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
}

function hasPdfMagicBytes(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length < 5) {
        return false;
    }

    const header = buffer.subarray(0, 16).toString("latin1");
    return /^\s*%PDF-/.test(header);
}

function isPasswordError(error) {
    if (!error) return false;
    if (error instanceof PasswordException) return true;
    if (error.name === "PasswordException") return true;

    const message = String(error.message || "");
    return /password|encrypted/i.test(message);
}

function isMalformedPdfError(error) {
    if (!error) return false;
    if (error instanceof InvalidPDFException || error instanceof FormatError) {
        return true;
    }

    return error.name === "InvalidPDFException" || error.name === "FormatError";
}

function validateTextBounds(text, label, maxChars) {
    const normalized = normalizeExtractedText(text);
    const nonWhitespaceLength = normalized.replace(/\s+/g, "").length;

    if (nonWhitespaceLength < MIN_TEXT_CHARS) {
        throw createHttpError(
            400,
            `${label} is too short or empty. Please provide at least ${MIN_TEXT_CHARS} non-whitespace characters.`
        );
    }

    if (normalized.length > maxChars) {
        throw createHttpError(
            400,
            `${label} exceeds the maximum length of ${maxChars.toLocaleString("en-US")} characters.`
        );
    }

    return normalized;
}

/**
 * Validate and extract text from an in-memory PDF buffer.
 * Never persists the uploaded file to disk.
 */
async function extractTextFromPdfBuffer(buffer) {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
        throw createHttpError(
            400,
            "The uploaded PDF file is empty. Please upload a valid PDF or paste your resume text instead."
        );
    }

    if (buffer.length > MAX_PDF_BYTES) {
        throw createHttpError(
            413,
            "PDF file exceeds the 5 MB size limit. Please upload a smaller PDF or paste your resume text instead."
        );
    }

    if (!hasPdfMagicBytes(buffer)) {
        throw createHttpError(
            400,
            "Unsupported file format. Only valid PDF files are accepted — please upload a real PDF or paste your resume text instead."
        );
    }

    const parser = new PDFParse({
        data: buffer,
        verbosity: VerbosityLevel.ERRORS
    });

    try {
        const result = await parser.getText({ pageJoiner: "" });
        const extracted = normalizeExtractedText(result?.text);
        const nonWhitespaceLength = extracted.replace(/\s+/g, "").length;

        if (nonWhitespaceLength < MIN_TEXT_CHARS) {
            throw createHttpError(
                400,
                "No extractable text was found in this PDF (it may be a scanned image). Please paste your resume text instead."
            );
        }

        if (extracted.length > MAX_RESUME_TEXT_CHARS) {
            throw createHttpError(
                400,
                `Extracted resume text exceeds the maximum length of ${MAX_RESUME_TEXT_CHARS.toLocaleString("en-US")} characters. Please shorten the resume or paste the relevant text.`
            );
        }

        return extracted;
    } catch (error) {
        if (error?.status) {
            throw error;
        }

        if (isPasswordError(error)) {
            throw createHttpError(
                400,
                "This PDF is password-protected or encrypted. Please remove the password or paste your resume text instead."
            );
        }

        if (isMalformedPdfError(error)) {
            throw createHttpError(
                400,
                "This PDF appears malformed or corrupted and could not be read. Please try another PDF or paste your resume text instead."
            );
        }

        throw createHttpError(
            400,
            "Unable to extract text from this PDF. Please check the file or paste your resume text instead."
        );
    } finally {
        await parser.destroy().catch(function() {});
    }
}

module.exports = {
    MAX_PDF_BYTES,
    MIN_TEXT_CHARS,
    MAX_RESUME_TEXT_CHARS,
    MAX_JOB_DESCRIPTION_CHARS,
    createHttpError,
    hasPdfMagicBytes,
    validateTextBounds,
    extractTextFromPdfBuffer
};
