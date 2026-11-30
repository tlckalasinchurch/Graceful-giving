const NUM_WORDS = [
  "ศูนย์",
  "หนึ่ง",
  "สอง",
  "สาม",
  "สี่",
  "ห้า",
  "หก",
  "เจ็ด",
  "แปด",
  "เก้า",
];
const UNIT_WORDS = ["", "สิบ", "ร้อย", "พัน", "หมื่น", "แสน"];

/** Reads up to six digits. A ones digit of 1 is เอ็ด when any higher digit (here or in `hasHigher`) is non-zero. */
function readGroup(digits: string, hasHigher: boolean): string {
  let res = "";
  let seenNonZero = hasHigher;
  for (let i = 0; i < digits.length; i++) {
    const digit = Number(digits[i]);
    const pos = digits.length - i - 1;
    if (digit === 0) continue;
    if (pos === 1 && digit === 1) res += "สิบ";
    else if (pos === 1 && digit === 2) res += "ยี่สิบ";
    else if (pos === 0 && digit === 1 && seenNonZero) res += "เอ็ด";
    else res += NUM_WORDS[digit] + UNIT_WORDS[pos];
    seenNonZero = true;
  }
  return res;
}

/** Reads a digit string of any length; each six-digit step up adds ล้าน, even when the lower group is zero. */
function readInt(digits: string): string {
  if (digits.length <= 6) return readGroup(digits, false);
  const high = digits.slice(0, -6);
  return (
    readInt(high) + "ล้าน" + readGroup(digits.slice(-6), /[1-9]/.test(high))
  );
}

/**
 * Convert number into Thai Baht text representation (standard BAHTTEXT)
 * e.g. 1250.50 -> หนึ่งพันสองร้อยห้าสิบบาทห้าสิบสตางค์
 */
export function bahtText(num: number): string {
  // 1e15 is above the decimal(15,2) maximum; from 1e21 toFixed switches to exponent notation.
  if (typeof num !== "number" || !Number.isFinite(num) || Math.abs(num) >= 1e15)
    return "จำนวนเงินไม่ถูกต้อง";

  // Work on the digit string, not floating division, to keep every digit of decimal(15,2).
  const [intPart, decPart] = Math.abs(num).toFixed(2).split(".");
  const baht = readInt(intPart);
  const satang = readGroup(decPart, false);

  if (!baht && !satang) return "ศูนย์บาทถ้วน";

  const words =
    (baht ? baht + "บาท" : "") + (satang ? satang + "สตางค์" : "ถ้วน");
  return (num < 0 ? "ลบ" : "") + words;
}
