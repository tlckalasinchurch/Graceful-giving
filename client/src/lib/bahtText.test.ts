import { describe, expect, it } from "vitest";
import { bahtText } from "./bahtText";

describe("bahtText (Thai baht words on payment vouchers)", () => {
  it("reads zero as ศูนย์บาทถ้วน", () => {
    expect(bahtText(0)).toBe("ศูนย์บาทถ้วน");
  });

  it("reads single digits and tens", () => {
    expect(bahtText(1)).toBe("หนึ่งบาทถ้วน");
    expect(bahtText(10)).toBe("สิบบาทถ้วน");
    expect(bahtText(11)).toBe("สิบเอ็ดบาทถ้วน");
    expect(bahtText(20)).toBe("ยี่สิบบาทถ้วน");
    expect(bahtText(21)).toBe("ยี่สิบเอ็ดบาทถ้วน");
  });

  it("reads other ones and tens", () => {
    expect(bahtText(2)).toBe("สองบาทถ้วน");
    expect(bahtText(12)).toBe("สิบสองบาทถ้วน");
    expect(bahtText(25)).toBe("ยี่สิบห้าบาทถ้วน");
    expect(bahtText(99)).toBe("เก้าสิบเก้าบาทถ้วน");
  });

  it("reads hundreds", () => {
    expect(bahtText(100)).toBe("หนึ่งร้อยบาทถ้วน");
    expect(bahtText(110)).toBe("หนึ่งร้อยสิบบาทถ้วน");
    expect(bahtText(111)).toBe("หนึ่งร้อยสิบเอ็ดบาทถ้วน");
    expect(bahtText(121)).toBe("หนึ่งร้อยยี่สิบเอ็ดบาทถ้วน");
    expect(bahtText(200)).toBe("สองร้อยบาทถ้วน");
  });

  it("reads thousands, ten-thousands and hundred-thousands", () => {
    expect(bahtText(1_000)).toBe("หนึ่งพันบาทถ้วน");
    expect(bahtText(10_000)).toBe("หนึ่งหมื่นบาทถ้วน");
    expect(bahtText(100_000)).toBe("หนึ่งแสนบาทถ้วน");
    expect(bahtText(12_345)).toBe("หนึ่งหมื่นสองพันสามร้อยสี่สิบห้าบาทถ้วน");
  });

  it("reads satang after whole baht", () => {
    expect(bahtText(1.01)).toBe("หนึ่งบาทหนึ่งสตางค์");
    expect(bahtText(1.11)).toBe("หนึ่งบาทสิบเอ็ดสตางค์");
    expect(bahtText(1.21)).toBe("หนึ่งบาทยี่สิบเอ็ดสตางค์");
    expect(bahtText(10.1)).toBe("สิบบาทสิบสตางค์");
  });

  it("reads baht with satang", () => {
    expect(bahtText(1250.5)).toBe("หนึ่งพันสองร้อยห้าสิบบาทห้าสิบสตางค์");
  });

  it("ends an exact baht amount with ถ้วน", () => {
    expect(bahtText(500)).toBe("ห้าร้อยบาทถ้วน");
  });

  it("reads millions", () => {
    expect(bahtText(1_000_000)).toBe("หนึ่งล้านบาทถ้วน");
    expect(bahtText(11_000_000)).toBe("สิบเอ็ดล้านบาทถ้วน");
    expect(bahtText(10_000_000)).toBe("สิบล้านบาทถ้วน");
    expect(bahtText(21_000_000)).toBe("ยี่สิบเอ็ดล้านบาทถ้วน");
    expect(bahtText(1_000_000_000)).toBe("หนึ่งพันล้านบาทถ้วน");
  });

  it("reads a mixed amount in full, up to the offering cap", () => {
    expect(bahtText(1_234_567.89)).toBe(
      "หนึ่งล้านสองแสนสามหมื่นสี่พันห้าร้อยหกสิบเจ็ดบาทแปดสิบเก้าสตางค์"
    );
    expect(bahtText(9_999_999.99)).toBe(
      "เก้าล้านเก้าแสนเก้าหมื่นเก้าพันเก้าร้อยเก้าสิบเก้าบาทเก้าสิบเก้าสตางค์"
    );
  });

  it("prefixes a negative amount with ลบ", () => {
    expect(bahtText(-1250.5)).toBe("ลบหนึ่งพันสองร้อยห้าสิบบาทห้าสิบสตางค์");
  });

  it("reads a ones digit of 1 as เอ็ด whenever a higher digit is non-zero", () => {
    expect(bahtText(101)).toBe("หนึ่งร้อยเอ็ดบาทถ้วน");
    expect(bahtText(1_001)).toBe("หนึ่งพันเอ็ดบาทถ้วน");
    expect(bahtText(201)).toBe("สองร้อยเอ็ดบาทถ้วน");
    expect(bahtText(1_000_001)).toBe("หนึ่งล้านเอ็ดบาทถ้วน");
    expect(bahtText(10_000_001)).toBe("สิบล้านเอ็ดบาทถ้วน");
    expect(bahtText(101_000_000)).toBe("หนึ่งร้อยเอ็ดล้านบาทถ้วน");
  });

  it("reads satang as its own two-digit number", () => {
    expect(bahtText(0.01)).toBe("หนึ่งสตางค์");
    expect(bahtText(0.11)).toBe("สิบเอ็ดสตางค์");
  });

  it("rounds to two decimals before splitting baht and satang", () => {
    expect(bahtText(1.999)).toBe("สองบาทถ้วน");
  });

  it("keeps ล้าน when a whole six-digit group is zero", () => {
    expect(bahtText(1_000_000_000_000)).toBe("หนึ่งล้านล้านบาทถ้วน");
    expect(bahtText(2_000_000_000_000)).toBe("สองล้านล้านบาทถ้วน");
  });

  it("reads the decimal(15,2) maximum without precision loss", () => {
    expect(bahtText(9_999_999_999_999.99)).toBe(
      "เก้าล้านเก้าแสนเก้าหมื่นเก้าพันเก้าร้อยเก้าสิบเก้าล้านเก้าแสนเก้าหมื่นเก้าพันเก้าร้อยเก้าสิบเก้าบาทเก้าสิบเก้าสตางค์"
    );
  });

  it("omits ศูนย์บาท for amounts under one baht", () => {
    expect(bahtText(0.5)).toBe("ห้าสิบสตางค์");
    expect(bahtText(0.25)).toBe("ยี่สิบห้าสตางค์");
    expect(bahtText(-0.5)).toBe("ลบห้าสิบสตางค์");
  });

  it("adds ลบ only when the rounded amount is non-zero", () => {
    expect(bahtText(-0.001)).toBe("ศูนย์บาทถ้วน");
    expect(bahtText(-0)).toBe("ศูนย์บาทถ้วน");
  });

  it("returns จำนวนเงินไม่ถูกต้อง for a value that is not a finite number", () => {
    expect(bahtText(NaN)).toBe("จำนวนเงินไม่ถูกต้อง");
    expect(bahtText(Infinity)).toBe("จำนวนเงินไม่ถูกต้อง");
    expect(bahtText(-Infinity)).toBe("จำนวนเงินไม่ถูกต้อง");
    expect(bahtText(null as unknown as number)).toBe("จำนวนเงินไม่ถูกต้อง");
    expect(bahtText(undefined as unknown as number)).toBe(
      "จำนวนเงินไม่ถูกต้อง"
    );
  });

  it("returns จำนวนเงินไม่ถูกต้อง instead of throwing for amounts beyond whole-baht precision", () => {
    expect(bahtText(1e15)).toBe("จำนวนเงินไม่ถูกต้อง");
    expect(bahtText(-1e21)).toBe("จำนวนเงินไม่ถูกต้อง");
  });
});
